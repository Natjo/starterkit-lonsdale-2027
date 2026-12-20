import { spawn } from 'node:child_process';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import path from 'node:path';

const directory = fileURLToPath(new URL('../../../../../', import.meta.url)).replace(/\/$/, '');
const profile = mkdtempSync(tmpdir() + '/text-animated-browser-');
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
    const { createRequire } = await import('node:module');
    const { compileString } = createRequire(directory + '/package.json')('sass');
    const css = compileString(readFileSync(directory + '/assets/modules/textAnimated/textAnimated.scss', 'utf8')).css;
    server = createServer((request, response) => {
        const pathname = new URL(request.url, 'http://localhost').pathname;
        if (pathname === '/') {
            response.setHeader('Content-Type', 'text/html');
            response.end('<style>' + css + '</style><div style="height:900px"></div><section id="root"><h2 class="text-animated">Animation du texte au scroll</h2></section><div style="height:1500px"></div>');
            return;
        }
        const filename = path.resolve(directory, '.' + pathname);
        if (!filename.startsWith(directory + '/assets/modules/')) { response.writeHead(404).end(); return; }
        try {
            response.setHeader('Content-Type', 'text/javascript');
            response.end(readFileSync(filename, 'utf8').replace(/(["'])@modules\/([^"']+)\1/g, (_, quote, name) => quote + '/assets/modules/' + name + '.js' + quote));
        } catch { response.writeHead(404).end(); }
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    await send('Page.navigate', { url: 'http://127.0.0.1:' + server.address().port });
    await pause(150);
    await evaluate(`(async () => {
        window.init = (await import('/assets/modules/textAnimated/textAnimated.js')).default;
        window.title = document.querySelector('.text-animated');
        window.original = title.innerHTML;
        window.life = init(document.querySelector('#root'));
        scrollTo(0, 500);
    })()`);
    await pause(250);
    assert.ok(await evaluate(`title.querySelectorAll('.char').length > 0`), 'Real IO splits the title');
    const before = await evaluate(`title.style.getPropertyValue('--p')`);
    await evaluate('scrollTo(0, 850)');
    await pause(250);
    assert.notEqual(await evaluate(`title.style.getPropertyValue('--p')`), before, 'ScrollDriver updates progression');
    await evaluate('life.pause(); life.resume(); life.destroy(); life.destroy()');
    assert.equal(await evaluate('title.innerHTML === original'), true, 'Destroy restores the original text');
    await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    assert.equal(await evaluate(`init(document.querySelector('#root')) === undefined && title.innerHTML === original`), true, 'Reduced motion leaves text intact');
    console.log('textAnimated: relocated imports, real scroll progression, lifecycle cleanup and reduced motion verified.');

} finally {
    clearTimeout(timeout);
    if(server) { server.closeAllConnections(); await new Promise(resolve=>server.close(resolve)); }
    socket?.close();
    child.kill('SIGTERM');
    if (child.exitCode === null && child.signalCode === null) await new Promise(resolve => child.once('exit', resolve));
    rmSync(profile, { recursive: true, force: true });
}
