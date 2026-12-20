# Module `masonry`

Place les enfants directs des `.list-masonry` dans la colonne la plus courte,
avec deux colonnes à partir de `768px`. Un enfant `.full` commence sous les deux
colonnes et occupe toute la largeur. L’ordre du DOM et des liens au clavier est
conservé. Le module ne modifie pas les transforms des effets existants.

## Utilisation

```js
import initMasonry from '@modules/masonry/masonry';

const lifecycle = initMasonry(root);
// lifecycle?.pause(); lifecycle?.resume(); lifecycle?.destroy();
```

`root` peut être une liste `.list-masonry` ou un conteneur contenant plusieurs
listes. Une entrée invalide, une racine sans liste ou l’absence de ResizeObserver
ne produit pas de lifecycle. Le module ne crée aucun contenu ni card.

```html
<div class="list-masonry">
    <article>…</article>
    <article>…</article>
    <article class="full">…</article>
</div>
```

## Styles

Le SCSS est co-localisé dans `masonry.scss`. Il définit un écart de `2rem`,
les colonnes CSS et le positionnement de `.is-masonry-ready`. Il utilise
`$breakpoint-md-up` du starter (768px) ; le builder injecte les breakpoints.
Pour une compilation Sass indépendante, importer `styles/breakpoints` avant lui.
Le seuil JavaScript est également fixé à 768px : si `$breakpoint-md` change,
adapter la media query de `masonry.js` pour conserver ce même seuil.
Les enfants ne doivent pas dépendre de marges propres pour leur placement.

Le module possède `--masonry-height` sur la liste et `--masonry-width`,
`--masonry-x`, `--masonry-y` sur ses enfants. Le placement utilise `top` et
`left`, sans animation ajoutée.

## Observations et cycle de vie

- Une première mesure établit la hauteur de chaque liste sur desktop.
- Un IntersectionObserver avec une marge de 300px suspend les ResizeObserver
  des listes éloignées, en conservant leurs placements.
- Les changements de largeur et de taille des enfants (images, polices, texte)
  sont regroupés dans un RAF. Aucun listener de scroll ni boucle RAF continue.
- Sous 768px, les propriétés initiales sont restaurées et le flux naturel reprend.
- Sans JS ou ResizeObserver, les colonnes CSS constituent le repli.
- `pause()` et un onglet masqué suspendent les observations de taille ;
  `resume()` actualise les listes proches.
- `destroy()` retire les listeners, observers et RAF, et restaure les styles
  et la classe initiale. Il est idempotent ; `resume()` après destruction est inactif.

La collection des enfants directs est capturée à l’initialisation. Pour remplacer
les cards, détruire puis réinitialiser le lifecycle. Ce module n’a aucune
dépendance à un moteur de scroll ou à un autre module.

## Catalogue

Le manifeste déclare le CSS `normal` et le JS. Aucune activation globale :
le module n’est appelé ni importé dans `app.js` ou `app.scss` du starter.
Le consommateur choisit sa page/strate et compile le SCSS correspondant.
Le chemin `modules/masonry` ne s’utilise pas directement avec `data-module` :
une page/strate hydratée peut retourner le lifecycle de `initMasonry()`.

## Vérification

`tests/browser.html` vérifie le placement, les items pleine largeur, le resize,
la suspension, le retour en vue et le nettoyage. Son CSS de placement provient
du véritable `masonry.scss`, compilé par le runner :

```bash
node web/wp-content/themes/starterkit-lonsdale-2027/tests/masonry-browser-contract.mjs
```

Les tests s’exécutent dans une page isolée, sans modifier le site.
