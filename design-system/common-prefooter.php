<?php
/** Preview-only defaults; existing option content is kept and no data is saved. */
$demo_prefooter = static function ($value) {
    $value = is_array($value) ? $value : [];
    $has_intro = theme_string($value['title'] ?? '') !== '' || theme_string($value['text'] ?? '') !== ''
        || (is_array($value['socials'] ?? null) && $value['socials'] !== []);
    if (!$has_intro) {
        $value['title'] = 'Restons en contact';
        $value['text'] = '<p>Un projet, une question ? Échangeons sur vos idées.</p>';
    }
    $has_newsletter = theme_string($value['newsletter_title'] ?? '') !== '' || theme_string($value['newsletter_text'] ?? '') !== ''
        || theme_http_url($value['newsletter_action'] ?? '') !== '';
    if (!$has_newsletter) {
        $value['newsletter_title'] = 'Recevez nos actualités';
        $value['newsletter_text'] = '<p>Inscrivez-vous pour découvrir nos nouveautés.</p>';
    }
    if (theme_string($value['newsletter_button'] ?? '') === '') $value['newsletter_button'] = 'S’inscrire';
    return $value;
};
?>
<div id="common-<?= esc_attr($prefooter !== '' ? $prefooter : 'prefooter') ?>" data-common-prefooter-slot<?= $prefooter === '' ? ' hidden' : '' ?>>
<?php
if ($prefooter !== '') {
    add_filter('acf/format_value/name=prefooter', $demo_prefooter);
    try { common($prefooter); }
    finally { remove_filter('acf/format_value/name=prefooter', $demo_prefooter); }
}
?>
</div>
