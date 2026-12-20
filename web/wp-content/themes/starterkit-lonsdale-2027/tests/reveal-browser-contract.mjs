import { spawn } from 'node:child_process';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import path from 'node:path';

const directory = fileURLToPath(new URL('../../../../../', import.meta.url)).replace(/\/$/, '');
const profile = mkdtempSync(tmpdir() + '/reveal-browser-');
const child = spawn(process.env.CHROME_BIN || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless', '--no-sandbox', '--disable-gpu', '--no-first-run', '--disable-background-networking', '--remote-debugging-port=0', '--user-data-dir=' + profile]);
const timeout = setTimeout(() => { child.kill('SIGKILL'); process.exit(1); }, 45000);
let socket;
let server;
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



    const evaluate=async expression=>{const value=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(value.exceptionDetails)throw new Error(JSON.stringify(value.exceptionDetails));return value.result.value;};
    const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    const {createRequire}=await import('node:module');
    const {compileString}=createRequire(directory+'/package.json')('sass');
    const css=compileString(readFileSync(directory+'/assets/modules/reveal/reveal.scss','utf8')).css;
    const fixture=readFileSync(directory+'/assets/modules/reveal/tests/browser.html','utf8')
        .replace('<style>','<script>window.nativeIO=IntersectionObserver;window.testErrors=[];addEventListener("error",e=>testErrors.push(e.message));</script><style>'+css);
    server=createServer((request,response)=>{
        const filename=path.resolve(directory,'.'+new URL(request.url,'http://localhost').pathname);
        if(!filename.startsWith(directory+'/assets/modules/')){response.writeHead(404).end();return;}
        try{
            const html=filename.endsWith('/reveal/tests/browser.html');
            response.setHeader('Content-Type',html?'text/html':'text/javascript');
            response.end(html?fixture:readFileSync(filename));
        }catch{response.writeHead(404).end();}
    });
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const origin='http://127.0.0.1:'+server.address().port;
    await send('Page.navigate',{url:origin+'/assets/modules/reveal/tests/browser.html'});
    for(let n=0;n<100;n++){if(await evaluate(`!!document.body?.dataset.result`))break;await pause(50);}
    assert.equal(await evaluate(`document.body.dataset.result`),'ok',await evaluate(`document.querySelector('#result').textContent`));
    await evaluate(`(async()=>{window.initReveal=await import('/assets/modules/reveal/reveal.js').then(module=>module.initReveal);window.root=document.createElement('main');root.innerHTML='<div data-reveal-group><p data-reveal="up">One</p><p data-reveal="up">Two</p></div>';document.body.prepend(root);window.life=initReveal(root)})()`);await pause(80);
    assert.equal(await evaluate(`getComputedStyle(root.querySelector('[data-reveal]')).opacity`),'0','CSS hides pending descendants');
    await evaluate(`life.destroy();window.IntersectionObserver=nativeIO;window.life=initReveal(root)`);await pause(1300);
    assert.equal(await evaluate(`root.querySelector('[data-reveal]').classList.contains('is-revealed')`),true,'Real intersection reveals visible items');
    assert.equal(await evaluate(`getComputedStyle(root.querySelector('[data-reveal]')).opacity`),'1','CSS transition completes');
    await evaluate('life.destroy()');
    await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
    await evaluate('life=initReveal(root)');await pause(80);
    assert.equal(await evaluate(`getComputedStyle(root.querySelector('[data-reveal]')).opacity`),'1','Reduced motion remains visible');
    assert.equal(await evaluate(`getComputedStyle(root.querySelector('[data-reveal]')).transitionDuration`),'0s');
    await evaluate('life.destroy()');
    await send('Emulation.setEmulatedMedia',{features:[]});
    await evaluate(`delete window.IntersectionObserver;life=initReveal(root)`);await pause(80);
    assert.equal(await evaluate(`root.querySelector('[data-reveal]').classList.contains('is-revealed')`),true,'No IntersectionObserver reveals immediately');
    await evaluate('life.destroy();window.IntersectionObserver=nativeIO');

    await evaluate(`window.targets=[];window.IntersectionObserver=class{observe(el){targets.push(el)}disconnect(){}unobserve(){}};window.groupRoot=document.createElement('section');groupRoot.dataset.revealGroup='';groupRoot.innerHTML='<p data-reveal="up">A</p><p data-reveal="up">B</p>';document.body.prepend(groupRoot);window.groupLife=initReveal(groupRoot)`);await pause(80);
    assert.equal(await evaluate(`targets.length===1 && targets[0]===groupRoot`),true,'A root group is a single observation target');
    await evaluate('groupLife.destroy();targets.length=0;groupLife.replay()');await pause(80);
    assert.equal(await evaluate('targets.length'),0,'Replay after destroy does not restart observers');
    await evaluate(`window.selfRoot=document.createElement('p');selfRoot.dataset.reveal='up';selfRoot.textContent='Self';document.body.prepend(selfRoot);window.selfLife=initReveal(selfRoot)`);await pause(80);
    assert.equal(await evaluate('getComputedStyle(selfRoot).opacity'),'0','Root targets use the real reveal CSS');
    await evaluate('selfLife.destroy();selfLife.destroy();window.IntersectionObserver=nativeIO');
    assert.deepEqual(await evaluate('testErrors'),[]);
    console.log('Reveal: provided contracts, real CSS transitions/IO, reduced motion and IO fallback verified.');
} finally {
    clearTimeout(timeout);
    if(server) { server.closeAllConnections(); await new Promise(resolve=>server.close(resolve)); }
    socket?.close();
    child.kill('SIGTERM');
    if (child.exitCode === null && child.signalCode === null) await new Promise(resolve => child.once('exit', resolve));
    rmSync(profile, { recursive: true, force: true });
}
