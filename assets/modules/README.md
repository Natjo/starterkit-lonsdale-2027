# Modules du starter

Chaque module possède son dossier, son point d’entrée JavaScript, son README et
son manifeste `{nom}/{nom}.json`.

## Version du module

Le champ `version` du manifeste est une chaîne, par exemple `"1.0.0"`. Il indique
la version du module affichée par Forge et ses Design systems. Les modules du
catalogue commencent à `1.0.0` lors de l’introduction de ce suivi. Mettre cette
valeur à jour lors des prochaines évolutions du module.

Cette version est indépendante de `schemaVersion`, qui décrit le format du
manifeste, et de la version éventuelle d’un vendor utilisé par le module.
Un module sans `version` reste compatible et est affiché comme non versionné.

## Modules optionnels

- [`gestureObserver`](gestureObserver/README.md) : intentions verticales
  molette/trackpad, tactile et clavier pour une section à navigation contrôlée.

- [`reveal`](reveal/README.md) : apparitions explicites, par lignes/caractères,
  avec `initReveal(root)` et une dépendance à `splitText`.
- [`masonry`](masonry/README.md) : placement en deux colonnes, avec
  `initMasonry(root)` et son SCSS co-localisé.

Ces modules sont disponibles au catalogue mais ne sont pas appelés ou importés
globalement dans le starter. Leur consommateur assure l’initialisation et la
compilation du SCSS, puis retourne/détruit le lifecycle approprié.
