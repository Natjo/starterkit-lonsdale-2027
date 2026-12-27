import { spawn } from 'node:child_process';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const directory = fileURLToPath(new URL('../../../../../', import.meta.url)).replace(/\/$/, '');
const profile = mkdtempSync(tmpdir() + '/header-nav-mega-browser-');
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
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'hover', value: 'hover' }] });
    const js = readFileSync(directory + '/assets/common/header-nav-mega/header-nav-mega.js', 'utf8').replace('export default function HeaderNav(root)', 'function HeaderNav(root)');
    const css = readFileSync(directory + '/web/wp-content/themes/starterkit-lonsdale-2027/assets/css/critical.css', 'utf8') + readFileSync(directory + '/web/wp-content/themes/starterkit-lonsdale-2027/assets/css/common/header-nav-mega/header-nav-mega.css', 'utf8');
    const evaluate = async expression => { const value = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (value.exceptionDetails) throw new Error(JSON.stringify(value.exceptionDetails)); return value.result.value; };
    const html = '<style>' + css + '</style><header id="header-nav-mega"><button class="btn-nav" aria-expanded="false">Menu</button><div id="nav"><nav class="nav-main" aria-label="Navigation principale"><ul class="nav-menu"><li id="p"><a href="#p">Parent</a><div class="level1"><div class="wrapper-sub-menu"><ul class="sub-menu"><li><a href="#child">Enfant</a><ul class="sub-menu"><li><a id="grandchild" href="#grandchild">Petit enfant</a></li></ul></li></ul></div></div></li></ul></nav></div></header><button id="outside">Outside</button>';
    await evaluate('document.body.innerHTML=' + JSON.stringify(html));
    await evaluate(`const viewport = document.createElement('meta'); viewport.name = 'viewport'; viewport.content = 'width=device-width, initial-scale=1'; document.head.append(viewport);`);
    await evaluate(js + '\nHeaderNav(); HeaderNav();');
    assert.equal(await evaluate('document.querySelectorAll(".submenu-toggle").length'), 1);
    assert.equal(await evaluate('document.querySelector(".submenu-toggle").getAttribute("aria-controls") === document.querySelector(".level1").id'), true);
    assert.equal(await evaluate('document.querySelector(".sub-menu").hasAttribute("id")'), false);
    assert.ok(await evaluate('parseFloat(document.querySelector(".level1").style.getPropertyValue("--height"))') > 0);
    assert.equal(await evaluate('document.querySelector(".level1").inert'), true);
    // In the design-system, the header has a natural height: triggers do not fill it.
    await evaluate(`document.querySelector('header').style.height='auto';document.querySelector('header').style.minHeight='90px';document.querySelector('#outside').focus()`);
    const trigger = await evaluate(`(()=>{const r=document.querySelector('#p>a').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',...trigger});
    assert.equal(await evaluate(`document.querySelector('#p').classList.contains('is-submenu-open')`),true);
    const bridge = await evaluate(`(()=>{const r=document.querySelector('header').getBoundingClientRect();return {x:10,y:r.bottom-2}})()`);
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',...bridge});
    assert.equal(await evaluate(`document.querySelector('#p').matches(':hover')`),false,'Mouse has left the trigger item');
    assert.equal(await evaluate(`document.querySelector('#p').classList.contains('is-submenu-open')`),true,'Header gap must not close the panel');
    const panelPoint = await evaluate(`(()=>{const r=document.querySelector('.level1').getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2}})()`);
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',...panelPoint});
    assert.equal(await evaluate(`document.querySelector('#p').classList.contains('is-submenu-open')`),true,'Panel remains usable after the pointer moves inside');
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:10,y:700});
    assert.equal(await evaluate(`document.querySelector('#p').classList.contains('is-submenu-open')`),false,'Leaving the whole header closes the panel');
    await evaluate(`document.querySelector('header').style.height='';document.querySelector('header').style.minHeight=''`);

    await evaluate('document.querySelector("#p>a").focus()');
    assert.equal(await evaluate('document.querySelector("#p").classList.contains("is-submenu-open")'), true);
    assert.equal(await evaluate('document.querySelector(".level1").inert'), false);
    assert.equal(await evaluate('document.querySelector(".level1").getBoundingClientRect().height'), await evaluate('parseFloat(document.querySelector(".level1").style.getPropertyValue("--height"))'));
    assert.ok(await evaluate('document.querySelector(".level1").getBoundingClientRect().height') >= 100);
    await evaluate('document.querySelector("#grandchild").focus()');
    assert.equal(await evaluate('document.activeElement.id'), 'grandchild');
    assert.equal(await evaluate('document.querySelector("#p").classList.contains("is-submenu-revealed")'), false);
    await evaluate('document.querySelector("#p>a").dispatchEvent(new KeyboardEvent("keydown",{key:"Escape",bubbles:true}))');
    assert.equal(await evaluate('document.querySelector("#p").classList.contains("is-submenu-open")'), false);
    assert.equal(await evaluate('document.querySelector(".level1").getBoundingClientRect().height'), 0);
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    await evaluate('document.querySelector("#outside").focus(); document.querySelector(".level1").getBoundingClientRect(); document.querySelector("#p>a").focus()');
    await evaluate('new Promise(resolve=>setTimeout(resolve,80))');
    const opening = await evaluate('document.querySelector(".level1").getBoundingClientRect().height');
    await evaluate('new Promise(resolve=>setTimeout(resolve,300))');
    const opened = await evaluate('document.querySelector(".level1").getBoundingClientRect().height');
    assert.ok(opening > 0 && opening < opened, 'Height opens smoothly');
    await evaluate('document.querySelector("#outside").focus()');
    await evaluate('new Promise(resolve=>setTimeout(resolve,80))');
    const closing = await evaluate('document.querySelector(".level1").getBoundingClientRect().height');
    assert.ok(closing > 0 && closing < opened, 'Height closes smoothly');
    await evaluate('new Promise(resolve=>setTimeout(resolve,300))');
    assert.equal(await evaluate('document.querySelector(".level1").getBoundingClientRect().height'), 0);
    await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
    await evaluate('new Promise(resolve => setTimeout(resolve, 100))');
    await evaluate('document.querySelector(".btn-nav").click();document.querySelector(".submenu-toggle").click()');
    assert.equal(await evaluate('document.querySelector("#header-nav-mega").classList.contains("open")'), true);
    assert.equal(await evaluate('document.querySelector("#p").classList.contains("is-submenu-open")'), true);
    assert.equal(await evaluate('document.querySelector(".submenu-toggle").getAttribute("aria-expanded")'), 'true');
    await evaluate('document.querySelector("#outside").dispatchEvent(new PointerEvent("pointerdown",{bubbles:true}))');
    assert.equal(await evaluate('document.querySelector("#p").classList.contains("is-submenu-open")'), false);
    await evaluate('const dispose=HeaderNav();dispose();dispose();document.querySelector("#outside").focus()');
    assert.equal(await evaluate('document.activeElement.id'),'outside','Cleanup releases the focus trap');
    assert.equal(await evaluate('document.querySelectorAll(".submenu-toggle").length'),0,'Cleanup removes generated controls');
    await evaluate('HeaderNav();document.querySelector(".btn-nav").click()');
    await evaluate('new Promise(resolve=>setTimeout(resolve,100))');
    assert.equal(await evaluate('document.querySelectorAll(".submenu-toggle").length'),1,'Reinitialization adds one set of controls');
    assert.equal(await evaluate('document.querySelector("#nav").contains(document.activeElement)'),true,'Reinitialized mobile focus works');
    await evaluate('HeaderNav()()');
    console.log('Header mega: OK (natural heights, keyboard, Escape, inert, mobile, outside click, idempotence)');

} finally {
    clearTimeout(timeout);
    socket?.close();
    child.kill('SIGTERM');
    if (child.exitCode === null && child.signalCode === null) await new Promise(resolve => child.once('exit', resolve));
    rmSync(profile, { recursive: true, force: true });
}
