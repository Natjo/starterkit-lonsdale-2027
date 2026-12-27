import { scrollAnimation, stagger, style } from "@modules/scrollDriver/scrollDriver";
import { splitText } from "@modules/splitText/splitText";

function textAnimated(el, { trigger, range = [85, 40], onProgress } = {}) {
    const title = el?.querySelector?.(".text-animated");
    const target = trigger ?? title;
    if (title?.nodeType !== 1 || target?.nodeType !== 1) return;

    const motion = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let animation = null;
    let restoreSplit = null;
    let io = null;
    let initializing = false;
    let paused = false;
    let disposed = false;
    let progressCallback = typeof onProgress === "function" ? onProgress : null;

    const clearSplit = () => {
        const restore = restoreSplit;
        restoreSplit = null;
        if (!restore) return;
        style.clear(title);
        restore();
    };

    const resetAnimation = () => {
        const current = animation;
        animation = null;
        try {
            current?.destroy();
        } finally {
            clearSplit();
        }
    };

    const updateText = progress => {
        stagger(title, progress);
        if (!progressCallback) return;
        try {
            progressCallback(progress);
        } catch (error) {
            // Keep the animation and its cleanup reachable, without logging every frame.
            progressCallback = null;
            console.error("[textAnimated] onProgress failed", error);
        }
    };

    const initialize = () => {
        if (initializing || animation || paused || disposed || motion?.matches) return;
        initializing = true;
        try {
            const originalVars = ["--p", "--denom", "--softness"].map(name => ({
                name, value: title.style.getPropertyValue(name), priority: title.style.getPropertyPriority(name),
            }));
            const hadStyle = title.hasAttribute("style");
            const { chars, restore } = splitText(title);
            restoreSplit = () => {
                restore();
                for (const { name, value, priority } of originalVars) {
                    if (value) title.style.setProperty(name, value, priority);
                }
                if (!hadStyle && !title.getAttribute("style")) title.removeAttribute("style");
            };
            if (!chars.length) { clearSplit(); return; }

            const candidate = scrollAnimation(target, {
                range,
                update(event) { event.timeline(0, 100, updateText); },
            });
            if (!candidate || disposed || motion?.matches) {
                candidate?.destroy();
                clearSplit();
                return;
            }
            animation = candidate;
            if (paused) animation.pause();
        } catch (error) {
            resetAnimation();
            console.error("[textAnimated] Initialization failed", error);
        } finally {
            initializing = false;
        }
    };

    const observe = () => {
        if (disposed || paused || motion?.matches) return;
        if (animation) { animation.resume(); return; }
        if (typeof IntersectionObserver !== "function") { initialize(); return; }
        io ??= new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) return;
            io.disconnect();
            initialize();
        }, { rootMargin: "100px 0px", threshold: 0 });
        io.observe(title);
    };

    const onMotionChange = () => {
        if (disposed) return;
        if (motion.matches) {
            io?.disconnect();
            resetAnimation();
        } else observe();
    };

    const pause = () => {
        if (paused || disposed) return;
        paused = true;
        io?.disconnect();
        animation?.pause();
    };
    const resume = () => {
        if (!paused || disposed) return;
        paused = false;
        observe();
    };
    const destroy = () => {
        if (disposed) return;
        disposed = true;
        io?.disconnect();
        motion?.removeEventListener?.("change", onMotionChange);
        resetAnimation();
    };

    motion?.addEventListener?.("change", onMotionChange);
    observe();
    return { pause, resume, destroy };
}

export default textAnimated;
