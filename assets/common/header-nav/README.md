# Common `header-nav`

Header global du thème. Il affiche le logo, la recherche du site et, lorsqu’un
menu est affecté à l’emplacement WordPress `menu-header`, sa navigation de premier niveau.
Les sous-menus ne sont pas rendus, sur desktop comme sur mobile.

## Appel

```php
<?php common('header-nav'); ?>
```

Le common accepte seulement le réglage de présentation `classes`. Il récupère directement ses données
globales dans WordPress.
Son manifeste déclare `dependencies.menus: ["menu-header"]` : Forge ajoute
automatiquement ce menu et l'affecte à son emplacement à l'installation.

## Rendu

Le template produit toujours :

- `#header-nav`, racine utilisée par le CSS et le JavaScript ;
- un lien vers l’accueil ;
- le composant `icon` avec le symbole `logo` ;
- le nom du site comme libellé accessible ;
- `.btn-nav`, placé avant la navigation pour conserver l’ordre clavier mobile ;
- `#nav`, relié au bouton par `aria-controls` ;
- le composant `search`, envoyé en GET vers l’accueil, selon la variante/configuration du header.

Si `menu-header` possède un menu, celui-ci est affiché avant la recherche dans
`#nav`. Sans menu affecté, la recherche reste accessible et le bouton burger
ouvre toujours son panneau sur mobile. L’option Recherche de Forge contrôle
uniquement les URL de résultats : désactivées, elles redirigent vers l’accueil.
Elle ne masque pas le formulaire du header.

## Données WordPress

| Donnée | Source |
| --- | --- |
| Menu principal | emplacement `menu-header` |
| Nom du site | `get_bloginfo('name')` |
| URL d’accueil | `home_url('/')` |
| Recherche courante | `get_search_query()` |
| Libellés accessibles | domaine de traduction `theme` |

Le menu est rendu avec `wp_nav_menu()`, sans fallback, avec `depth => 1`.
Le walker partagé `inc/front/header-nav-walker.php` conserve le nettoyage des
classes et identifiants WordPress. Aucun sous-menu ni wrapper enfant n’est
produit par cette variante. Le formulaire utilise `component('search', [...])`.

Le walker retire des `li` les classes techniques `menu-item`,
`menu-item-type-*`, `menu-item-object-*`, `menu-item-{ID}` et
`menu-item-has-children`. Les classes de page active et les classes personnalisées sont
conservées. Les attributs `id` des `li` et du `ul` principal sont supprimés.

## Initialisation JavaScript

Le header est présent sur toutes les pages. Son JavaScript est donc importé
directement dans `assets/app.js` :

```js
import HeaderNav from '@common/header-nav/header-nav';

HeaderNav();
```

Le template ne doit pas recevoir `data-module="common/header-nav"`. Cumuler
l’import global et l’hydratation initialiserait le header deux fois.

`header-nav.js` sépare trois responsabilités :

- `HeaderNav()` trouve `#header-nav` et initialise le comportement ;
- `Navigation()` gère le burger et le menu responsive ;
- `HeaderScroll()` gère la compaction et le masquage directionnel.

L’initialisation reste active pendant toute la durée de la page. Elle ne
retourne pas de lifecycle destiné à l’hydrateur.

## Navigation mobile

À l'ouverture, le focus va au premier élément interactif visible de `#nav`.
Le déplacement attend deux frames de rendu pour laisser démarrer la
transition de visibilité, au clic comme avec Entrée ; une fermeture l'annule.
Tab et Maj+Tab bouclent dans la navigation ; les éléments masqués, désactivés
et les descendants `inert` sont exclus. Un menu vide reçoit lui-même le focus.
Échap ferme le panneau et rend le focus à `.btn-nav`. Fermée sur mobile,
la navigation est `inert` ; le piège de focus est retiré à la fermeture et
sur desktop. Le bouton reste utilisable au clic pour refermer le panneau.

Contrat des trois variantes :
`node web/wp-content/themes/starterkit-lonsdale-2027/tests/header-nav-mobile-focus-contract.mjs`.

Le breakpoint JavaScript correspond au breakpoint CSS mobile :

```js
const MOBILE_MEDIA = '(max-width: 767px)';
```

Le bouton :

- synchronise `aria-expanded` avec `is-open` ;
- se transforme en croix lorsque le menu est ouvert ;
- ferme le menu après activation d’un lien ;
- ferme le menu avec `Escape` et récupère le focus ;
- ferme et réinitialise son état au passage en desktop.

Pendant l’ouverture, `#nav` reçoit temporairement `data-lenis-prevent` afin que
son scroll interne ne soit pas capturé par Lenis. Le CSS ajoute également
`overscroll-behavior: contain`. Sa hauteur est limitée à celle du viewport et
ses contenus ne se contractent pas : lorsque le menu dépasse l’espace
disponible, `#nav` défile verticalement.

### Transitions sans flash

Le panneau mobile est masqué par défaut et ne possède aucune transition au
chargement ou pendant un changement de breakpoint.

`is-nav-animating` active la transition uniquement pendant les 300 ms qui
suivent une ouverture ou une fermeture volontaire. Cela évite l’apparition
brève du menu au chargement et lors du passage desktop/mobile.

## Scroll du header

`HeaderScroll()` accepte les options suivantes :

| Option | Défaut | Effet |
| --- | ---: | --- |
| `compactOnScroll` | `false` | Ajoute `is-compact` après le seuil. |
| `hideOnScroll` | `false` | Ajoute `is-hidden` en descendant après le seuil. |
| `threshold` | `0` | Seuil commun exprimé en pixels. |

Configuration actuelle :

```js
HeaderScroll(headerNav, {
    hideOnScroll: false,
    compactOnScroll: true,
    threshold: 100,
});
```

Le header reçoit donc l’état `is-compact` après `100px`, sans changement
de hauteur dans le CSS actuel. Il ne se masque pas pendant un scroll descendant. Passer `hideOnScroll` à `true`
active ce second comportement.

La lecture de `window.scrollY` utilise un listener passif et est limitée à une
mise à jour par frame avec `requestAnimationFrame`.

### Rechargement à une position restaurée

Si la page est rechargée après avoir scrollé, `is-compact` est appliquée
immédiatement sans transition.

Lorsque la page est prête — immédiatement si elle est déjà chargée, sinon après
`pageshow` — deux frames sont attendues avant d’ajouter `is-scroll-ready`,
qui autorise les transitions définies dans le SCSS. La hauteur reste celle de
`--header-height` tant qu’aucun style compact spécifique n’est ajouté.

### Focus clavier

Un header masqué redevient visible dès que le focus entre dans l’un de ses
éléments. Tant que le focus reste dans le header, le scroll ne lui ajoute pas
`is-hidden`.

## Classes d’état

| Classe | Rôle |
| --- | --- |
| `is-open` | Menu mobile ouvert. |
| `is-nav-animating` | Transition temporaire du panneau mobile. |
| `is-compact` | État compact du header après le seuil. |
| `is-hidden` | Header déplacé hors écran pendant un scroll descendant. |
| `is-scroll-ready` | Transitions de hauteur autorisées après le rendu initial. |
| `has-compact-header` | État compact miroir sur `<html>`, disponible pour les styles du projet. |

## CSS

Le SCSS utilise `#header-nav` comme racine. Sa hauteur est définie par la seule
variable globale `--header-height`, déclarée dans `assets/styles/variables.scss` :

```scss
:root {
    --header-height: 9rem;
}
```

Elle vaut actuellement `7rem` sur mobile et `9rem` à partir de `768px`.
Le panneau mobile utilise cette même variable dans son padding supérieur.

`HeaderScroll()` ajoute toujours `is-compact` au header et `has-compact-header`
à `<html>` après le seuil, mais ces classes ne modifient plus automatiquement
la hauteur. Un effet compact éventuel doit être défini explicitement en CSS.

La recherche possède une largeur limitée sur desktop et occupe toute la
largeur disponible dans le panneau mobile.

Le fond du panneau peut être personnalisé avec :

```scss
#header-nav {
    --header-nav-menu-background: #fff;
}
```

Le SCSS du header et celui du composant `search` sont importés comme CSS
critique dans `assets/app.scss`, car ils sont présents sur toutes les pages.
Ils ne doivent pas être ajoutés une seconde fois dans une autre entrée SCSS.

Les transitions du header et du panneau mobile sont désactivées avec
`prefers-reduced-motion: reduce`.

## Accessibilité

- le header utilise le rôle `banner` ;
- le logo possède un nom accessible ;
- le bouton conserve le libellé masqué « Menu » ;
- ses trois traits sont décoratifs ;
- `aria-expanded` et `aria-controls` décrivent l’état du menu ;
- la navigation possède le libellé « Navigation principale » ;
- le bouton précède le menu dans le DOM ;
- `Escape` ferme le menu et replace le focus.
- le formulaire possède le rôle `search` et un champ correctement libellé.

## Vérifications

Le contrat navigateur
`tests/header-nav-browser-contract.html` contrôle notamment :

- l’ordre du bouton et du menu ;
- l’ouverture, la fermeture et `aria-expanded` ;
- la fermeture par lien, avec `Escape` et au passage desktop ;
- l’activation temporaire des transitions et de `data-lenis-prevent` ;
- le démarrage compact sans transition après restauration du scroll ;
- la réapparition au focus.

Le résultat attendu est :

```html
<body data-result="ok">
```

Après une modification du template ou des assets, les pages déjà exportées par
WP Static doivent être régénérées.

## Fichiers

```text
template-parts/common/header-nav.php
assets/common/header-nav/README.md
assets/common/header-nav/header-nav.scss
assets/common/header-nav/header-nav.js
assets/app.js
tests/header-nav-browser-contract.html
```

## Configuration dans Forge

Le manifeste propose `headerConfiguration.version: 1`. Forge permet de sélectionner
la navigation Simple/Flyout/Reveal (clés `simple`, `dropdown`, `mega`) et les
éléments recherche, actions et menu secondaire.

Le design system peut afficher ces combinaisons avec les fragments du dossier
`template-parts/common/header-parts`. Cette prévisualisation temporaire ne modifie
aucun contenu du site. Les variantes indépendantes restent disponibles au catalogue.

Au build, Forge assemble un seul `header-nav.php`, son SCSS et son JS. Les snippets
PHP, styles et dépendances des éléments désactivés sont écartés ; le site ne conserve
ni le renderer de démonstration ni les fragments de recette. Le JS vient uniquement
du type de navigation sélectionné. Les réglages du header sont modifiables en Build
et affichés en lecture seule en Manage pour préserver les adaptations du projet.
Les modifications manuelles de ses fichiers peuvent être remplacées lors de cette
régénération ; adapter la recette du starter pour les conserver durablement.

| Élément | Données WordPress |
| --- | --- |
| Navigation | `menu-header` |
| Barre utilitaire | `menu-header-utility` |
| Actions (`.header-actions`) | liens de premier niveau de `menu-header-cta` |
| Menu secondaire (`.menu-secondary`) | `menu-secondary` — Menu secondaire |

Les libellés, cibles et URL restent modifiables dans WordPress sans recompilation.

Les styles spécifiques à la disposition et aux éléments sont dans `recipe/`.
Les trois SCSS des navigations restent les sources du cadre et des sous-menus.
Forge retire leurs blocs `.header-search { ... }` avant d'ajouter la recherche
sélectionnée. Conserver ces blocs indépendants lorsque ces sources sont adaptées.

Le configurateur ne propose plus de sélecteur Disposition : Forge et le design system
utilisent la disposition classique. Les anciens fichiers de variantes restent
conservés. Les liens du menu secondaire sont bleus et soulignés. L’option
pictogrammes est supprimée.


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

Le configurateur affiche un descriptif pour chaque type de navigation. Simple
reste sur un niveau ; Flyout accepte plusieurs niveaux ; Reveal est limité
aux niveaux 1 et 2.

## Mega à trois niveaux

Le quatrième choix Mega utilise la clé `mega-columns` (la clé historique `mega`
reste Reveal). Le niveau 1 ouvre un panneau pleine largeur ; le niveau 2 forme
les titres de colonnes et le niveau 3 leurs listes de liens. Le rendu est limité
à trois niveaux. Aucun picto, texte descriptif ou bloc éditorial n’est ajouté.
La recette `navigation-mega-columns.scss` est assemblée uniquement pour ce choix
sur un site généré. Le JS et le walker de Reveal sont réutilisés ; seul le fragment
PHP `navigation-mega-columns.php` utilise `depth => 3`.

Dans Mega, les titres du niveau 2 sont des liens WordPress cliquables, présentés
comme des titres de colonnes. Ils conservent leur URL configurée dans le menu.

### Classes à l’appel

```php
common('header-nav', ['classes' => 'ma-classe']);
```

`classes` accepte aussi un tableau. Les classes de la racine sont conservées,
nettoyées et dédupliquées. Ce réglage ne remplace pas les données WordPress.
