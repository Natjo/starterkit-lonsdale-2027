export default function initDisclosure(root) {
    const button = root.querySelector(':scope > .disclosure__trigger');
    const panel = root.querySelector(':scope > .disclosure__panel');
    const label = button?.querySelector('[data-btn-label]')
        ?? button?.querySelector(':scope > div > span, :scope > span')
        ?? [...(button?.childNodes ?? [])].find(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
    const labelClosed = root.dataset.label;
    const labelOpen = root.dataset.labelOpen;

    if (!button || !panel || !label || !labelClosed || !labelOpen
        || button.getAttribute('aria-controls') !== panel.id) return;

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const originalHeight = panel.style.height;
    const originalOverflow = panel.style.overflow;
    const originalInert = panel.inert;
    let animation = null;
    let version = 0;

    const setExpanded = (expanded, immediate = false) => {
        const from = panel.hidden ? 0 : panel.getBoundingClientRect().height;
        const currentVersion = ++version;
        animation?.cancel();
        animation = null;
        button.setAttribute('aria-expanded', String(expanded));
        label.textContent = expanded ? labelOpen : labelClosed;
        panel.inert = !expanded;
        panel.hidden = false;
        panel.style.height = originalHeight;
        const to = expanded ? panel.getBoundingClientRect().height : 0;
        const finish = () => {
            if (version !== currentVersion) return;
            animation = null;
            panel.hidden = !expanded;
            panel.style.height = originalHeight;
            panel.style.overflow = originalOverflow;
        };
        if (immediate || motion.matches || typeof panel.animate !== 'function') {
            finish();
            return;
        }
        panel.style.overflow = 'hidden';
        panel.style.height = `${to}px`;
        animation = panel.animate([
            { height: `${from}px` },
            { height: `${to}px` },
        ], { duration: 400, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' });
        animation.finished.then(finish).catch(() => {});
    };

    const controller = new AbortController();
    button.addEventListener('click', () => {
        setExpanded(button.getAttribute('aria-expanded') !== 'true');
    }, { signal: controller.signal });
    panel.querySelector(':scope > [data-disclosure-close]')?.addEventListener('click', () => {
        button.focus({ preventScroll: true });
        setExpanded(false);
    }, { signal: controller.signal });

    button.hidden = false;
    setExpanded(button.getAttribute('aria-expanded') === 'true', true);
    motion.addEventListener('change', () => {
        setExpanded(button.getAttribute('aria-expanded') === 'true', true);
    }, { signal: controller.signal });

    return () => {
        controller.abort();
        setExpanded(true, true);
        panel.inert = originalInert;
        button.hidden = true;
    };
}
