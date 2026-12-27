import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const profile = mkdtempSync(join(tmpdir(), 'gesture-observer-browser-'));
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
    await evaluate(`document.body.innerHTML='<input id="field"><div id="editable" contenteditable>Editable</div>';
        window.steps=[];window.listeners=new Map();
        const add=window.addEventListener.bind(window),remove=window.removeEventListener.bind(window);
        window.addEventListener=(type,listener,options)=>{const set=listeners.get(type)??new Set();set.add(listener);listeners.set(type,set);add(type,listener,options)};
        window.removeEventListener=(type,listener,options)=>{const set=listeners.get(type);set?.delete(listener);if(!set?.size)listeners.delete(type);remove(type,listener,options)};`);
    await evaluate(readFileSync(new URL('../assets/modules/gestureObserver/gestureObserver.js', import.meta.url), 'utf8')
        .replace('export default function gestureObserver', 'window.gestureObserver = function gestureObserver'));
    assert.equal(await evaluate('listeners.size'), 0, 'Import has no listeners');
    assert.equal(await evaluate(`(()=>{try{gestureObserver({})}catch(e){return e instanceof TypeError}})()`), true);
    assert.equal(await evaluate(`(()=>{try{gestureObserver({onStep(){},threshold:0})}catch(e){return e instanceof RangeError}})()`), true);
    await evaluate(`window.controller=gestureObserver({onStep:direction=>steps.push(direction),idle:200,cooldown:60});
        window.wheel=(dy,options={})=>{const event=new WheelEvent('wheel',{deltaY:dy,bubbles:true,cancelable:true,...options});document.body.dispatchEvent(event);return event.defaultPrevented};
        window.key=(key,target=document.body,options={})=>{const event=new KeyboardEvent('keydown',{key,bubbles:true,cancelable:true,...options});target.dispatchEvent(event);return event.defaultPrevented};
        window.touch=(type,points)=>{const event=new TouchEvent(type,{bubbles:true,cancelable:true,touches:points.map(([x,y],identifier)=>new Touch({identifier,target:document.body,clientX:x,clientY:y}))});document.body.dispatchEvent(event);return event.defaultPrevented};`);
    assert.equal(await evaluate('listeners.size'), 3, 'Only passive touch tracking while disabled');
    assert.equal(await evaluate('wheel(60)'), false);
    await evaluate('controller.enable();controller.enable()');
    assert.equal(await evaluate('listeners.size'), 6, 'Enable is idempotent');
    assert.equal(await evaluate('wheel(60)'), true);
    assert.deepEqual(await evaluate('steps'), [], 'Incoming wheel gesture is absorbed');
    await pause(220);
    await evaluate('wheel(20);wheel(20);wheel(30);wheel(15);wheel(4)');
    assert.deepEqual(await evaluate('steps'), [1], 'Threshold accumulated; inertia tail ignored');
    await pause(75);
    await evaluate('wheel(-45)');
    assert.deepEqual(await evaluate('steps'), [1, -1], 'Reversal after cooldown starts a fresh intent');
    assert.equal(await evaluate('wheel(50,{ctrlKey:true})'), false);
    assert.equal(await evaluate('wheel(20,{deltaX:100})'), false);
    await pause(220);
    await evaluate('wheel(3,{deltaMode:1})');
    await pause(220);
    await evaluate('wheel(1,{deltaMode:2})');
    assert.deepEqual(await evaluate('steps'), [1, -1, 1, 1], 'Line and page deltas normalized');
    assert.equal(await evaluate(`key('ArrowDown',document.querySelector('#field'))`), false);
    assert.equal(await evaluate(`key('ArrowDown',document.querySelector('#editable'))`), false);
    await evaluate(`key('ArrowDown');key('ArrowDown',document.body,{repeat:true});key(' ',document.body,{shiftKey:true})`);
    assert.deepEqual(await evaluate('steps.slice(-2)'), [1, -1]);
    await evaluate(`touch('touchstart',[[10,100]]);touch('touchmove',[[10,45]]);touch('touchmove',[[10,0]])`);
    assert.equal(await evaluate('steps.length'), 7, 'Only one step for a swipe');
    await evaluate(`touch('touchend',[]);touch('touchmove',[[10,-80]])`);
    assert.equal(await evaluate('steps.length'), 7, 'Ended touch has no stale start');
    await evaluate(`touch('touchstart',[[10,100]]);touch('touchcancel',[]);touch('touchmove',[[10,0]])`);
    assert.equal(await evaluate('steps.length'), 7, 'Cancelled touch is ignored');
    await evaluate(`touch('touchstart',[[10,100],[50,100]]);touch('touchmove',[[10,0]])`);
    assert.equal(await evaluate('steps.length'), 7, 'Multitouch is ignored');
    await evaluate(`touch('touchstart',[[10,100]])`);
    assert.equal(await evaluate(`touch('touchmove',[[100,90]])`), false, 'Horizontal swipe is not consumed');
    await evaluate('controller.disable()');
    assert.equal(await evaluate('listeners.size'), 3);
    assert.equal(await evaluate('wheel(60)'), false);
    await evaluate('controller.enable()');
    await pause(220);
    await evaluate('wheel(60)');
    assert.equal(await evaluate('steps.length'), 8, 'Can resume after disable');
    await evaluate('controller.destroy();controller.destroy();controller.enable()');
    assert.equal(await evaluate('listeners.size'), 0, 'Destroy removes every listener and is terminal');
    assert.equal(await evaluate('wheel(60)'), false);
    await pause(220);
    assert.equal(await evaluate('steps.length'), 8);
    console.log('gestureObserver: wheel/inertia, delta modes, keyboard/editables, touch end/cancel/multitouch, lifecycle and cleanup verified in Chrome.');
} finally {
    clearTimeout(timeout);
    socket?.close();
    chrome.kill();
    await closed;
    rmSync(profile, { recursive: true, force: true });
}
