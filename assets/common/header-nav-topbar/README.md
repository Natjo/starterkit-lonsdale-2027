# Header avec double navigation

```php
common('header-nav-topbar');
```

## Structure et données

Une barre utilitaire précède la ligne principale (logo, liens, recherche optionnelle).
Elle reste visible sur mobile, avec défilement horizontal si nécessaire. Le menu
principal passe dans le panneau. La barre peut recevoir des liens Aide, Espace
client ou Langues ; elle ne fabrique pas de sélecteur de langue ni de traduction.

Menus WordPress : `menu-header` et `menu-header-utility`, premier niveau.
Le common accepte seulement le réglage de présentation `classes`. Il utilise le nom du site, son URL et le
symbole `logo`. Aucun champ ACF ou plugin métier n'est requis.
Les classes techniques et IDs des items de menus sont nettoyés par le walker.

## Mobile et clavier

Le bouton Menu ouvre le panneau et synchronise `aria-expanded`. Le focus rejoint
le premier élément visible ; Tab/Maj+Tab restent dans le panneau. Échap ferme le
menu et rend le focus au bouton. Les liens ferment le panneau. La navigation fermée
est `inert` sur mobile, puis redevient disponible sur desktop. Les animations
respectent `prefers-reduced-motion` ; le scroll interne utilise `data-lenis-prevent`.

## Assets et Forge

Un seul header par page. CSS dédié (`split`) et JS global sont importés dans
`assets/app.scss` et `assets/app.js`, sans double initialisation par `data-module`.
Le manifeste déclare ses menus et composants, avec `variantOf: "header-nav"`.
Forge renomme la variante retenue en `header-nav` et ajoute ses dépendances.
Les fichiers de chaque variante sont indépendants pour être adaptés simplement.
Le header reste fixe. Les hauteurs et espacements se règlent dans son SCSS ;
les modèles à deux lignes ajustent `--header-height` sur `:root:has(#...)`.

## Vérifications

```sh
php web/wp-content/themes/starterkit-lonsdale-2027/tests/header-variants-contract.php
node web/wp-content/themes/starterkit-lonsdale-2027/tests/header-nav-mobile-focus-contract.mjs
```

### Classes à l’appel

```php
common('header-nav-topbar', ['classes' => 'ma-classe']);
```

`classes` accepte aussi un tableau. Les classes de la racine sont conservées,
nettoyées et dédupliquées. Ce réglage ne remplace pas les données WordPress.

### Classes communes du header

La navigation utilise `.menu`, le lien du logo `.logo`. La racine reçoit
`.open` lorsque le panneau est ouvert et `.hidden` lorsque le header est
masqué au scroll. Ces classes restent limitées à la racine du header dans
les styles et les scripts.

Les blocs de base `#nav` et `.btn-nav` sont définis hors de la racine du
header, avec leurs breakpoints. Les états du panneau restent liés à la racine
de la variante. Une seule feuille de header doit être active à la fois ;
le design system désactive les feuilles des autres headers lors du changement
d’aperçu. Le HTML et le périmètre des scripts restent identiques.

### Panneau et repères de navigation

`#nav` est un `<div>` qui contient les liens, les actions et la recherche
lorsqu’ils sont présents. Le menu principal est rendu dans un `<nav class="nav-main">`
avec le libellé « Navigation principale ». Le menu secondaire dispose d’un
`<nav class="nav-secondary">` libellé « Navigation secondaire ». Les autres
menus utilitaires conservent leurs repères et libellés propres. La recherche
reste un formulaire avec le rôle `search`, en dehors des repères de navigation.
Le focus mobile et `inert` sont gérés sur tout le panneau `#nav`.
