<?php

/**
 * Registre les CSS on-demand (split, once et heroes critical).
 *
 * Chemin module = chemin co-localisé sous assets/, ex.:
 *   strates/strate-quizz/strate-quizz → assets/css/strates/strate-quizz/strate-quizz.css
 *   pages/search/search → assets/css/once/pages/search/search.css si l'import est marqué once
 *   heros/hero-homepage/hero-homepage → concaténé dans <style id="critical-css"> si hero()
 */
final class ThemeAssets
{
    private const IMAGE_PRELOAD_SLOT = '<!--theme-preload-images-->';

    /** Reserved location before font preloads; resolved after page rendering. */
    public static function renderImagePreloadSlot(): void
    {
        echo self::IMAGE_PRELOAD_SLOT;
    }

    /** @var array<string, true> */
    private static array $splitModules = [];

    /** @var array<string, true> */
    private static array $renderedSplits = [];

    /** @var array<string, true> */
    private static array $onceModules = [];

    /** @var array<string, true> */
    private static array $renderedOnceModules = [];

    /** @var array<string, true> */
    private static array $heroCriticalQueue = [];

    /** @var array<string, array{href: string, media: string, type: string, imagesrcset: string, imagesizes: string}> */
    private static array $preloadImages = [];

    public static function queueSplit(string $modulePath): void
    {
        $modulePath = self::normalizeModulePath($modulePath);

        if ($modulePath === null) {
            return;
        }

        self::$splitModules[$modulePath] = true;
    }

    public static function queueModule(string $modulePath): void
    {
        $modulePath = self::normalizeModulePath($modulePath);

        if ($modulePath === null) {
            return;
        }

        if (self::getOnceCssPath($modulePath) !== null) {
            self::$onceModules[$modulePath] = true;
            return;
        }

        self::$splitModules[$modulePath] = true;
    }

    public static function queueHeroCritical(string $name): void
    {
        $name = trim($name);

        if ($name === '' || !preg_match('#^[A-Za-z0-9_-]+$#', $name)) {
            return;
        }

        self::$heroCriticalQueue["heros/hero-{$name}/hero-{$name}"] = true;
    }

    /**
     * @return list<string>
     */
    public static function getSplitModules(): array
    {
        return array_keys(self::$splitModules);
    }

    /**
     * @return list<string>
     */
    public static function getOnceModules(): array
    {
        return array_keys(self::$onceModules);
    }

    public static function getModuleCssPath(string $modulePath): ?string
    {
        $modulePath = self::normalizeModulePath($modulePath);

        if ($modulePath === null) {
            return null;
        }

        $file = THEME_DIR . 'assets/css/' . $modulePath . '.css';

        if (!is_readable($file) || filesize($file) === 0) {
            return null;
        }

        return $file;
    }

    public static function getOnceCssPath(string $modulePath): ?string
    {
        $modulePath = self::normalizeModulePath($modulePath);

        if ($modulePath === null) {
            return null;
        }

        $file = THEME_DIR . 'assets/css/once/' . $modulePath . '.css';

        if (!is_readable($file) || filesize($file) === 0) {
            return null;
        }

        return $file;
    }

    public static function renderOnceStyles(): void
    {
        foreach (array_keys(self::$onceModules) as $modulePath) {
            if (isset(self::$renderedOnceModules[$modulePath])) {
                continue;
            }

            $file = self::getOnceCssPath($modulePath);

            if ($file === null) {
                continue;
            }

            $css = file_get_contents($file);

            if ($css === false || trim($css) === '') {
                continue;
            }

            $handle = 'once-' . str_replace('/', '-', $modulePath);
            $css = str_ireplace('</style', '<\/style', $css);

            if (class_exists('Theme_CSP')) Theme_CSP::registerInline('style', $css);
            printf('<style id="%s">%s</style>' . "\n", esc_attr($handle), $css);
            self::$renderedOnceModules[$modulePath] = true;
        }
    }

    public static function renderSplitLinks(): void
    {
        echo self::buildSplitLinksHtml();
    }

    private static function buildSplitLinksHtml(): string
    {
        $html = '';

        foreach (self::getSplitModules() as $modulePath) {
            if (isset(self::$renderedSplits[$modulePath])) {
                continue;
            }

            $file = self::getModuleCssPath($modulePath);

            if ($file === null) {
                continue;
            }

            $handle = 'split-' . str_replace('/', '-', $modulePath);
            $url = THEME_ASSETS . 'css/' . $modulePath . '.css';

            $html .= sprintf(
                '<link rel="stylesheet" id="%s" href="%s?ver=%s" media="all">' . "\n",
                esc_attr($handle),
                esc_url($url),
                esc_attr((string) filemtime($file))
            );

            self::$renderedSplits[$modulePath] = true;
        }

        return $html;
    }

    /**
     * @param array{href?: mixed, media?: mixed, type?: mixed, imagesrcset?: mixed, imagesizes?: mixed} $args
     */
    public static function queuePreloadImage(array $args): void
    {
        $href = isset($args['href']) ? esc_url_raw((string) $args['href']) : '';

        if ($href === '') {
            return;
        }

        $media = isset($args['media']) ? trim((string) $args['media']) : '';
        $type = isset($args['type']) ? trim((string) $args['type']) : '';
        $imagesrcset = isset($args['imagesrcset']) ? trim((string) $args['imagesrcset']) : '';
        $imagesizes = isset($args['imagesizes']) ? trim((string) $args['imagesizes']) : '';
        $key = $href . '|' . $media . '|' . $imagesrcset . '|' . $imagesizes;

        self::$preloadImages[$key] = [
            'href' => $href,
            'media' => $media,
            'type' => $type,
            'imagesrcset' => $imagesrcset,
            'imagesizes' => $imagesizes,
        ];
    }

    /** @var array<string, true> */
    private static array $renderedHeroCriticalModules = [];

    /** Development source maps need one inline stylesheet per compiled file. */
    public static function usesInlineSourceMaps(): bool
    {
        return defined('ENV_LOCAL') && ENV_LOCAL === true
            && is_readable(THEME_DIR . 'assets/css/critical.css.map');
    }

    public static function prepareInlineCss(string $file, string $css): string
    {
        if (!self::usesInlineSourceMaps() || !is_readable($file . '.map')) return $css;
        $prefix = THEME_DIR . 'assets/';
        if (!str_starts_with($file, $prefix)) return $css;
        $url = rtrim(THEME_ASSETS, '/') . '/' . substr($file, strlen($prefix));
        $mapUrl = $url . '.map?ver=' . filemtime($file . '.map');
        $css = preg_replace('#/\*[\#@]\s*source(?:Mapping)?URL=.*?\*/#s', '', $css) ?? $css;
        return rtrim($css) . "\n/*# sourceURL=" . $url . " */\n/*# sourceMappingURL=" . $mapUrl . " */";
    }

    public static function getHeroCriticalStyleTagsForHead(): string
    {
        $html = '';
        foreach (self::buildHeroCriticalChunks() as $module => $chunk) {
            $css = self::prepareInlineCss($chunk['file'], $chunk['css']);
            if (class_exists('Theme_CSP')) Theme_CSP::registerInline('style', $css);
            $html .= '<style id="critical-' . esc_attr(str_replace('/', '-', $module)) . '">' . $css . "</style>\n";
        }
        return $html;
    }

    public static function getHeroCriticalCssForHead(): string
    {
        return self::buildHeroCriticalCss();
    }

    /**
     * Output buffer : CSS critique et preloads d’images.
     */
    public static function processBufferedHtml(string $html): string
    {
        $html = self::injectHeroCriticalCss($html);
        return self::injectPreloadImages($html);
    }

    private static function injectHeroCriticalCss(string $html): string
    {
        if (self::usesInlineSourceMaps()) {
            $tags = self::getHeroCriticalStyleTagsForHead();
            if ($tags === '') return $html;
            if (preg_match('#<style id="critical-css">.*?</style>#s', $html)) {
                return preg_replace_callback('#<style id="critical-css">.*?</style>#s',
                    static fn(array $match): string => $match[0] . "\n" . $tags, $html, 1) ?? $html;
            }
            return str_replace('</head>', $tags . '</head>', $html);
        }
        $heroCss = self::buildHeroCriticalCss();

        if ($heroCss === '') {
            return $html;
        }

        if (preg_match('#<style id="critical-css">.*?</style>#s', $html)) {
            return preg_replace_callback(
                '#(<style id="critical-css">)(.*?)(</style>)#s',
                static function (array $match) use ($heroCss): string {
                    $css = $match[2] . $heroCss;
                    if (class_exists('Theme_CSP') && Theme_CSP::isTrustedInline('style', $match[2])) Theme_CSP::registerInline('style', $css);
                    return $match[1] . $css . $match[3];
                },
                $html,
                1
            );
        }

        if (class_exists('Theme_CSP')) Theme_CSP::registerInline('style', $heroCss);
        return str_replace(
            '</head>',
            '<style id="critical-css">' . $heroCss . '</style>' . "\n</head>",
            $html
        );
    }

    private static function injectPreloadImages(string $html): string
    {
        $links = self::buildPreloadImageLinksHtml();
        if (str_contains($html, self::IMAGE_PRELOAD_SLOT)) {
            return str_replace(self::IMAGE_PRELOAD_SLOT, $links, $html);
        }
        if ($links === '') return $html;

        // Custom headers may omit the slot: retain charset first, then preloads.
        return preg_replace_callback('#(<head\b[^>]*>)(.*?)(</head>)#is', static function (array $head) use ($links): string {
            $content = $head[2];
            if (preg_match('#<meta\b[^>]*\bcharset\s*=[^>]*>#i', $content, $charset, PREG_OFFSET_CAPTURE)) {
                $offset = $charset[0][1] + strlen($charset[0][0]);
                $content = substr($content, 0, $offset) . "\n" . $links . substr($content, $offset);
            } else {
                $content = "\n" . $links . $content;
            }
            return $head[1] . $content . $head[3];
        }, $html, 1) ?? $html;
    }

    private static function buildPreloadImageLinksHtml(): string
    {
        $html = '';

        foreach (self::$preloadImages as $item) {
            $attrs = sprintf(
                ' rel="preload" as="image" href="%s" fetchpriority="high"',
                esc_url($item['href'])
            );

            if ($item['type'] !== '') {
                $attrs .= sprintf(' type="%s"', esc_attr($item['type']));
            }

            if ($item['media'] !== '') {
                $attrs .= sprintf(' media="%s"', esc_attr($item['media']));
            }

            if ($item['imagesrcset'] !== '') {
                $attrs .= sprintf(' imagesrcset="%s"', esc_attr($item['imagesrcset']));
            }

            if ($item['imagesizes'] !== '') {
                $attrs .= sprintf(' imagesizes="%s"', esc_attr($item['imagesizes']));
            }

            $html .= '<link' . $attrs . '>' . "\n";
        }

        return $html;
    }

    private static function buildHeroCriticalCss(): string
    {
        return implode('', array_column(self::buildHeroCriticalChunks(), 'css'));
    }

    /** @return array<string, array{file: string, css: string}> */
    private static function buildHeroCriticalChunks(): array
    {
        $chunks = [];

        foreach (array_keys(self::$heroCriticalQueue) as $modulePath) {
            if (isset(self::$renderedHeroCriticalModules[$modulePath])) {
                continue;
            }

            $file = self::getModuleCssPath($modulePath);

            if ($file === null) {
                continue;
            }

            $css = file_get_contents($file);

            if ($css === false || trim($css) === '') {
                continue;
            }

            $chunks[$modulePath] = ['file' => $file, 'css' => $css];
            self::$renderedHeroCriticalModules[$modulePath] = true;
        }

        return $chunks;
    }

    /**
     * Pré-enregistre explicitement les strates ACF fournies.
     *
     * @param list<array<string, mixed>> $rows
     */
    public static function prescanAcfStrates(array $rows): void
    {
        foreach ($rows as $row) {
            if (!is_array($row)) {
                continue;
            }

            $layout = isset($row['acf_fc_layout']) ? trim((string) $row['acf_fc_layout']) : '';

            if ($layout === '') {
                continue;
            }

            self::queueModule("strates/strate-{$layout}/strate-{$layout}");
        }
    }

    private static function normalizeModulePath(string $modulePath): ?string
    {
        $modulePath = trim(str_replace('\\', '/', $modulePath), '/');

        if ($modulePath === '' || str_contains($modulePath, '..')) {
            return null;
        }

        if (!preg_match('#^[A-Za-z0-9_/-]+$#', $modulePath)) {
            return null;
        }

        return $modulePath;
    }
}

function theme_queue_module_assets(string $modulePath): void
{
    ThemeAssets::queueModule($modulePath);
    ThemeAssets::renderOnceStyles();
    ThemeAssets::renderSplitLinks();
}

/**
 * Enregistre automatiquement le CSS split associé au template WordPress.
 *
 * Exemple : search.php → assets/css/once/pages/search/search.css.
 */
function theme_queue_template_assets(string $template): void
{
    $name = pathinfo($template, PATHINFO_FILENAME);

    if ($name === '' || !preg_match('#^[A-Za-z0-9_-]+$#', $name)) {
        return;
    }

    ThemeAssets::queueModule("pages/{$name}/{$name}");
}

function theme_queue_hero_critical(string $name): void
{
    ThemeAssets::queueHeroCritical($name);
}

/**
 * @param array<string, mixed> $fields
 */
function theme_prescan_page_assets(array $fields = []): void
{
    theme_prescan_hero_assets($fields);
}

/**
 * @param array{href?: mixed, media?: mixed, type?: mixed, imagesrcset?: mixed, imagesizes?: mixed} $args
 */
function starter_enqueue_preload_image(array $args): void
{
    ThemeAssets::queuePreloadImage($args);
}
