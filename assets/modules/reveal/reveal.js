import { splitText } from '@modules/splitText/splitText';

const REVEAL_SELECTOR = '[data-reveal]';
const DEFAULT_STAGGER = 60;
const LINE_STAGGER = 90;
const CHAR_STAGGER = 20;
const MAX_CHAR_STAGGER = 600;
const DRAW_STAGGER = 100;
const REVEAL_THRESHOLD = 0.15;
const REVEAL_MODES = new Set(['smooth', 'default', 'strong']);

const rememberProperty = (element, property) => ({
    element,
    property,
    value: element.style.getPropertyValue(property),
    priority: element.style.getPropertyPriority(property),
});

const restoreProperty = ({ element, property, value, priority }) => {
    if (value) {
        element.style.setProperty(property, value, priority);
    } else {
        element.style.removeProperty(property);
    }
};

export function initReveal(root, { auto = false, mode = null } = {}) {
    if (!(root instanceof Element)) return null;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const generated = [];
    const initialMode = root.getAttribute('data-reveal-mode');
    const requestedMode = mode ?? initialMode ?? 'default';
    root.dataset.revealMode = REVEAL_MODES.has(requestedMode) ? requestedMode : 'default';

    if (auto) {
        [...root.children].forEach((element) => {
            if (
                !(element instanceof HTMLElement)
                || element.matches('script, style, link, [data-reveal-ignore]')
                || element.hasAttribute('data-reveal')
            ) return;

            element.dataset.reveal = 'fade';
            generated.push(element);
        });
    }

    const elements = [...root.querySelectorAll(REVEAL_SELECTOR)];
    if (root.matches(REVEAL_SELECTOR)) elements.unshift(root);
    if (elements.length === 0) {
        root.classList.remove('reveal-pending');
        return {
            replay() {},
            destroy() {
                if (initialMode === null) {
                    root.removeAttribute('data-reveal-mode');
                } else {
                    root.setAttribute('data-reveal-mode', initialMode);
                }
                generated.forEach((element) => element.removeAttribute('data-reveal'));
            },
        };
    }

    const groupRoots = [...root.querySelectorAll('[data-reveal-group]')];
    if (root.matches('[data-reveal-group]')) groupRoots.unshift(root);
    const groups = groupRoots.map((group) => ({
        group,
        elements: [...group.querySelectorAll(`:scope > ${REVEAL_SELECTOR}`)],
    })).filter(({ elements: groupElements }) => groupElements.length > 0);
    const groupedElements = new Set(groups.flatMap(({ elements: groupElements }) => groupElements));
    const groupElementsByTarget = new Map(groups.map(({ group, elements: groupElements }) => [
        group,
        groupElements,
    ]));

    groups.forEach(({ group, elements: groupElements }) => {
        const staggerValue = group.dataset.revealStagger;
        const parsedStagger = staggerValue === undefined || staggerValue.trim() === ''
            ? Number.NaN
            : Number(staggerValue);
        const stagger = Number.isFinite(parsedStagger)
            ? Math.max(0, parsedStagger)
            : DEFAULT_STAGGER;
        groupElements.forEach((element, index) => {
            if (!element.style.getPropertyValue('--reveal-delay')) {
                element.style.setProperty('--reveal-delay', `${index * stagger}ms`);
                element.dataset.revealGeneratedDelay = '';
            }
        });
    });

    const generatedProperties = [];
    const titleSplits = [];
    const titleResizeObserver = 'ResizeObserver' in window
        ? new ResizeObserver((entries) => {
            entries.forEach(({ target }) => {
                const split = titleSplits.find(({ element }) => element === target);
                split?.updateDelays();
            });
        })
        : null;

    elements.filter((element) => element.dataset.reveal === 'title-line').forEach((element) => {
        const explicitLines = [...element.querySelectorAll('[data-reveal-line]')];
        if (explicitLines.length > 0) {
            explicitLines.forEach((line, index) => {
                if (line.style.getPropertyValue('--reveal-line-delay')) return;
                generatedProperties.push(rememberProperty(line, '--reveal-line-delay'));
                line.style.setProperty('--reveal-line-delay', `${index * LINE_STAGGER}ms`);
            });
            return;
        }

        const split = splitText(element, {
            wordClass: 'reveal-title-word',
            charClass: 'reveal-title-char',
        });
        const updateDelays = () => {
            const lineHeight = Number.parseFloat(getComputedStyle(element).lineHeight)
                || Number.parseFloat(getComputedStyle(element).fontSize) * 1.2;
            const lineThreshold = lineHeight / 2;
            let lineIndex = -1;
            let lineTop = null;

            split.words.forEach((word) => {
                const top = word.getBoundingClientRect().top;
                if (lineTop === null || Math.abs(top - lineTop) > lineThreshold) {
                    lineIndex += 1;
                    lineTop = top;
                }
                word.style.setProperty('--reveal-line-delay', `${lineIndex * LINE_STAGGER}ms`);
            });
        };

        updateDelays();
        titleSplits.push({ element, restore: split.restore, updateDelays });
        titleResizeObserver?.observe(element);
    });

    const characterSplits = [];
    elements.filter((element) => element.dataset.reveal === 'chars-up').forEach((element) => {
        const split = splitText(element, {
            wordClass: 'reveal-char-word',
            charClass: 'reveal-char',
        });
        const stagger = split.chars.length > 1
            ? Math.min(CHAR_STAGGER, MAX_CHAR_STAGGER / (split.chars.length - 1))
            : 0;
        split.chars.forEach((char, index) => {
            char.style.setProperty('--reveal-char-delay', `${Math.round(index * stagger)}ms`);
        });
        characterSplits.push(split);
    });

    elements.filter((element) => element.dataset.reveal === 'draw').forEach((element) => {
        element.querySelectorAll('[data-reveal-draw]').forEach((shape, index) => {
            if (typeof shape.getTotalLength !== 'function') return;
            generatedProperties.push(
                rememberProperty(shape, '--reveal-draw-length'),
                rememberProperty(shape, '--reveal-draw-delay'),
            );
            shape.style.setProperty('--reveal-draw-length', `${shape.getTotalLength()}`);
            shape.style.setProperty('--reveal-draw-delay', `${index * DRAW_STAGGER}ms`);
        });
    });

    let destroyed = false;
    let observer = null;
    let revealFrame = 0;
    let startTimer = 0;
    const reveal = (element) => {
        element.classList.add('is-revealed');
        observer?.unobserve(element);
    };
    const revealGroup = (group) => {
        groupElementsByTarget.get(group)?.forEach(reveal);
        observer?.unobserve(group);
    };

    const observe = () => {
        if (destroyed) return;
        observer?.disconnect();
        observer = null;

        if (reducedMotion.matches || !('IntersectionObserver' in window)) {
            elements.forEach(reveal);
            return;
        }

        observer = new IntersectionObserver((entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting || entry.intersectionRatio < REVEAL_THRESHOLD) return;
                if (groupElementsByTarget.has(entry.target)) {
                    revealGroup(entry.target);
                } else {
                    reveal(entry.target);
                }
            });
        }, {
            root: null,
            rootMargin: '0px 0px -10% 0px',
            threshold: REVEAL_THRESHOLD,
        });

        elements
            .filter((element) => !groupedElements.has(element))
            .forEach((element) => observer.observe(element));
        groups.forEach(({ group }) => {
            observer.observe(group);
        });
    };

    const scheduleObserve = () => {
        cancelAnimationFrame(revealFrame);
        revealFrame = requestAnimationFrame(() => {
            revealFrame = requestAnimationFrame(() => {
                revealFrame = 0;
                observe();
            });
        });
    };

    const replay = () => {
        if (destroyed) return;
        observer?.disconnect();
        root.classList.add('is-reveal-preparing');
        elements.forEach((element) => element.classList.remove('is-revealed'));
        void root.getBoundingClientRect();
        root.classList.remove('is-reveal-preparing');
        scheduleObserve();
    };

    const onMotionChange = () => {
        if (reducedMotion.matches) {
            observer?.disconnect();
            elements.forEach(reveal);
        }
    };

    root.classList.add('is-reveal-ready', 'is-reveal-preparing');
    root.classList.remove('reveal-pending');
    void root.getBoundingClientRect();
    root.classList.remove('is-reveal-preparing');
    const onPageShow = () => {
        if (destroyed) return;
        const navigation = performance.getEntriesByType('navigation')[0];
        if (navigation?.type === 'reload') {
            startTimer = window.setTimeout(() => {
                startTimer = 0;
                scheduleObserve();
            }, 120);
            return;
        }
        scheduleObserve();
    };
    if (document.readyState === 'complete') {
        onPageShow();
    } else {
        window.addEventListener('pageshow', onPageShow, { once: true });
    }
    reducedMotion.addEventListener('change', onMotionChange);

    return {
        replay,
        destroy() {
            if (destroyed) return;
            destroyed = true;
            observer?.disconnect();
            titleResizeObserver?.disconnect();
            cancelAnimationFrame(revealFrame);
            window.clearTimeout(startTimer);
            window.removeEventListener('pageshow', onPageShow);
            reducedMotion.removeEventListener('change', onMotionChange);
            root.classList.remove('is-reveal-ready', 'is-reveal-preparing');
            if (initialMode === null) {
                root.removeAttribute('data-reveal-mode');
            } else {
                root.setAttribute('data-reveal-mode', initialMode);
            }
            elements.forEach((element) => {
                element.classList.remove('is-revealed');
                if (element.hasAttribute('data-reveal-generated-delay')) {
                    element.style.removeProperty('--reveal-delay');
                    element.removeAttribute('data-reveal-generated-delay');
                }
            });
            generatedProperties.forEach(restoreProperty);
            titleSplits.forEach(({ restore }) => restore());
            characterSplits.forEach(({ restore }) => restore());
            generated.forEach((element) => element.removeAttribute('data-reveal'));
        },
    };
}
