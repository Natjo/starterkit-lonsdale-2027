# Composant `popover`

Affiche un contenu éditorial dans un cadre flottant ouvert au clic sur un
bouton (pattern « toggletip »). Le cadre s’affiche dans la couche supérieure du
navigateur : il ne pousse pas le contenu et n’est pas rogné par un parent en
`overflow: hidden` ou une section en `100vh`.

Exemple d’usage : un complément de description pour une image ou un contenu
éditorial. La strate ou la card appelante fournit explicitement ces données.

## Utilisation

```php
component('popover', [
    'id' => 'image-description-1',
    'label' => __('Description de l’image', 'theme'),
    'content' => $description,
    'placement' => 'top',
    'align' => 'right',
    'close_label' => __('Fermer la description de l’image', 'theme'),
    'trigger_classes' => '',
    'classes' => 'image-description',
    'attributes' => ['data-tracking' => 'image-description'],
]);
```

## Payload

| Clé | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `label` | `scalar\|Stringable` | `''` | Texte du bouton, obligatoire |
| `content` | `scalar\|Stringable` | `''` | Contenu HTML éditorial, obligatoire |
| `id` | `string` | identifiant unique | `id` du cadre, utilisable par `aria-details` |
| `placement` | `'top'\|'bottom'` | `'top'` | Position préférée du cadre par rapport au bouton |
| `align` | `'center'\|'left'\|'right'` | `'center'` | Alignement horizontal du cadre : centré sur le bouton, ferré sur son bord gauche ou sur son bord droit |
| `close_label` | `scalar\|Stringable` | `''` | Nom accessible du bouton de fermeture. Vide : pas de bouton de fermeture |
| `trigger_classes` | `string\|array` | `''` | Classes supplémentaires du bouton |
| `classes` | `string\|array` | `''` | Classes supplémentaires du conteneur |
| `attributes` | `array` | `[]` | Attributs supplémentaires du conteneur |

Un `label` ou un `content` vide ne produit aucun HTML. Toute valeur de
`placement` autre que `bottom` vaut `top`, toute valeur d’`align` autre que
`left` ou `right` vaut `center`.

Choisir `right` pour un bouton placé à droite de son conteneur et `left` pour
un bouton placé à gauche : le cadre s’étend alors vers l’intérieur.

## Rendu

```html
<div class="popover popover-top popover-align-right" data-popover data-module="components/popover">
    <button type="button" class="btn popover-trigger" popovertarget="ID" aria-controls="ID" style="anchor-name: --ID">…</button>
    <div id="ID" class="popover-content" popover style="position-anchor: --ID">
        <div class="popover-body rte">…</div>
        <button type="button" class="popover-close" popovertarget="ID" popovertargetaction="hide">
            <span class="sr-only">Fermer la description de l’image</span>
        </button>
    </div>
</div>
```

- Le bouton d’ouverture est rendu par le composant `btn`.
- Le contenu passe par `wp_kses_post()`.
- Le `label` est échappé par `btn`, le `close_label` par `esc_html()`.

## Accessibilité et interactions

- L’attribut natif `popover` gère l’ouverture et la fermeture au clic sur le
  bouton, la fermeture par `Escape` et au clic extérieur, ainsi que l’état
  `aria-expanded` exposé par le bouton.
- Au clavier, la tabulation suivante après le bouton entre dans le cadre.
- Avec `close_label`, un bouton de fermeture natif (`popovertargetaction="hide"`)
  s’affiche en haut à droite du cadre. Il est placé après la description dans
  le DOM : le lecteur d’écran lit d’abord le contenu, et la tabulation passe par
  ses liens avant d’atteindre « Fermer ». Il reste collé en haut du cadre quand
  celui-ci défile. Sa zone cliquable fait 32 × 32 px et sa croix, dessinée en
  CSS, utilise la couleur du texte. Après fermeture, le navigateur rend le
  focus au bouton d’ouverture.
- Fournir un libellé précis (« Fermer la description de l’image ») plutôt
  qu’un simple « Fermer » lorsque plusieurs popovers coexistent sur la page.
- Le contenu reste dans le DOM : une image peut le référencer avec
  `aria-details`.
- Les animations respectent `prefers-reduced-motion`.

## Fermeture au défilement

Le cadre se ferme lorsque son bouton n’est plus visible : sorti du viewport ou
passé sous le header fixe (`--header-height` est retiré de la zone observée).
Si le focus était dans le cadre, il revient au bouton sans faire défiler la
page. Tant que le bouton reste visible, le défilement ne ferme pas le cadre.

## Défilement

Un contenu plus haut que le cadre défile dans `.popover-content` ouvert
(`overflow-y: auto`) ; la croix de fermeture reste visible (`position: sticky`).
Lorsque le module limite la hauteur entre le header et le bouton,
`.popover-content` reçoit `is-height-limited`, un `max-height` calculé et
`min-height: 0` (le minimum de 300 px ne s’applique plus).

`.popover-content` porte `data-lenis-prevent`, afin que Lenis laisse la molette
et le trackpad au cadre, et `overscroll-behavior: contain` empêche
la page de prendre le relais en bout de contenu.

Pendant l’ouverture, le module bloque aussi la molette sur le cadre lorsqu’il
ne peut plus défiler dans la direction demandée (contenu court ou bout
atteint). Sans cela, le navigateur ferait défiler la page en scroll natif, hors
de Lenis, et un conteneur aimanté comme la strate `snap` réalignerait la page
derrière le cadre. La molette en dehors du cadre fait toujours défiler la page,
ce qui ferme le cadre dès que son bouton sort de l’écran.

## Positionnement

- Le module `components/popover` choisit le côté du cadre dans tous les
  navigateurs, à l’ouverture, au défilement et au redimensionnement. Il pose
  `data-side="top"` ou `data-side="bottom"` sur `.popover-content`. Les replis
  CSS `position-try` ne sont pas utilisés pour ce choix : leur comportement
  diffère selon les navigateurs, notamment Firefox.
- Le côté demandé par `placement` est retenu si le cadre y tient entier, puis
  l’autre côté. S’il ne tient entier d’aucun côté, il s’ouvre du côté qui offre
  le plus de hauteur, avec un `max-height` réduit à cette place. Son contenu
  défile alors, le bouton de fermeture restant collé en haut.
- Avec le positionnement d’ancre CSS (`anchor-name`, `position-area`), le CSS
  colle le cadre au bouton selon `data-side` et l’alignement demandé.
  `flip-inline` inverse l’alignement horizontal lorsqu’il manque de place.
  Sans ce support, le module calcule aussi `top` et `left`.
- Le cadre est dans le top layer du navigateur : il passe au-dessus du header
  fixe quel que soit son `z-index`. Pour ne jamais le recouvrir, la bande de
  `--header-height` est exclue de la place disponible au-dessus du bouton
  (`top: var(--header-height)` côté CSS, même calcul côté JavaScript), et
  `max-height` déduit aussi la hauteur du header.
- Si le bouton lui-même défile sous le header, le cadre se ferme (voir
  « Fermeture au défilement ») : il ne recouvre donc jamais le header.

## Personnalisation

Variables CSS : `--popover-background`, `--popover-color`, `--popover-border`.

## Attributs protégés

Le composant contrôle `class`, `data-module` et `data-popover` sur le
conteneur.

## Dépendances

- `assets/components/popover/popover.scss` (split) ;
- `assets/components/popover/popover.js` ;
- composant `btn` ;
- `component_string()`, `normalize_args()`, `component_classes()`, `component_attributes()` et `wp_kses_post()`.

## Intégration au starter

Le manifeste `popover.json` déclare le CSS split, le JavaScript hydraté et les
composants `btn` et `text` (styles `.rte`). L’import split dans `assets/app.scss`
permet la compilation ; le helper `component()` enregistre la feuille au rendu.
Le Design System propose un exemple dans Composants → Popover.
Le navigateur doit prendre en charge l’API native Popover ; le positionnement
JavaScript assure le repli si les ancres CSS ne sont pas disponibles.
La destruction du module ferme le cadre, annule ses RAF et retire ses listeners
et observers. Un petit écran n’impose pas une largeur minimale de 300 px.

Contrôles : `php -l` du template, contrats PHP des composants et
`node web/wp-content/themes/starterkit-lonsdale-2027/tests/popover-browser-contract.mjs`
(Chrome isolé, ancres CSS natives et repli JavaScript, sans serveur WordPress).
