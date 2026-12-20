import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const directory = fileURLToPath(new URL('../../../../../', import.meta.url)).replace(/\/$/, '');
const profile = mkdtempSync(tmpdir() + '/popover-browser-');
const child = spawn(process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless', '--no-sandbox', '--disable-gpu', '--no-first-run', '--disable-background-networking', '--remote-debugging-port=0', '--user-data-dir=' + profile]);
const timeout = setTimeout(() => { child.kill('SIGKILL'); process.exit(1); }, 45000);
let socket;
try {
    const endpoint = await new Promise((resolve, reject) => {
        let stderr = '';
        child.stderr.on('data', (chunk) => {
            stderr += chunk;
            const match = stderr.match(/DevTools listening on (ws:\/\/[^\s]+)/);
            if (match) resolve(match[1]);
        });
        child.on('error', reject);
        child.on('exit', (code) => reject(new Error('Chrome exited: ' + code)));
    });
    socket = new WebSocket(endpoint);
    await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
    const waiting = new Map();
    let id = 0;
    socket.addEventListener('message', ({ data }) => {
        const response = JSON.parse(data);
        if (response.id) { const callbacks = waiting.get(response.id); if (!callbacks) return; waiting.delete(response.id); response.error ? callbacks.reject(response.error) : callbacks.resolve(response.result); }
    });
    const call = (method, params = {}, sessionId) => new Promise((resolve, reject) => { const next = ++id; waiting.set(next, { resolve, reject }); socket.send(JSON.stringify({ id: next, method, params, sessionId })); });
    const { targetId } = await call('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true });
    const send = (method, params) => call(method, params, sessionId);
    await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });



    const evaluate = async expression => {
        const value = await send('Runtime.evaluate', {expression, returnByValue:true, awaitPromise:true});
        if(value.exceptionDetails) throw new Error(JSON.stringify(value.exceptionDetails));
        return value.result.value;
    };
    const pause = ms => new Promise(resolve=>setTimeout(resolve,ms));
    const theme = directory + '/web/wp-content/themes/starterkit-lonsdale-2027';
    const contract = readFileSync(theme+'/tests/components-contract.php','utf8');
    const php = contract.slice(0, contract.indexOf('/** @var list<string> $failures */'))
        .replaceAll('dirname(__DIR__)',JSON.stringify(theme))
        + `
$rendering_component_fixture=true;component('popover',['id'=>'demo-popover','label'=>'Informations','content'=>str_repeat('<p>Lorem ipsum dolor sit amet, consectetur adipiscing elit.</p>',30).'<a href="#link">Lien</a>','close_label'=>'Fermer']);`;
    const rendered = spawnSync('php',[],{input:php,encoding:'utf8'});
    assert.equal(rendered.status,0,rendered.stderr);
    assert.ok(rendered.stdout.includes('popovertarget="demo-popover"'));
    const {createRequire}=await import('node:module');
    const {compileString}=createRequire(directory+'/package.json')('sass');
    const css=compileString(readFileSync(directory+'/assets/components/popover/popover.scss','utf8')).css;
    const js=readFileSync(directory+'/assets/components/popover/popover.js','utf8').replace('export default popover =>','window.initPopover = popover =>');
    const html='<style>:root{font-size:10px;--header-height:60px;--color-3:white;--color-text:#222;--color-border:#ddd}body{margin:0;min-height:2200px;padding-top:420px}.popover{margin-left:40px}.popover-trigger{padding:10px}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden}header{position:fixed;top:0;height:60px;width:100%;background:#ddd}</style><style>'+css+'</style><header>Header</header>'+rendered.stdout;
    await send('Page.setDocumentContent',{frameId:(await send('Page.getFrameTree')).frameTree.frame.id,html});
    await evaluate(js);
    await evaluate(`window.root=document.querySelector('[data-popover]');window.trigger=root.querySelector('.popover-trigger');window.content=root.querySelector('.popover-content');window.destroyPopover=initPopover(root);trigger.focus();trigger.click()`);
    await pause(150);
    assert.equal(await evaluate(`content.matches(':popover-open')`),true,'Native trigger opens the popover');
    assert.ok(await evaluate(`{const b=content.getBoundingClientRect();b.top>=59 && b.bottom<=innerHeight && b.left>=0 && b.right<=innerWidth}`),'Panel stays within header/viewport bounds');
    assert.equal(await evaluate(`content.classList.contains('is-height-limited')`),true,'Tall contents receive a bounded scroll area');
    assert.equal(await evaluate(`getComputedStyle(content).overflowY`),'auto');
    await evaluate(`window.scrollBefore=scrollY;content.scrollTop=0;window.wheel=new WheelEvent('wheel',{deltaY:2,deltaMode:1,bubbles:true,cancelable:true});content.dispatchEvent(wheel)`);
    assert.ok(await evaluate(`content.scrollTop>2 && wheel.defaultPrevented && scrollY===scrollBefore`),'Line-mode wheel scrolls the panel, not the page');
    await evaluate(`content.querySelector('a').focus();root.querySelector('.popover-close').click()`);
    await pause(80);
    assert.equal(await evaluate(`content.matches(':popover-open')`),false,'Close button closes the popover');
    assert.equal(await evaluate(`document.activeElement===trigger`),true,'Focus returns to the trigger');
    await evaluate(`trigger.click()`);await pause(80);
    await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
    await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});
    await pause(80);
    assert.equal(await evaluate(`content.matches(':popover-open')`),false,'Escape closes it');
    await evaluate('trigger.click()');await pause(80);
    await send('Input.dispatchMouseEvent',{type:'mousePressed',x:10,y:100,button:'left',clickCount:1});
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:10,y:100,button:'left',clickCount:1});await pause(80);
    assert.equal(await evaluate(`content.matches(':popover-open')`),false,'Outside click closes it');
    await evaluate('trigger.click()');await pause(80);
    await evaluate(`scrollTo(0,800)`);await pause(180);
    assert.equal(await evaluate(`content.matches(':popover-open')`),false,'Offscreen trigger closes the panel');
    await evaluate(`scrollTo(0,0)`);await pause(80);
    await send('Emulation.setDeviceMetricsOverride',{width:320,height:650,deviceScaleFactor:1,mobile:false});
    await evaluate(`trigger.click()`);await pause(100);
    assert.ok(await evaluate(`{const b=content.getBoundingClientRect();b.width<=innerWidth && b.left>=-1 && b.right<=innerWidth+1}`),'Small screens do not overflow');
    await evaluate(`destroyPopover()`);await pause(100);
    assert.equal(await evaluate(`content.matches(':popover-open')`),false,'Destroy closes native top-layer content');
    assert.equal(await evaluate(`content.dataset.side`),undefined,'No deferred RAF restores removed state');
    assert.equal(await evaluate(`content.style.maxHeight`),'');
    await send('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:1,mobile:false});
    const fallbackCss=compileString(readFileSync(directory+'/assets/components/popover/popover.scss','utf8').split('@supports (anchor-name: --popover)')[0]).css;
    await evaluate(`document.querySelectorAll('style')[1].textContent=${JSON.stringify(fallbackCss)};content.removeAttribute('style');trigger.removeAttribute('style')`);
    const fallbackJs=readFileSync(directory+'/assets/components/popover/popover.js','utf8')
        .replace('const supportsAnchor = () => typeof CSS !== "undefined" && CSS.supports?.("anchor-name: --popover");','const supportsAnchor = () => false;')
        .replace('export default popover =>','return popover =>');
    await evaluate(`window.initFallback=(()=>{${fallbackJs}})();window.destroyFallback=initFallback(root);trigger.click()`);await pause(100);
    assert.ok(await evaluate(`content.style.top && content.style.left`),'Fallback computes explicit coordinates without CSS anchors');
    assert.ok(await evaluate(`{const b=content.getBoundingClientRect();b.top>=59 && b.bottom<=innerHeight+1 && b.left>=0 && b.right<=innerWidth}`),'Fallback respects the viewport and header');
    await evaluate('destroyFallback()');await pause(80);
    console.log('Popover: PHP render, native opening, close/focus, Escape, outside click, viewport, nested scroll and destroy verified.');
} finally {
    clearTimeout(timeout);
    socket?.close();
    child.kill('SIGTERM');
    if (child.exitCode === null && child.signalCode === null) await new Promise(resolve => child.once('exit', resolve));
    rmSync(profile, { recursive: true, force: true });
}
