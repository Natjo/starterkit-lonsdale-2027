<?php

/** Applique les marges du manifeste uniquement à l’exemple du Design System. */
function theme_design_system_strate_payload(string $slug, array $payload): array
{
    $margin = theme_design_system_catalogue()['strates'][$slug]['designSystem']['options']['margin'] ?? [];
    if (!is_array($margin)) $margin = [];
    $valid = ['top' => 'md', 'bottom' => 'md'];
    foreach (['top' => ['', 'sm', 'md', 'lg'], 'bottom' => ['0', 'sm', 'md', 'lg']] as $side => $choices) {
        if (in_array($margin[$side] ?? null, $choices, true)) $valid[$side] = $margin[$side];
    }
    $options = is_array($payload['options'] ?? null) ? $payload['options'] : [];
    $options['margin'] = $valid;
    $payload['options'] = $options;
    return $payload;
}

/** Champs spécifiques explicitement exposés par le manifeste, sans inférer leur effet. */
function theme_design_system_strate_controls(string $slug): array
{
    $definition = theme_design_system_catalogue()['strates'][$slug] ?? [];
    $controls = $definition['designSystem']['controls'] ?? [];
    if (!is_array($controls) || $controls === []) return [];
    $directory = get_template_directory() . '/acf-json/';
    $path = $directory . 'group_forge_strate_definition_' . $slug . '.json';
    if (is_file($path)) {
        $document = is_readable($path) ? json_decode(file_get_contents($path), true) : [];
        $fields = $document['fields'] ?? [];
    } else {
        $fields = $definition['fields'] ?? [];
        $path = $directory . 'group_strates.json';
        $document = is_readable($path) ? json_decode(file_get_contents($path), true) : [];
        foreach ($document['fields'] ?? [] as $field) {
            foreach ($field['layouts'] ?? [] as $layout) {
                if (($layout['name'] ?? '') === $slug) { $fields = $layout['sub_fields'] ?? []; break 2; }
            }
        }
    }
    $result = [];
    $classes = [];
    foreach ($controls as $path => $control) {
        $class = is_array($control) ? ($control['class'] ?? null) : null;
        if (!is_string($path) || !preg_match('/^[a-z0-9_-]+(?:\.[a-z0-9_-]+)*$/i', $path)
            || !is_string($class) || !preg_match('/^[a-z_][a-z0-9_-]*$/i', $class) || isset($classes[$class])) continue;
        $items = $fields;
        $field = null;
        foreach (explode('.', $path) as $part) {
            $field = null;
            foreach (is_array($items) ? $items : [] as $candidate) {
                if (is_array($candidate) && ($candidate['name'] ?? '') === $part) { $field = $candidate; break; }
            }
            $items = $field['sub_fields'] ?? $field['children'] ?? [];
        }
        if (($field['type'] ?? '') !== 'true_false') continue;
        $classes[$class] = true;
        $result[] = ['path' => $path, 'class' => $class, 'type' => 'true_false',
            'label' => $field['label'] ?? $path, 'default' => $field['default_value'] ?? $field['default'] ?? false];
    }
    return $result;
}

/** Contrôles locaux du Design system, alimentés par le groupe ACF des options. */
function theme_design_system_strate_options(string $module, array $payload): void
{
    static $cache = [];
    if (!preg_match('/^strate-([a-z0-9_-]+)$/i', $module, $matches)) return;
    if (!array_key_exists($module, $cache)) {
        $directory = get_template_directory() . '/acf-json/';
        $definition = $directory . 'group_forge_strate_definition_' . $matches[1] . '.json';
        // Generated sites inline the enabled options in each clone definition.
        // An existing definition without options must not fall back to all options.
        $path = is_file($definition) ? $definition : $directory . 'group_strates_options.json';
        $group = is_readable($path) ? json_decode(file_get_contents($path), true) : [];
        $items = [];
        foreach (is_array($group['fields'] ?? null) ? $group['fields'] : [] as $field) {
            if (is_array($field) && ($field['name'] ?? '') === 'options' && ($field['type'] ?? '') === 'group') {
                $items = is_array($field['sub_fields'] ?? null) ? $field['sub_fields'] : [];
                break;
            }
        }
        $fields = [];
        $flatten = static function (array $items, string $path = '') use (&$flatten, &$fields): void {
            foreach ($items as $field) {
                if (!is_array($field) || !is_string($field['name'] ?? null)) continue;
                $name = $field['name'];
                $key = $path !== '' ? $path . '.' . $name : $name;
                $title = trim((string) ($field['label'] ?? ''));
                if (($field['type'] ?? '') === 'group') {
                    $flatten(is_array($field['sub_fields'] ?? null) ? $field['sub_fields'] : [], $key);
                } elseif (in_array($field['type'] ?? '', ['select', 'true_false'], true)) {
                    $fields[] = [
                        'path' => $key,
                        'label' => (str_starts_with($key, 'background.padding.') ? 'Padding — ' : '') . ($title !== '' ? $title : 'Activer le fond'),
                        'type' => $field['type'],
                        'choices' => $field['choices'] ?? [],
                        'default' => $field['default_value'] ?? '',
                    ];
                }
            }
        };
        $flatten($items);
        $cache[$module] = $fields;
    }
    $fields = array_merge(theme_design_system_strate_controls($matches[1]), $cache[$module]);
    if ($fields === []) return;

    $options = is_array($payload['options'] ?? null) ? $payload['options'] : [];
    ?>
    <form class="design-system-strate-options" id="options-<?= esc_attr($module) ?>" data-design-system-strate-options aria-label="Options de strate" novalidate>
        <?php foreach (['strate' => 'Options de la strate', 'container' => 'Conteneur', 'margin' => 'Marges', 'background' => 'Background'] as $group => $label) :
            if (!array_filter($fields, static fn(array $field): bool => (isset($field['class']) ? 'strate' : explode('.', $field['path'])[0]) === $group)) continue;
        ?>
        <section class="design-system-strate-options-group" aria-labelledby="options-<?= esc_attr($module . '-' . $group) ?>">
            <h3 id="options-<?= esc_attr($module . '-' . $group) ?>"><?= esc_html($label) ?></h3>
            <div class="design-system-strate-options-grid">
            <?php foreach ($fields as $field) :
                if ((isset($field['class']) ? 'strate' : explode('.', $field['path'])[0]) !== $group) continue;
                $value = isset($field['class']) ? $payload : $options;
                foreach (explode('.', $field['path']) as $part) {
                    $value = is_array($value) && array_key_exists($part, $value) ? $value[$part] : null;
                }
                $value ??= $field['default'];
                $string_value = is_scalar($value) ? (string) $value : '';
                $background_field = str_starts_with($field['path'], 'background.') && $field['path'] !== 'background.hasbackground';
            ?>
                <label class="design-system-strate-control">
                    <span<?= $field['path'] === 'container' ? ' class="sr-only"' : '' ?>><?= esc_html($field['label']) ?></span>
                    <?php if ($field['type'] === 'select') : ?>
                        <select data-strate-option="<?= esc_attr($field['path']) ?>"<?= $background_field ? ' data-strate-background' : '' ?>>
                            <?php foreach ($field['choices'] as $choice => $choice_label) : ?>
                                <option value="<?= esc_attr((string) $choice) ?>"<?= $string_value === (string) $choice ? ' selected' : '' ?>><?= esc_html((string) $choice_label) ?></option>
                            <?php endforeach; ?>
                        </select>
                    <?php elseif ($field['type'] === 'true_false') : ?>
                        <input type="checkbox" <?php if (isset($field['class'])) : ?>data-strate-field="<?= esc_attr($field['path']) ?>" data-strate-class="<?= esc_attr($field['class']) ?>"<?php else : ?>data-strate-option="<?= esc_attr($field['path']) ?>"<?php endif; ?><?= !empty($value) ? ' checked' : '' ?>>
                    <?php endif; ?>
                </label>
            <?php endforeach; ?>
            </div>
        </section>
        <?php endforeach; ?>
        <div class="design-system-strate-options-actions">
            <button type="reset">Réinitialiser</button>
            <p data-strate-options-message role="status"></p>
        </div>
    </form>
    <?php
}
