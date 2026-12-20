import { spawn } from 'node:child_process';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import path from 'node:path';

const directory = fileURLToPath(new URL('../../../../../', import.meta.url)).replace(/\/$/, '');
const profile = mkdtempSync(tmpdir() + '/masonry-browser-');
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
    const css=compileString(readFileSync(directory+'/assets/styles/breakpoints.scss','utf8')+'\n'+readFileSync(directory+'/assets/modules/masonry/masonry.scss','utf8')).css;
    const fixture=readFileSync(directory+'/assets/modules/masonry/tests/browser.html','utf8').replace('<style>','<style>'+css);
    server=createServer((request,response)=>{
        const filename=path.resolve(directory,'.'+new URL(request.url,'http://localhost').pathname);
        if(!filename.startsWith(directory+'/assets/modules/masonry/')){response.writeHead(404).end();return;}
        try{const html=filename.endsWith('/tests/browser.html');response.setHeader('Content-Type',html?'text/html':'text/javascript');response.end(html?fixture:readFileSync(filename));}catch{response.writeHead(404).end();}
    });
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    await send('Page.navigate',{url:'http://127.0.0.1:'+server.address().port+'/assets/modules/masonry/tests/browser.html'});
    for(let n=0;n<150;n++){if(await evaluate(`!!document.body?.dataset.masonryResult`))break;await pause(50);}
    assert.equal(await evaluate(`document.body.dataset.masonryResult`),'ok',await evaluate(`document.querySelector('#masonry-results').textContent`));
    await evaluate(`(async()=>{window.initMasonry=await import('/assets/modules/masonry/masonry.js').then(module=>module.default);window.grid=document.querySelector('.list-masonry');window.life=initMasonry(grid)})()`);await pause(100);
    assert.equal(await evaluate('initMasonry(null)'),undefined,'Invalid roots safely return');
    await evaluate('life.pause()');
    await send('Emulation.setDeviceMetricsOverride',{width:600,height:900,deviceScaleFactor:1,mobile:false});await pause(100);
    assert.equal(await evaluate(`grid.classList.contains('is-masonry-ready')`),false,'Mobile restores native flow');
    await send('Emulation.setDeviceMetricsOverride',{width:1280,height:900,deviceScaleFactor:1,mobile:false});await pause(100);
    assert.equal(await evaluate(`grid.classList.contains('is-masonry-ready')`),false,'Paused module does not measure when returning to desktop');
    await evaluate('life.resume()');await pause(150);
    assert.equal(await evaluate(`grid.classList.contains('is-masonry-ready')`),true,'Resume restores desktop layout');
    await evaluate('life.destroy();life.destroy();life.resume()');await pause(80);
    assert.equal(await evaluate(`grid.classList.contains('is-masonry-ready')`),false,'Destroy stays final');
    await evaluate(`window.savedRO=ResizeObserver;delete window.ResizeObserver`);
    assert.equal(await evaluate('initMasonry(grid)'),undefined,'No ResizeObserver keeps CSS fallback');
    assert.equal(await evaluate(`getComputedStyle(grid).columnCount`),'2');
    await evaluate('window.ResizeObserver=savedRO');
    console.log('Masonry: real SCSS, shortest columns/full rows, resize, offscreen suspension, pause/mobile, fallback and destroy verified.');
} finally {
    clearTimeout(timeout);
    if(server) { server.closeAllConnections(); await new Promise(resolve=>server.close(resolve)); }
    socket?.close();
    child.kill('SIGTERM');
    if (child.exitCode === null && child.signalCode === null) await new Promise(resolve => child.once('exit', resolve));
    rmSync(profile, { recursive: true, force: true });
}
