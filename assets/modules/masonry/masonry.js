const ITEM_PROPERTIES = ['--masonry-width', '--masonry-x', '--masonry-y'];

const snapshot = (element, names) => names.map(name => [
    name, element.style.getPropertyValue(name), element.style.getPropertyPriority(name),
]);
const restore = (element, properties) => properties.forEach(([name, value, priority]) => {
    if (value) element.style.setProperty(name, value, priority);
    else element.style.removeProperty(name);
});
const write = (element, name, value) => {
    if (element.style.getPropertyValue(name) !== value) element.style.setProperty(name, value);
};

export default function initMasonry(container) {
    if (!container || typeof container.querySelectorAll !== 'function') return;
    const roots = container.matches?.('.list-masonry')
        ? [container] : [...container.querySelectorAll('.list-masonry')];
    if (!roots.length || !('ResizeObserver' in window)) return;

    const media = window.matchMedia('(min-width: 768px)');
    const grids = [];
    const pending = new Set();
    let frame = 0;
    let paused = false;
    let destroyed = false;
    const canMeasure = () => !destroyed && !paused && !document.hidden && media.matches;
    const cancelFrame = () => {
        if (frame) window.cancelAnimationFrame(frame);
        frame = 0;
        pending.clear();
    };
    const measure = grid => {
        const width = grid.root.clientWidth;
        const gap = Number.parseFloat(getComputedStyle(grid.root).columnGap) || 0;
        if (width <= gap) return;
        const columnWidth = (width - gap) / 2;
        grid.root.classList.add('is-masonry-ready');
        grid.items.forEach(({ element }) => {
            write(element, '--masonry-width', `${element.classList.contains('full') ? width : columnWidth}px`);
        });
        // Read heights together after assigning the final widths. No scroll reads.
        const heights = grid.items.map(({ element }) => element.offsetHeight);
        const columns = [0, 0];
        grid.items.forEach(({ element }, index) => {
            if (!heights[index]) return;
            const full = element.classList.contains('full');
            const column = columns[0] <= columns[1] ? 0 : 1;
            const y = full ? Math.max(...columns) : columns[column];
            write(element, '--masonry-x', `${full ? 0 : column * (columnWidth + gap)}px`);
            write(element, '--masonry-y', `${y}px`);
            if (full) columns.fill(y + heights[index] + gap);
            else columns[column] = y + heights[index] + gap;
        });
        write(grid.root, '--masonry-height', `${Math.max(0, Math.max(...columns) - gap)}px`);
    };
    const schedule = grid => {
        if (!canMeasure() || !grid.visible) return;
        pending.add(grid);
        if (frame) return;
        frame = window.requestAnimationFrame(() => {
            frame = 0;
            const batch = [...pending];
            pending.clear();
            if (canMeasure()) batch.filter(grid => grid.visible).forEach(measure);
        });
    };
    const syncObservation = grid => {
        grid.observer.disconnect();
        if (!canMeasure() || !grid.visible) {
            pending.delete(grid);
            if (!pending.size) cancelFrame();
            return;
        }
        grid.observer.observe(grid.root);
        grid.items.forEach(({ element }) => grid.observer.observe(element));
        schedule(grid);
    };
    const intersectionObserver = 'IntersectionObserver' in window
        ? new IntersectionObserver(entries => {
            entries.forEach(entry => {
                const grid = grids.find(grid => grid.root === entry.target);
                if (!grid) return;
                grid.visible = entry.isIntersecting;
                syncObservation(grid);
            });
        }, { rootMargin: '300px' }) : null;

    roots.forEach(root => {
        const grid = {
            root,
            visible: !intersectionObserver,
            initialClass: root.classList.contains('is-masonry-ready'),
            initialProperties: snapshot(root, ['--masonry-height']),
            items: [...root.children].map(element => ({ element, initialProperties: snapshot(element, ITEM_PROPERTIES) })),
        };
        const sizes = new WeakMap();
        grid.observer = new ResizeObserver(entries => {
            const changed = entries.map(({ target, contentRect }) => {
                // Root height is our output, not a reason to run another layout.
                const size = target === root ? `${contentRect.width}` : `${contentRect.width},${contentRect.height}`;
                if (sizes.get(target) === size) return false;
                sizes.set(target, size);
                return true;
            }).some(Boolean);
            if (changed) schedule(grid);
        });
        grids.push(grid);
    });
    const reset = grid => {
        grid.observer.disconnect();
        grid.root.classList.toggle('is-masonry-ready', grid.initialClass);
        restore(grid.root, grid.initialProperties);
        grid.items.forEach(({ element, initialProperties }) => restore(element, initialProperties));
    };
    const onMediaChange = () => {
        cancelFrame();
        intersectionObserver?.disconnect();
        if (!media.matches) {
            grids.forEach(reset);
            return;
        }
        grids.forEach(grid => {
            // One initial pass establishes the timeline height even before it enters view.
            if (canMeasure()) measure(grid);
            intersectionObserver?.observe(grid.root);
            syncObservation(grid);
        });
    };
    const onVisibilityChange = () => {
        if (document.hidden) cancelFrame();
        grids.forEach(syncObservation);
    };
    media.addEventListener('change', onMediaChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    onMediaChange();

    return {
        pause() {
            paused = true;
            cancelFrame();
            grids.forEach(syncObservation);
        },
        resume() {
            if (destroyed) return;
            paused = false;
            grids.forEach(syncObservation);
        },
        destroy() {
            if (destroyed) return;
            destroyed = true;
            cancelFrame();
            intersectionObserver?.disconnect();
            media.removeEventListener('change', onMediaChange);
            document.removeEventListener('visibilitychange', onVisibilityChange);
            grids.forEach(reset);
        },
    };
}
