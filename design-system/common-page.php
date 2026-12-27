<?php
/** Header, configuration around the editorial sample, then footer. */
require __DIR__ . '/common-header.php';
?>
<?php if ($selected_common !== '' && !preg_match('/^(header|footer)(-|$)/', $selected_common)) : ?>
    <section id="common-<?= esc_attr($selected_common) ?>" aria-label="<?= esc_attr($items[$selected_common]['name'] ?? $selected_common) ?>">
        <?php common($selected_common); ?>
    </section>
<?php endif; ?>
<?php require __DIR__ . '/common-controls.php'; ?>
<?php require __DIR__ . '/common-footer.php'; ?>
