import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const profile = mkdtempSync(join(tmpdir(), 'ds-common-preview-browser-'));
const chrome = spawn(process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
    '--headless', '--disable-gpu', '--no-first-run', '--disable-background-networking',
    '--remote-debugging-port=0', `--user-data-dir=${profile}`,
]);
const timeout = setTimeout(() => chrome.kill('SIGKILL'), 45000);
const closed = new Promise(resolve => chrome.once('exit', resolve));
let socket;
try {
    const endpoint = await new Promise((resolve, reject) => {
        let log = '';
        chrome.stderr.on('data', chunk => { log += chunk; const found = log.match(/DevTools listening on (ws:\/\/\S+)/); if (found) resolve(found[1]); });
        chrome.once('error', reject);
        chrome.once('exit', code => reject(new Error(`Chrome stopped: ${code}`)));
    });
    socket = new WebSocket(endpoint);
    await new Promise(resolve => socket.addEventListener('open', resolve, { once: true }));
    let next = 0;
    const waiting = new Map();
    socket.addEventListener('message', ({ data }) => {
        const result = JSON.parse(data);
        if (!result.id) return;
        const task = waiting.get(result.id);
        waiting.delete(result.id);
        result.error ? task.reject(new Error(result.error.message)) : task.resolve(result.result);
    });
    const call = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
        const id = ++next; waiting.set(id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
    const { targetId } = await call('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await call('Target.attachToTarget', { targetId, flatten: true });
    const evaluate = async expression => {
        const result = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }, sessionId);
        if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
        return result.result.value;
    };
    const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
    const base=process.env.DS_PREVIEW_URL || 'http://127.0.0.1:18764';
    const wait = async expression => {
        for (let attempt=0;attempt<150;attempt++) {
            if (await evaluate(expression)) return;
            await pause(100);
        }
        throw new Error('Timed out: '+expression);
    };
    await call('Page.navigate', {url:base+'/design-system/common/'},sessionId);
    await wait(`document.querySelector('[data-common-apply]')?.hidden === true`);
    assert.equal(await evaluate(`document.querySelector('[name="header_navigation"]').disabled`),false);
    assert.equal(await evaluate(`getComputedStyle(document.querySelector('[data-common-apply]')).display`),'none');
    assert.deepEqual(await evaluate(`Array.from(document.querySelector('.forge-common-main').children).filter(node=>node.matches('fieldset,article')).map(node=>node.tagName==='ARTICLE'?'article':node.querySelector('legend').textContent)`),['Header Nav','Breadcrumb','article','Prefooter','Footer']);
    assert.equal(await evaluate(`document.querySelector('.design-system-intro .forge-common-controls')`),null);
    assert.equal(await evaluate(`document.querySelectorAll('form form').length`),0,'Search forms remain outside the controls form');
    for (const width of [390,1280]) {
        await call('Emulation.setDeviceMetricsOverride',{width,height:900,deviceScaleFactor:1,mobile:width<768},sessionId);
        assert.equal(await evaluate(`(()=>{const nodes=[...document.querySelector('.forge-common-main').children].filter(node=>node.matches('fieldset,article'));const rects=nodes.map(node=>node.getBoundingClientRect());return rects.every((rect,index)=>rect.width>0&&rect.right<=window.innerWidth&&(index===0||rects[index-1].bottom<=rect.top))})()`),true,'Header controls, article and footer controls stay ordered at '+width+'px');
    }
    assert.equal(await evaluate(`document.querySelector('[data-common-breadcrumb-slot] [aria-current="page"]').textContent`),'Common');
    await evaluate(`window.initialCommonHeader=document.querySelector('[data-common-demo] > header');`);
    await evaluate(`{const s=document.querySelector('[name="breadcrumb_visible"]');s.checked=false;s.dispatchEvent(new Event('change',{bubbles:true}));}`);
    await wait(`document.querySelector('[data-common-breadcrumb-slot]').hidden`);
    await evaluate(`{const s=document.querySelector('[name="breadcrumb_visible"]');s.checked=true;s.dispatchEvent(new Event('change',{bubbles:true}));}`);
    await wait(`!!document.querySelector('[data-common-breadcrumb-slot] .breadcrumb')`);
    await evaluate(`{const s=document.querySelector('[name="forge_prefooter"]');s.value='';s.dispatchEvent(new Event('change',{bubbles:true}));}`);
    await wait(`document.querySelector('[data-common-prefooter-slot]').hidden`);
    await evaluate(`{const s=document.querySelector('[name="forge_prefooter"]');s.value='prefooter-newsletter';s.dispatchEvent(new Event('change',{bubbles:true}));}`);
    await wait(`!!document.querySelector('[data-common-prefooter-slot] .prefooter-newsletter .newsletter-form')`);
    assert.equal(await evaluate(`document.querySelector('[data-common-prefooter-slot] form').closest('[data-common-choices]')`),null);
    await evaluate(`{const s=document.querySelector('[name="forge_prefooter"]');s.value='prefooter';s.dispatchEvent(new Event('change',{bubbles:true}));}`);
    await wait(`!!document.querySelector('[data-common-prefooter-slot] .prefooter')`);
    assert.equal(await evaluate(`window.initialCommonHeader===document.querySelector('[data-common-demo] > header')`),true,'Prefooter and breadcrumb update independently of the header');
    for (const [option, selector] of [['buttons', '.header-actions'], ['links', '.menu-secondary']]) {
        await evaluate(`{const s=document.querySelector('[name="header_${option}"]');s.checked=true;s.dispatchEvent(new Event('change',{bubbles:true}));}`);
        await wait(`!!document.querySelector('[data-common-demo] #header-nav ${selector} a')`);
        assert.equal(await evaluate(`document.querySelector('[data-common-demo] #header-nav ${selector}').getBoundingClientRect().height > 0`),true);
        if (option === 'links') assert.equal(await evaluate(`document.querySelector('[data-common-demo] #header-nav .menu-secondary').closest('nav').getAttribute('aria-label')`),'Navigation secondaire');
        await evaluate(`{const s=document.querySelector('[name="header_${option}"]');s.checked=false;s.dispatchEvent(new Event('change',{bubbles:true}));}`);
        await wait(`!document.querySelector('[data-common-demo] #header-nav ${selector}')`);
    }
    assert.equal(await evaluate(`document.querySelector('[data-common-demo] #nav').tagName`),'DIV');
    const rect=await evaluate(`(()=>{const s=document.querySelector('[name="header_navigation"]');s.scrollIntoView({block:'center'});const r=s.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2,clear:document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===s}})()`);
    assert.equal(rect.clear,true,'The select must be clickable, without an overlay');
    await call('Input.dispatchMouseEvent',{type:'mousePressed',x:rect.x,y:rect.y,button:'left',clickCount:1},sessionId);
    await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:rect.x,y:rect.y,button:'left',clickCount:1},sessionId);
    assert.equal(await evaluate(`document.activeElement.name`),'header_navigation','The native select receives focus on click');
    await call('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27},sessionId);
    await call('Input.dispatchKeyEvent',{type:'keyUp',key:'Escape',code:'Escape',windowsVirtualKeyCode:27},sessionId);
    await evaluate(`{const s=document.querySelector('[name="header_navigation"]');s.value='dropdown';s.dispatchEvent(new Event('change',{bubbles:true}));}`);
    await wait(`!!document.querySelector('[data-common-demo] #header-nav-dropdown')`);
    assert.equal(await evaluate(`document.getElementById('split-common-header-nav-header-nav').disabled`),true);
    await evaluate(`{const s=document.querySelector('[name="header_navigation"]');s.value='mega-columns';s.dispatchEvent(new Event('change',{bubbles:true}));}`);
    await wait(`!!document.querySelector('[data-common-demo] .header-navigation-mega-columns')`);
    await evaluate(`{const s=document.querySelector('[name="header_search"]');s.checked=true;s.dispatchEvent(new Event('change',{bubbles:true}));}`);
    await wait(`!!document.querySelector('[data-common-demo] header .header-search')`);
    assert.equal(await evaluate(`document.querySelector('[data-common-demo] header .header-search').closest('nav')`),null);
    await evaluate(`{const s=document.querySelector('[name="footer_type"]');s.value='columns';s.dispatchEvent(new Event('change',{bubbles:true}));}`);
    await wait(`!!document.querySelector('[data-common-footer-slot] .footer-type-columns')`);
    await evaluate(`{const s=document.querySelector('[name="footer_type"]');s.value='simple';s.dispatchEvent(new Event('change',{bubbles:true}));}`);
    await wait(`!!document.querySelector('[data-common-footer-slot] .footer-type-simple')`);
    assert.equal(await evaluate(`document.querySelector('[data-common-feedback]').hidden`),true);
    console.log('Static Common browser: controls layout, breadcrumb, prefooter variants, header/footer options, landmarks and CSS isolation OK.');
} finally {
    socket?.close();
    chrome.kill();
    await closed;
    clearTimeout(timeout);
    rmSync(profile, {recursive:true,force:true});
}
