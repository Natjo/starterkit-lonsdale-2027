/** One vertical intent per gesture, including the trackpad inertia tail. */
export default function gestureObserver({ onStep, threshold = 35, idle = 180, cooldown = 450 } = {}) {
    if (typeof onStep !== 'function') throw new TypeError('gestureObserver requires an onStep callback.');
    if (![threshold, idle, cooldown].every(Number.isFinite) || threshold <= 0 || idle <= 0 || cooldown < 0) {
        throw new RangeError('gestureObserver requires positive threshold/idle and a non-negative cooldown.');
    }
    let enabled = false;
    let disposed = false;
    let fired = false;
    let total = 0;
    let timer;
    let firedAt = -Infinity;
    let lastDirection = 0;
    let lastMagnitude = 0;
    let tailMinimum = Infinity;
    let touchY = null;
    let touchX = null;
    const reset = () => {
        fired = false;
        total = 0;
        lastDirection = 0;
        lastMagnitude = 0;
        tailMinimum = Infinity;
    };
    const settle = () => {
        clearTimeout(timer);
        timer = setTimeout(reset, idle);
    };
    const consume = delta => {
        if (!delta) return;
        const magnitude = Math.abs(delta);
        const direction = Math.sign(delta);
        const now = performance.now();
        settle();
        if (fired) {
            const reversed = lastDirection !== 0 && direction !== lastDirection && magnitude >= 2;
            const accelerated = magnitude >= 8
                && magnitude >= tailMinimum * 3
                && magnitude > lastMagnitude * 1.5;
            const freshIntent = now - firedAt >= cooldown && (reversed || accelerated);
            tailMinimum = Math.min(tailMinimum, magnitude);
            lastMagnitude = magnitude;
            if (!lastDirection) lastDirection = direction;
            if (!freshIntent) return;
            reset();
        }
        if (Math.sign(total) !== direction) total = 0;
        total += delta;
        lastDirection = direction;
        lastMagnitude = magnitude;
        if (Math.abs(total) < threshold) return;
        fired = true;
        firedAt = now;
        tailMinimum = magnitude;
        onStep(direction);
    };
    const wheel = event => {
        if (!enabled || event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
        consume(event.deltaY * unit);
    };
    const touchStart = event => {
        touchY = null;
        touchX = null;
        if (disposed || event.touches.length !== 1) return;
        touchY = event.touches[0].clientY;
        touchX = event.touches[0].clientX;
        reset();
    };
    const touchMove = event => {
        if (!enabled || touchY === null || event.touches.length !== 1) return;
        const touch = event.touches[0];
        const delta = touchY - touch.clientY;
        if (Math.abs(touch.clientX - touchX) > Math.abs(delta)) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        // A touch gesture stays latched until the next touchstart.
        clearTimeout(timer);
        if (!fired && Math.abs(delta) >= threshold) {
            fired = true;
            onStep(Math.sign(delta));
        }
    };
    const touchEnd = () => { touchY = null; touchX = null; };
    const key = event => {
        if (!enabled || event.altKey || event.ctrlKey || event.metaKey
            || event.target?.closest?.('input, textarea, select, button, a, [contenteditable]:not([contenteditable="false"])')) return;
        const direction = { ArrowDown: 1, PageDown: 1, ArrowUp: -1, PageUp: -1 }[event.key]
            ?? (event.key === ' ' ? (event.shiftKey ? -1 : 1) : 0);
        if (!direction) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!event.repeat) onStep(direction);
    };
    // Keep only this passive listener while idle, to remember an incoming swipe.
    window.addEventListener('touchstart', touchStart, { capture: true, passive: true });
    window.addEventListener('touchend', touchEnd, { capture: true, passive: true });
    window.addEventListener('touchcancel', touchEnd, { capture: true, passive: true });
    const detach = () => {
        window.removeEventListener('wheel', wheel, true);
        window.removeEventListener('touchmove', touchMove, true);
        window.removeEventListener('keydown', key, true);
    };
    return {
        enable() {
            if (disposed || enabled) return;
            window.addEventListener('wheel', wheel, { capture: true, passive: false });
            window.addEventListener('touchmove', touchMove, { capture: true, passive: false });
            window.addEventListener('keydown', key, true);
            reset();
            enabled = true;
            fired = true;
            firedAt = performance.now();
            settle();
        },
        disable() { enabled = false; detach(); clearTimeout(timer); reset(); touchY = null; },
        destroy() {
            disposed = true;
            enabled = false;
            clearTimeout(timer);
            detach();
            window.removeEventListener('touchstart', touchStart, true);
            window.removeEventListener('touchend', touchEnd, true);
            window.removeEventListener('touchcancel', touchEnd, true);
        },
    };
}
