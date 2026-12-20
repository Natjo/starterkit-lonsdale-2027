const GAP = 8;
const MARGIN = 16;
const MIN_FRAME = 300;
const supportsAnchor = () => typeof CSS !== "undefined" && CSS.supports?.("anchor-name: --popover");

/** Hauteur utile du contenu (sans le min-height visuel du cadre). */
const measureContentHeight = content => {
    const body = content.querySelector(":scope > .popover-body");
    if (!(body instanceof HTMLElement)) return content.scrollHeight;

    const style = getComputedStyle(content);
    const padding = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom);

    return body.scrollHeight + (Number.isFinite(padding) ? padding : 0);
};

/** Hauteur du header fixe, en pixels, lue depuis `--header-height` (px ou rem). */
const headerHeight = () => {
    const root = document.documentElement;
    const value = getComputedStyle(root).getPropertyValue("--header-height").trim();
    const amount = Number.parseFloat(value);
    if (!Number.isFinite(amount)) return 0;

    return value.endsWith("rem")
        ? amount * Number.parseFloat(getComputedStyle(root).fontSize)
        : amount;
};

/**
 * Choisit le côté du cadre dans tous les navigateurs : les replis
 * `position-try` ne se comportent pas partout de la même façon. Avec le
 * positionnement d'ancre, le CSS colle ensuite le cadre au bouton ; sans lui,
 * le module calcule aussi `top` et `left`.
 */
export default popover => {
    if (!(popover instanceof HTMLElement)) return;

    const trigger = popover.querySelector(":scope > .popover-trigger");
    const content = popover.querySelector(":scope > .popover-content");
    if (!(trigger instanceof HTMLElement) || !(content instanceof HTMLElement)) return;
    if (typeof content.showPopover !== "function") return;

    const anchored = supportsAnchor();
    const controller = new AbortController();
    const { signal } = controller;
    let openController = null;
    let frame = 0;

    const place = () => {
        frame = 0;
        const scrollTop = content.scrollTop;

        const triggerBounds = trigger.getBoundingClientRect();
        const spaceAbove = Math.max(0, triggerBounds.top - GAP - headerHeight() - MARGIN);
        const spaceBelow = Math.max(0, window.innerHeight - MARGIN - triggerBounds.bottom - GAP);
        const preferBelow = popover.classList.contains("popover-bottom");

        const intrinsic = measureContentHeight(content);
        const frameHeight = Math.max(intrinsic, MIN_FRAME);
        const fitsAbove = frameHeight <= spaceAbove;
        const fitsBelow = frameHeight <= spaceBelow;

        const side = preferBelow
            ? (fitsBelow || (!fitsAbove && spaceBelow >= spaceAbove) ? "bottom" : "top")
            : (!fitsAbove && (fitsBelow || spaceBelow >= spaceAbove) ? "bottom" : "top");

        const available = side === "bottom" ? spaceBelow : spaceAbove;
        content.dataset.side = side;

        if (frameHeight > available && available > 0) {
            content.classList.add("is-height-limited");
            content.style.minHeight = "0px";
            content.style.maxHeight = `${Math.round(available)}px`;
        } else {
            content.classList.remove("is-height-limited");
            content.style.removeProperty("min-height");
            content.style.removeProperty("max-height");
        }

        content.scrollTop = scrollTop;

        if (anchored) return;

        const contentBounds = content.getBoundingClientRect();
        const top = side === "bottom"
            ? triggerBounds.bottom + GAP
            : triggerBounds.top - GAP - contentBounds.height;
        const aligned = popover.classList.contains("popover-align-left")
            ? triggerBounds.left
            : popover.classList.contains("popover-align-right")
                ? triggerBounds.right - contentBounds.width
                : triggerBounds.left + (triggerBounds.width - contentBounds.width) / 2;
        const left = Math.max(MARGIN, Math.min(aligned, window.innerWidth - MARGIN - contentBounds.width));

        content.style.top = `${Math.round(top)}px`;
        content.style.left = `${Math.round(left)}px`;
    };

    const schedule = () => {
        if (!frame && content.matches(":popover-open")) frame = requestAnimationFrame(place);
    };

    const containWheel = event => {
        if (event.ctrlKey || event.deltaY === 0) return;
        if (!(event.target instanceof Node) || !content.contains(event.target)) return;

        const maxScroll = content.scrollHeight - content.clientHeight;
        event.lenisStopPropagation = true;

        if (maxScroll <= 1) {
            if (event.cancelable) event.preventDefault();
            return;
        }

        const atTop = content.scrollTop <= 0;
        const atBottom = content.scrollTop >= maxScroll - 1;
        const blocked = event.deltaY < 0 ? atTop : atBottom;

        if (blocked) {
            if (event.cancelable) event.preventDefault();
            return;
        }

        if (event.cancelable) event.preventDefault();
        const delta = event.deltaMode === WheelEvent.DOM_DELTA_LINE
            ? event.deltaY * (Number.parseFloat(getComputedStyle(content).lineHeight) || 16)
            : event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? event.deltaY * content.clientHeight : event.deltaY;
        content.scrollTop += delta;
    };

    content.addEventListener("toggle", event => {
        openController?.abort();
        openController = null;

        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        if (event.newState !== "open") return;

        openController = new AbortController();
        const options = { signal: openController.signal, passive: true };
        window.addEventListener("scroll", schedule, { ...options, capture: true });
        window.addEventListener("resize", schedule, options);
        content.addEventListener("wheel", containWheel, { signal: openController.signal, passive: false });
        place();
        schedule();

        if ("IntersectionObserver" in window) {
            const observer = new IntersectionObserver(([entry]) => {
                if (entry?.isIntersecting || !content.matches(":popover-open")) return;

                if (content.contains(document.activeElement)) trigger.focus({ preventScroll: true });
                content.hidePopover();
            }, { rootMargin: `-${Math.round(headerHeight())}px 0px 0px 0px` });

            observer.observe(trigger);
            openController.signal.addEventListener("abort", () => observer.disconnect(), { once: true });
        }
    }, { signal });

    return () => {
        controller.abort();
        openController?.abort();
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        if (content.matches(":popover-open")) {
            if (content.contains(document.activeElement)) trigger.focus({ preventScroll: true });
            content.hidePopover();
        }
        ["top", "left", "max-height", "min-height"].forEach(property => {
            content.style.removeProperty(property);
        });
        content.classList.remove("is-height-limited");
        delete content.dataset.side;
    };
};
