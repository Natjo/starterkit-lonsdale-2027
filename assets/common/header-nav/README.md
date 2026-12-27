# Common `header-nav`

Header global du thème. Il affiche le logo et, lorsqu’un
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
- aucun formulaire de recherche dans le header standard.

Si `menu-header` possède un menu, celui-ci est affiché dans `#nav`.
La recherche est ajoutée uniquement par une variante dédiée ou par l’option
Recherche du configurateur Forge/design system. Son PHP, ses styles de recette
et sa dépendance `search` sont absents du header standard. L’activation des URL
de recherche est un réglage indépendant et ne modifie pas ce choix de rendu.

## Données WordPress

| Donnée | Source |
| --- | --- |
| Menu principal | emplacement `menu-header` |
| Nom du site | `get_bloginfo('name')` |
| URL d’accueil | `home_url('/')` |
| Libellés accessibles | domaine de traduction `theme` |

Le menu est rendu avec `wp_nav_menu()`, sans fallback, avec `depth => 1`.
Le walker partagé `inc/front/header-nav-walker.php` conserve le nettoyage des
classes et identifiants WordPress. Aucun sous-menu ni wrapper enfant n’est
produit par cette variante. L’option Recherche utilise `component('search', [...])`.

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

`header-nav.js` sépare deux responsabilités :

- `HeaderNav()` trouve `#header-nav` et initialise le comportement ;
- `Navigation()` gère le burger et le menu responsive ;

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

- synchronise `aria-expanded` avec `open` ;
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

`animating` active la transition uniquement pendant les 300 ms qui
suivent une ouverture ou une fermeture volontaire. Cela évite l’apparition
brève du menu au chargement et lors du passage desktop/mobile.

## Scroll et clavier

Le header standard conserve une hauteur fixe. Son JS ne contient aucune logique
de compaction ou de masquage au scroll. Les variantes subnav, dropdown et mega
conservent leurs comportements indépendants.

Le bouton utilise son activation native au clic, avec Entrée et avec Espace.
Aucun gestionnaire `keydown` spécifique au bouton n’est nécessaire.
Le header standard utilise uniquement le breakpoint mobile à 767 px ; le menu
permanent de la variante minimaliste reste géré dans ses propres fichiers.

## Classes d’état

| Classe | Rôle |
| --- | --- |
| `open` | Menu mobile ouvert. |
| `animating` | Transition temporaire du panneau mobile. |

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

Le fond du panneau peut être personnalisé avec :

```scss
#header-nav {
    --header-nav-menu-background: #fff;
}
```

Chaque header possède une entrée `split` dans `assets/app.scss`. Le helper
`common()` charge uniquement la feuille du header rendu, avant son HTML.
Le CSS des autres variantes ne figure donc ni dans cette feuille ni dans le
CSS critique global. Le composant `search` conserve son import critique.
Les manifestes conservent le chargement critique pour les sites générés par
Forge, où seule la variante sélectionnée est conservée.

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
- lorsque la recherche est activée, le formulaire possède le rôle `search` et un champ correctement libellé.

## Vérifications

Le contrat navigateur
`tests/header-nav-browser-contract.html` contrôle notamment :

- l’ordre du bouton et du menu ;
- l’ouverture, la fermeture et `aria-expanded` ;
- la fermeture par lien, avec `Escape` et au passage desktop ;
- l’activation temporaire des transitions et de `data-lenis-prevent` ;
- l’absence de suivi du scroll avec les réglages par défaut ;
- le nettoyage puis la réinitialisation du header.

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

Chaque navigation possède son propre SCSS autonome. Le renderer d’aperçu charge
uniquement la feuille correspondant au header rendu, sans feuille commune
supplémentaire. Les variantes conservent leurs fichiers PHP, SCSS et JS.

| Élément | Données WordPress |
| --- | --- |
| Navigation | `menu-header` |
| Barre utilitaire | `menu-header-utility` |
| Actions (`.header-actions`) | liens de premier niveau de `menu-header-cta` |
| Menu secondaire (`.menu-secondary`) | `menu-secondary` — Menu secondaire |

Les libellés, cibles et URL restent modifiables dans WordPress sans recompilation.

Les styles de recherche, actions et menu secondaire sont définis directement
avec les sélecteurs du header concerné dans `header-nav.scss`,
`header-nav-dropdown.scss` et `header-nav-mega.scss`.
Aucun import ou assemblage de fragments SCSS n’est nécessaire.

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
Les styles de ce choix sont définis dans `header-nav-mega.scss`, sous
`.header-navigation-mega-columns`. Le JS et le walker de Reveal sont réutilisés ; seul le fragment
PHP `navigation-mega-columns.php` utilise `depth => 3`.

Dans Mega, les titres du niveau 2 sont des liens WordPress cliquables, présentés
comme des titres de colonnes. Ils conservent leur URL configurée dans le menu.

### Classes à l’appel

```php
common('header-nav', ['classes' => 'ma-classe']);
```

`classes` accepte aussi un tableau. Les classes de la racine sont conservées,
nettoyées et dédupliquées. Ce réglage ne remplace pas les données WordPress.

### Styles autonomes

Chaque variante possède une feuille SCSS complète dans son propre dossier,
sans import d’une autre variante ni feuille partagée pour le configurateur.
Les variantes centered, minimal, commerce, etc. conservent leurs dispositions
locales. Les règles du Mega à trois niveaux restent uniquement dans la feuille
Mega. Le renderer d’aperçu utilise ces mêmes feuilles.

### Classes communes du header

La navigation utilise `.menu`, le lien du logo `.logo`. La racine reçoit
`.open` lorsque le panneau est ouvert et `.animating` pendant sa transition. Ces classes restent limitées à la racine du header dans
les styles et les scripts.

Les styles de base du panneau ciblent directement `#nav`, sans préfixe
`#header-nav`. Les états restent liés à la racine (`#header-nav.open #nav`
et `#header-nav.animating #nav`). Le bouton et la navigation restent
à l’intérieur du header dans le HTML pour conserver le périmètre du JS.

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
