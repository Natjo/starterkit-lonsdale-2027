import { spawn, spawnSync } from 'node:child_process';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const directory = fileURLToPath(new URL('../../../../../', import.meta.url)).replace(/\/$/, '');
const profile = mkdtempSync(tmpdir() + '/critical-maps-browser-');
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


    const sheets = [];
    socket.addEventListener('message', ({data}) => {
        const event = JSON.parse(data);
        if(event.method === 'CSS.styleSheetAdded') sheets.push(event.params.header);
    });
    await send('DOM.enable');
    await send('CSS.enable');
    const result = spawnSync('php', [directory + '/web/wp-content/themes/starterkit-lonsdale-2027/tests/critical-maps-contract.php', '--html'], {encoding:'utf8'});
    assert.equal(result.status, 0, result.stderr);
    await send('Page.setDocumentContent', {frameId:(await send('Page.getFrameTree')).frameTree.frame.id, html:result.stdout});
    await new Promise(resolve=>setTimeout(resolve,150));
    const mapped = sheets.filter(sheet=>sheet.sourceURL.startsWith('https://example.test/assets/css/'));
    assert.equal(mapped.length, 3, JSON.stringify(sheets));
    for (const sheet of mapped) {
        assert.ok(sheet.sourceMapURL.startsWith(sheet.sourceURL+'.map?ver='), 'DevTools must expose the correct map per stylesheet');
        assert.equal(sheet.hasSourceURL, true);
    }
    console.log('Critical maps: Chrome DevTools recognizes separate named base/hero stylesheets and absolute map URLs.');
} finally {
    clearTimeout(timeout);
    socket?.close();
    child.kill('SIGTERM');
    if (child.exitCode === null && child.signalCode === null) await new Promise(resolve => child.once('exit', resolve));
    rmSync(profile, { recursive: true, force: true });
}
