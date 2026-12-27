import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const profile = mkdtempSync(join(tmpdir(), 'text-animated-browser-'));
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
    const dataModule = source => 'data:text/javascript;base64,' + Buffer.from(source).toString('base64');
    const driverUrl = dataModule(readFileSync(new URL('../assets/modules/scrollDriver/scrollDriver.js', import.meta.url), 'utf8'));
    const splitUrl = dataModule(readFileSync(new URL('../assets/modules/splitText/splitText.js', import.meta.url), 'utf8'));
    const textSource = readFileSync(new URL('../assets/modules/textAnimated/textAnimated.js', import.meta.url), 'utf8');
    const textUrl = dataModule(textSource.replace('@modules/scrollDriver/scrollDriver', driverUrl).replace('@modules/splitText/splitText', splitUrl));
    await evaluate(`document.body.innerHTML='<section id="root" style="height:500px"><h2 class="text-animated" style="--p:.42!important;--denom:9;--softness:4!important;color:red">Hello <strong>world</strong></h2></section>';
        window.root=document.querySelector('#root');window.title=root.querySelector('h2');
        window.originalHTML=title.innerHTML;window.originalStyle=title.getAttribute('style');window.strong=title.querySelector('strong');
        window.observers=[];
        window.IntersectionObserver=class {
            constructor(callback){this.callback=callback;this.elements=new Set();observers.push(this)}
            observe(element){this.elements.add(element)}
            unobserve(element){this.elements.delete(element)}
            disconnect(){this.elements.clear()}
        };
        window.intersect=element=>{for(const observer of [...observers])if(observer.elements.has(element))observer.callback([{target:element,isIntersecting:true}])};
        window.motion=new EventTarget();motion.matches=false;window.motionListeners=new Set();
        const add=motion.addEventListener.bind(motion),remove=motion.removeEventListener.bind(motion);
        motion.addEventListener=(type,listener)=>{motionListeners.add(listener);add(type,listener)};
        motion.removeEventListener=(type,listener)=>{motionListeners.delete(listener);remove(type,listener)};
        window.matchMedia=()=>motion;
        window.setReduced=value=>{motion.matches=value;motion.dispatchEvent(new Event('change'))};
        window.errors=[];console.error=(...args)=>errors.push(args.map(String).join(' '));
        window.progress=[];`);
    await evaluate(`(async()=>{window.driverModule=await import(${JSON.stringify(driverUrl)});window.textAnimated=(await import(${JSON.stringify(textUrl)})).default})()`);
    assert.equal(await evaluate('textAnimated(document.createElement("div"))'), undefined);
    assert.equal(await evaluate('textAnimated(root,{trigger:{}})'), undefined);
    await evaluate('window.life=textAnimated(root,{trigger:root,range:[90,30],onProgress:value=>progress.push(value)})');
    assert.equal(await evaluate('title.querySelectorAll(".char").length'), 0, 'Split is deferred');
    assert.equal(await evaluate('motionListeners.size'), 1);
    await evaluate('intersect(title);window.driver=driverModule.ScrollDriver()');
    assert.ok(await evaluate('title.querySelectorAll(".char").length>0'));
    assert.equal(await evaluate('title.querySelector("strong")===strong'), true, 'Inline element identity preserved');
    assert.equal(await evaluate('driver._sections[0].el===root'), true, 'Custom trigger owns the driver registration');
    assert.deepEqual(await evaluate('driver._sections[0]._type'), [90, 30]);
    assert.ok(await evaluate('progress.length>0 && progress.every(value=>value>=0 && value<=1)'));
    await evaluate('window.firstChar=title.querySelector(".char");life.pause();life.pause()');
    assert.equal(await evaluate('driver._sections.length'), 0);
    await evaluate('life.resume();life.resume()');
    assert.equal(await evaluate('driver._sections.length'), 1);
    assert.equal(await evaluate('title.querySelector(".char")===firstChar'), true, 'Resume does not split twice');
    await evaluate('setReduced(true)');
    assert.equal(await evaluate('driver._sections.length'), 0);
    assert.equal(await evaluate('title.innerHTML===originalHTML'), true);
    assert.equal(await evaluate('title.style.getPropertyValue("--p")'), '.42');
    assert.equal(await evaluate('title.style.getPropertyPriority("--p")'), 'important');
    assert.equal(await evaluate('title.style.getPropertyValue("--denom")'), '9');
    assert.equal(await evaluate('title.style.getPropertyPriority("--softness")'), 'important');
    await evaluate('setReduced(false);intersect(title)');
    assert.equal(await evaluate('driver._sections.length'), 1, 'Motion preference can re-enable animation');
    await evaluate('life.destroy();life.destroy();life.resume()');
    assert.equal(await evaluate('driver._sections.length'), 0);
    assert.equal(await evaluate('motionListeners.size'), 0);
    assert.equal(await evaluate('title.innerHTML===originalHTML && title.querySelector("strong")===strong'), true);
    assert.equal(await evaluate('title.style.getPropertyValue("color")'), 'red');
    assert.equal(await evaluate('driver._enabled'), false, 'Last animation releases global driver listeners');
    // Reduced motion at mount still returns a controllable lifecycle.
    await evaluate('setReduced(true);window.waitingLife=textAnimated(root)');
    assert.equal(await evaluate('typeof waitingLife.destroy'), 'function');
    assert.equal(await evaluate('title.querySelector(".char")'), null);
    await evaluate('waitingLife.pause();setReduced(false);intersect(title)');
    assert.equal(await evaluate('title.querySelector(".char")'), null, 'Media changes do not bypass pause');
    await evaluate('waitingLife.resume();intersect(title)');
    assert.ok(await evaluate('!!title.querySelector(".char")'));
    await evaluate('waitingLife.destroy()');
    // An onProgress error is reported once, but updates and cleanup remain functional.
    await evaluate('window.throwing=textAnimated(root,{onProgress(){throw Error("callback failure")}});intersect(title)');
    await evaluate('for(const value of [.3,.7])driver._sections[0]._animation({timeline(start,end,callback){callback(value)}})');
    assert.equal(await evaluate('errors.length'), 1);
    assert.equal(await evaluate('title.style.getPropertyValue("--p")'), '0.7');
    await evaluate('throwing.destroy()');
    assert.equal(await evaluate('title.innerHTML===originalHTML'), true);
    // Initialization failures restore the split and CSS even before a lifecycle exists.
    const failingDriver = dataModule(`export { stagger, style } from ${JSON.stringify(driverUrl)}; export function scrollAnimation(){throw Error('driver failure')}`);
    const failingText = dataModule(textSource.replace('@modules/scrollDriver/scrollDriver', failingDriver).replace('@modules/splitText/splitText', splitUrl));
    await evaluate(`(async()=>{window.failing=(await import(${JSON.stringify(failingText)})).default(root);intersect(title)})()`);
    assert.equal(await evaluate('title.innerHTML===originalHTML'), true);
    assert.equal(await evaluate('title.style.getPropertyValue("--p")'), '.42');
    assert.equal(await evaluate('errors.length'), 2);
    await evaluate('failing.destroy()');
    assert.equal(await evaluate('motionListeners.size'), 0);
    assert.equal(await evaluate('observers.every(observer=>observer.elements.size===0)'), true);
    // Destroy before the lazy split prevents any later initialization.
    await evaluate('window.early=textAnimated(root);early.destroy();intersect(title)');
    assert.equal(await evaluate('title.querySelector(".char")'), null);
    assert.equal(await evaluate('motionListeners.size'), 0);
    console.log('textAnimated: real ScrollDriver/splitText, trigger/range/progress, deferred split, pause/resume, dynamic reduced motion, initial-style restoration and error cleanup verified in Chrome.');
} finally {
    clearTimeout(timeout);
    socket?.close();
    chrome.kill();
    await closed;
    rmSync(profile, { recursive: true, force: true });
}
