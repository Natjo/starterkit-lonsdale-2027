# header-nav-mega

Variante de `header-nav`, disponible dans Forge via `variantOf`.
Au build, la variante sélectionnée est renommée en `header-nav`.

## Utilisation

```php
common('header-nav-mega');
```

Un seul header par page, avec le réglage facultatif `classes`. La home du starter utilise cette
variante. Le CSS dédié (`split`) et le JS global sont importés dans `assets/app.scss`
et `assets/app.js`. Le JS cible `#header-nav-mega` et les sous-menus du
walker spécifique `Theme_Mega_Nav_Walker` dans `.level1` ;
le menu principal est `.nav-menu`. Les autres headers restent inchangés.

## Données et dépendances

Menu WordPress `menu-header`, nom et URL du site, composants `icon` et
`search`. La recherche dépend de la configuration du header, indépendamment de `THEME_ENABLE_SEARCH`.
Le manifeste déclare ces composants et le menu, ajouté automatiquement
par Forge. Les classes techniques et IDs WordPress des items sont retirés ;
chaque wrapper principal reçoit un ID unique utilisé par `aria-controls`.
Les listes `.sub-menu` ne reçoivent pas d'ID.

## Hiérarchie du menu

Le même `wp_nav_menu()` lit la hiérarchie configurée dans WordPress.
Reveal affiche uniquement les niveaux 1 et 2 (`depth => 2`).
Chaque entrée principale possède un panneau `.level1` contenant ses sous-pages.
Les descendants de ces sous-pages ne sont pas rendus dans cette navigation.
Sur desktop, les sous-pages sont disposées dans le panneau sous le header.
La hauteur naturelle du panneau complet est calculée en JS dans `--height`
sur le wrapper ; elle est actualisée au redimensionnement et lors des
changements de contenu. Sur mobile, la hauteur reste automatique.
Sur desktop, `--min-height: 10rem` sur le header harmonise les panneaux.
Ce minimum est appliqué à la liste principale à l'intérieur du panneau :
sa mesure JS l'inclut dans `--height`. Le contenu peut être plus haut.
Le panneau lui-même anime seulement `height` et se ferme complètement
à zéro, sans saut causé par une hauteur minimale sur le conteneur animé.

## Comportement

Sous-menus au survol et au focus sur desktop ; boutons d'ouverture sur
mobile et écrans tactiles. Échap, fermeture des menus frères et descendants,
clic extérieur et changement de breakpoint sont gérés par le JS.
Le panneau mobile conserve la gestion du focus et de Tab/Maj+Tab.
Le header est compacté après 100 px de scroll, sans masquage directionnel.
Les animations respectent `prefers-reduced-motion`.

## Vérification

```sh
node web/wp-content/themes/starterkit-lonsdale-2027/tests/header-nav-mega-browser-contract.mjs
```

Contrôle les panneaux, les IDs sur les wrappers, `aria-controls`,
les hauteurs et les interactions clavier/mobile.

## Structure du panneau

```html
<div class="level1" id="…">
    <div class="wrapper-sub-menu">
        <ul class="sub-menu">…</ul>
    </div>
</div>
```

Le panneau contrôlé est `level1` (ID, `aria-controls`, `inert`, état ouvert).
La div intérieure `wrapper-sub-menu` entoure la liste.


## Réinitialisation d'un aperçu

L'initialiseur accepte une racine optionnelle : `const destroy = HeaderNav(root)`.
Sans argument, il retrouve le header par son ID comme auparavant. Un deuxième appel
sur la même racine retourne le même nettoyage, sans doubler les interactions.
`destroy()` retire les écouteurs, pièges de focus, timers, RAF et observers créés
par cette instance. L'événement local `theme:header-destroy` déclenche aussi ce
nettoyage avant le remplacement d'une racine initialisée globalement.

Dans le design system, seule la racine ajoutée en AJAX reçoit `data-module` et passe
ensuite sous le contrôle de l'hydrateur. Le premier header conserve l'import global
habituel ; ne pas lui ajouter simultanément `data-module`.

Les boutons de sous-menu affichent un caret qui suit `aria-expanded`,
sur desktop et mobile, au lieu des symboles plus/moins.

Les panneaux passent au-dessus du séparateur inférieur du header.

Au survol desktop, le panneau reste ouvert pendant le passage du lien à la zone
du header puis au panneau. Il se ferme à la sortie de l’ensemble du header et
de ses descendants, sauf lorsqu’un élément intérieur conserve le focus clavier.
Ce comportement est également utilisé par le choix Mega à trois niveaux.

### Classes à l’appel

```php
common('header-nav-mega', ['classes' => 'ma-classe']);
```

`classes` accepte aussi un tableau. Les classes de la racine sont conservées,
nettoyées et dédupliquées. Ce réglage ne remplace pas les données WordPress.

### Classes communes du header

La navigation utilise `.menu`, le lien du logo `.logo`. La racine reçoit
`.open` lorsque le panneau est ouvert et `.hidden` lorsque le header est
masqué au scroll. Ces classes restent limitées à la racine du header dans
les styles et les scripts.

### Styles autonomes

La feuille SCSS contient aussi les styles de recherche, actions et menu
secondaire proposés par le configurateur, ciblés uniquement sur ce header.
Aucun fichier de styles partagé n’est requis pour l’aperçu.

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
