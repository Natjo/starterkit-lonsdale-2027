# Header avec CTA

```php
common('header-nav-cta');
```

## Structure et données

Logo à gauche, menu principal centré et bouton d'action à droite sur desktop.
Le bouton fait partie du panneau sur mobile.

- `menu-header` : navigation principale, premier niveau uniquement.
- `menu-header-cta` : le premier lien de premier niveau fournit le CTA.
  Son titre, son URL et sa cible sont transmis à `component('btn')`.
  Les autres entrées et les enfants de ce menu ne sont pas utilisés.
- Sans lien d'action valide, aucun bouton n'est produit.
- Pas de recherche dans cette variante.

Le nom et l'URL du site viennent de WordPress, le logo du symbole `logo`.
Le common accepte seulement le réglage `classes` et ne lit aucun champ ACF.
Les menus sont rendus avec le walker nettoyant les classes et IDs WordPress.

## Interaction

Le bouton ouvre le panneau avec `aria-expanded`, place le focus sur son premier
élément interactif et garde Tab/Maj+Tab dans la navigation. Échap ferme le panneau
et rend le focus au bouton. Les liens ferment aussi le panneau.
La navigation fermée est `inert`. Un panneau vide reçoit lui-même le focus.
Les animations respectent `prefers-reduced-motion` et le scroll interne utilise
`data-lenis-prevent`. Le header reste fixe, comme le header classique.

## Forge et assets

Le manifeste déclare `variantOf: "header-nav"`. Forge affiche cette version dans
le sélecteur du header et ajoute ses menus et composants. À la génération, ses
fichiers et sélecteurs sont renommés en `header-nav`. Un seul header par page.

SCSS dédié (`split`) et JS global dans `assets/app.scss` et `assets/app.js`. Aucun
`data-module` supplémentaire : ne pas initialiser deux fois la navigation.
Les fichiers sont indépendants des autres variantes pour rester adaptables
une fois copiés dans un site. Aucun moteur de configuration n'est nécessaire.

## Vérifications

```sh
php web/wp-content/themes/starterkit-lonsdale-2027/tests/header-variants-contract.php
node web/wp-content/themes/starterkit-lonsdale-2027/tests/header-nav-mobile-focus-contract.mjs
```

### Classes à l’appel

```php
common('header-nav-cta', ['classes' => 'ma-classe']);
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
