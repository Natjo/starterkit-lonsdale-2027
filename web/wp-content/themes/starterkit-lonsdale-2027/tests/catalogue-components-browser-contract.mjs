import { spawn } from 'node:child_process';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import path from 'node:path';

const directory = fileURLToPath(new URL('../../../../../', import.meta.url)).replace(/\/$/, '');
const profile = mkdtempSync(tmpdir() + '/catalogue-components-browser-');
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
    const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
    server = createServer((request, response) => {
        const pathname = new URL(request.url, 'http://localhost').pathname;
        const filename=path.resolve(directory,'.'+pathname);
        if(!filename.startsWith(directory+'/assets/')&&!filename.startsWith(directory+'/tests/')){response.writeHead(404).end();return;}
        try {
            response.setHeader('Content-Type',filename.endsWith('.html')?'text/html':filename.endsWith('.json')?'application/json':'text/javascript');
            response.end(readFileSync(filename));
        } catch { response.writeHead(404).end(); }
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const origin='http://127.0.0.1:'+server.address().port;
    for(const [fixture,attribute] of [['/assets/components/disclosure/tests/browser.html','disclosureResult'],['/tests/lottie-source-browser-contract.html','result']]) {
        await send('Page.navigate',{url:origin+fixture});
        for(let n=0;n<150;n++){const result=await evaluate(`document.body?.dataset[${JSON.stringify(attribute)}]`);if(result&&result!=='pending')break;await pause(50);}
        assert.equal(await evaluate(`document.body?.dataset[${JSON.stringify(attribute)}]`),'ok',await evaluate('document.body?.textContent'));
    }
    console.log('Disclosure: text-only trigger, icons, nested panels and cleanup; Lottie: real local vendor, JSON loading, SVG ratio and destroy OK.');

} finally {
    clearTimeout(timeout);
    if(server) { server.closeAllConnections(); await new Promise(resolve=>server.close(resolve)); }
    socket?.close();
    child.kill('SIGTERM');
    if (child.exitCode === null && child.signalCode === null) await new Promise(resolve => child.once('exit', resolve));
    rmSync(profile, { recursive: true, force: true });
}
