<?php
/** Header and breadcrumb, controls around the article, prefooter and footer. */
require __DIR__ . '/common-header.php';
?>
<?php require __DIR__ . '/common-breadcrumb.php'; ?>
<?php if ($selected_common !== '' && $selected_common !== 'breadcrumb' && !preg_match('/^(header|footer|prefooter)(-|$)/', $selected_common)) : ?>
    <section id="common-<?= esc_attr($selected_common) ?>" aria-label="<?= esc_attr($items[$selected_common]['name'] ?? $selected_common) ?>">
        <?php common($selected_common); ?>
    </section>
<?php endif; ?>
<?php require __DIR__ . '/common-controls.php'; ?>
<?php require __DIR__ . '/common-prefooter.php'; ?>
<?php require __DIR__ . '/common-footer.php'; ?>
