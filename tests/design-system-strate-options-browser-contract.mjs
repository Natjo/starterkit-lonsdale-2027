import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const profile = mkdtempSync(join(tmpdir(), 'ds-strate-options-browser-'));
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
    const rendered = spawnSync(process.env.PHP_BIN || '/opt/homebrew/bin/php', [new URL('./design-system-strate-options-contract.php', import.meta.url).pathname], { encoding: 'utf8', env: { ...process.env, DS_OPTIONS_HTML: '1' } });
    assert.equal(rendered.status, 0, rendered.stderr);
    const html = `<main id="guide"><section class="design-system-section" id="strate-image"><div data-design-system-strate-tools><button type="button" data-design-system-panel-toggle aria-expanded="false" aria-controls="panel-options">Options</button><div id="panel-options" data-design-system-panel="options" hidden>${rendered.stdout}</div></div><div class="design-system-strate-preview"><section class="strate mt-md reverse">Example</section></div></section></main>`;
    await evaluate(`document.body.innerHTML=${JSON.stringify(html)}`);
    await evaluate(readFileSync(new URL('../design-system/design-system.js', import.meta.url), 'utf8').replace('export default function initDesignSystem', 'window.initDesignSystem = function initDesignSystem'));
    await evaluate(`window.cleanup=initDesignSystem(document.querySelector('#guide'));document.querySelector('[data-design-system-panel-toggle]').click()`);
    assert.equal(await evaluate(`document.querySelector('#panel-options').hidden`), false);
    assert.ok(await evaluate(`document.querySelectorAll('#panel-options [data-strate-option]').length>=7`));
    assert.equal(await evaluate(`document.querySelector('[data-strate-field="reverse"]').checked`), true);
    await evaluate(`window.preview=document.querySelector('.strate');document.querySelector('[data-strate-field="reverse"]').click();document.querySelector('[data-strate-field="center"]').click()`);
    assert.equal(await evaluate(`preview.classList.contains('reverse')`), false);
    assert.equal(await evaluate(`preview.classList.contains('center')`), true);
    assert.equal(await evaluate(`document.querySelector('.strate')===preview`), true, 'Keep the original hydrated preview DOM');

    await evaluate(`{const select=document.querySelector('[data-strate-option="margin.top"]');select.value='lg';select.dispatchEvent(new Event('input',{bubbles:true}))}`);
    assert.equal(await evaluate(`document.querySelector('.strate').classList.contains('mt-lg')`), true, JSON.stringify(await evaluate(`({classes:document.querySelector('.strate').className,value:document.querySelector('[data-strate-option="margin.top"]').value,disabled:document.querySelector('[data-strate-option="margin.top"]').disabled,message:document.querySelector('[data-strate-options-message]').textContent})`)));
    await evaluate(`{const toggle=document.querySelector('[data-strate-option="background.hasbackground"]');toggle.checked=true;toggle.dispatchEvent(new Event('input',{bubbles:true}))}`);
    assert.equal(await evaluate(`document.querySelector('[data-strate-option="background.color"]').disabled`), false);
    await evaluate(`document.querySelector('[type="reset"]').click();new Promise(resolve=>requestAnimationFrame(resolve))`);
    assert.equal(await evaluate(`document.querySelector('.strate').className`), 'strate mt-md reverse');
    assert.equal(await evaluate(`document.querySelector('[data-strate-option="background.color"]').disabled`), true);
    assert.equal(await evaluate(`document.querySelector('[data-strate-field="reverse"]').checked`), true);
    assert.equal(await evaluate(`document.querySelector('[data-strate-field="center"]').checked`), false);
    assert.equal(await evaluate(`preview.classList.contains('center')`), false);

    await evaluate(`document.querySelector('#guide').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}))`);
    assert.equal(await evaluate(`document.querySelector('#panel-options').hidden`), true);
    await evaluate('cleanup()');
    // With no common options, a specific switch must leave margins/background intact.
    await evaluate(`document.querySelectorAll('.design-system-strate-options-group').forEach(section=>{if(!section.querySelector('[data-strate-field]'))section.remove()});preview.classList.add('bg-color-2');window.cleanupSpecific=initDesignSystem(document.querySelector('#guide'));document.querySelector('[data-strate-field="reverse"]').click()`);
    assert.equal(await evaluate(`preview.classList.contains('mt-md') && preview.classList.contains('bg-color-2')`), true);
    assert.equal(await evaluate(`preview.classList.contains('reverse')`), false);
    await evaluate(`document.querySelector('[type="reset"]').click();new Promise(resolve=>requestAnimationFrame(resolve))`);
    assert.equal(await evaluate(`preview.classList.contains('reverse')`), true);
    await evaluate('cleanupSpecific()');

    console.log('DS strate options: cloned controls visible; panel open/close, margins, backgrounds and reset verified in Chrome.');
} finally {
    clearTimeout(timeout);
    socket?.close();
    chrome.kill();
    await closed;
    rmSync(profile, { recursive: true, force: true });
}
