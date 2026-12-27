<?php
/** DS controls must survive the removal of the shared ACF options group. */
error_reporting(E_ALL);
set_error_handler(static function (int $level, string $message): never { throw new RuntimeException($message); });
$root = sys_get_temp_dir() . '/ds-strate-options-' . bin2hex(random_bytes(6));
mkdir($root . '/acf-json', 0777, true);
function get_template_directory(): string { global $root; return $root; }
function esc_attr(mixed $value): string { return htmlspecialchars((string) $value, ENT_QUOTES); }
function esc_html(mixed $value): string { return htmlspecialchars((string) $value, ENT_QUOTES); }
function theme_design_system_catalogue(): array { global $catalogue; return $catalogue ?? []; }
function check(bool $condition, string $message): void { if (!$condition) throw new RuntimeException($message); }
function render_options(string $module, array $payload = []): string {
    ob_start(); theme_design_system_strate_options($module, $payload); return ob_get_clean();
}
function definition(string $slug, array $fields): void {
    global $root;
    file_put_contents($root . '/acf-json/group_forge_strate_definition_' . $slug . '.json', json_encode(['fields' => $fields], JSON_THROW_ON_ERROR));
}
require dirname(__DIR__) . '/design-system/strate-options.php';
try {
    $shared = json_decode(file_get_contents(dirname(__DIR__) . '/web/wp-content/themes/starterkit-lonsdale-2027/acf-json/group_strates_options.json'), true, flags: JSON_THROW_ON_ERROR);
    file_put_contents($root . '/acf-json/group_strates_options.json', json_encode($shared));
    $starter = render_options('strate-starter');
    foreach (['container', 'margin.top', 'margin.bottom', 'background.hasbackground', 'background.color'] as $name) {
        check(str_contains($starter, 'data-strate-option="' . $name . '"'), 'Missing starter control: ' . $name);
    }
    definition('disabled', []);
    check(render_options('strate-disabled') === '', 'Disabled options must not use the shared group');
    unlink($root . '/acf-json/group_strates_options.json');
    definition('image', $shared['fields']);
    $payload = theme_design_system_strate_payload('image', []);
    $image = render_options('strate-image', $payload);
    check(str_contains($image, 'data-strate-option="margin.top"'), 'Cloned fields must work without the shared file');
    check(substr_count($image, 'class="design-system-strate-options-group"') === 3, 'Expected container, margins, background');
    $margin = ['name'=>'options','type'=>'group','sub_fields'=>[['name'=>'margin','label'=>'Marges','type'=>'group','sub_fields'=>[['name'=>'top','label'=>'Haut','type'=>'select','choices'=>[''=>'Aucune','md'=>'MD'],'default_value'=>'md']]]]];
    definition('restricted', [['name'=>'title','type'=>'text'], $margin]);
    $restricted = render_options('strate-restricted');
    check(str_contains($restricted, 'data-strate-option="margin.top"'), 'Read options by name, not field position');
    check(!str_contains($restricted, 'data-strate-option="container"'), 'Unavailable container must stay hidden');
    check(!str_contains($restricted, 'data-strate-option="background.color"'), 'Unavailable backgrounds must stay hidden');
    check(substr_count($restricted, 'class="design-system-strate-options-group"') === 1, 'Empty sections must stay hidden');
    check(render_options('strate-none') === '', 'Missing groups must not render controls');
    check(render_options('strate-../outside') === '', 'Invalid module names must be rejected');
    $controls = ['reverse'=>['class'=>'reverse'], 'center'=>['class'=>'center'], 'missing'=>['class'=>'missing'], 'invalid'=>['class'=>'bad class'], 'select'=>['class'=>'selected']];
    $catalogue = ['strates'=>['text-image'=>['designSystem'=>['controls'=>$controls]], 'specific-only'=>['designSystem'=>['controls'=>['reverse'=>['class'=>'reverse']]]]]];
    $reverse = ['name'=>'reverse','type'=>'true_false','label'=>'Inverser l’ordre','default_value'=>0];
    $center = ['name'=>'center','type'=>'true_false','label'=>'Centrer verticalement','default_value'=>1];
    definition('text-image', [$reverse, $center, ['name'=>'select','type'=>'select'], ...$shared['fields']]);
    definition('specific-only', [$reverse]);
    $custom = render_options('strate-text-image', ['reverse'=>true, 'center'=>false]);
    check(str_contains($custom, 'Options de la strate'), 'Missing specific controls section');
    check(str_contains($custom, 'Inverser l’ordre'), 'Use the ACF label');
    check(substr_count($custom, 'data-strate-field=') === 2, 'Only declared boolean controls are exposed');
    check(preg_match('/data-strate-field="reverse"[^>]+checked/', $custom) === 1, 'Payload overrides ACF defaults');
    check(preg_match('/data-strate-field="center"[^>]+checked/', $custom) === 0, 'False payload overrides true default');
    check(strpos($custom, 'Options de la strate') < strpos($custom, 'Conteneur'), 'Specific controls come first');
    check(str_contains(render_options('strate-specific-only'), 'data-strate-field="reverse"'), 'Specific controls work without common options');
    $catalogue['strates']['nested'] = ['designSystem'=>['controls'=>['layout.reverse'=>['class'=>'reverse'], 'other'=>['class'=>'reverse']]]];
    definition('nested', [['name'=>'layout','type'=>'group','sub_fields'=>[$reverse]], ['name'=>'other','type'=>'true_false']]);
    $nested = render_options('strate-nested', ['layout'=>['reverse'=>true]]);
    check(substr_count($nested, 'data-strate-class="reverse"') === 1, 'Do not expose two controls for the same class');
    check(preg_match('/data-strate-field="layout.reverse"[^>]+checked/', $nested) === 1, 'Nested group paths resolve payload values');
    $catalogue['strates']['starter-specific'] = ['designSystem'=>['controls'=>['center'=>['class'=>'center']]]];
    file_put_contents($root . '/acf-json/group_strates.json', json_encode(['fields'=>[['layouts'=>[['name'=>'starter-specific','sub_fields'=>[$center]]]]]], JSON_THROW_ON_ERROR));
    check(preg_match('/data-strate-field="center"[^>]+checked/', render_options('strate-starter-specific')) === 1, 'Starter layouts supply labels and initial values');
    if (getenv('DS_OPTIONS_HTML')) echo $custom;
    else echo "DS strate options: shared starter fields, cloned site fields, per-strate restrictions and disabled options verified.\n";
} finally {
    foreach (glob($root . '/acf-json/*') as $path) unlink($path);
    rmdir($root . '/acf-json'); rmdir($root);
}
