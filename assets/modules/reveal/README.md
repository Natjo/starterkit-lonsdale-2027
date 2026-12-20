# Module `reveal`

Le module fournit des apparitions progressives sur une racine explicite.
Il ne distingue pas la home des pages internes et n’est appelé automatiquement
par aucune page du starter. Son API publique est :

```js
import { initReveal } from '@modules/reveal/reveal';

const lifecycle = initReveal(root, {
    auto: false,
    mode: 'smooth',
});
```

Le lifecycle expose `replay()` et `destroy()`. `destroy()` déconnecte
l’`IntersectionObserver`, supprime les classes d’état et restaure les attributs
générés automatiquement.

## Attributs

```html
<h2 data-reveal="up">Titre</h2>
<p data-reveal="fade">Texte</p>

<h2 data-reveal="title-line">Titre révélé automatiquement ligne par ligne</h2>
<h2 data-reveal="chars-up">Titre révélé caractère par caractère</h2>

<figure data-reveal="zoom-media">
    <img src="…" alt="">
</figure>

<svg data-reveal="draw" aria-hidden="true">
    <path data-reveal-draw d="…" />
</svg>

<div data-reveal-group data-reveal-stagger="60">
    <article data-reveal="up">…</article>
    <article data-reveal="up">…</article>
</div>
```

Les variantes disponibles sont `fade`, `up`, `left`, `right`, `title-line`,
`chars-up`, `zoom-media` et `draw`. Un groupe applique un délai de `60ms` entre
ses enfants directs par défaut.
`data-reveal-stagger` accepte une autre durée en millisecondes.
La valeur `0` désactive explicitement le décalage.
Le conteneur du groupe constitue une cible d’observation unique : dès qu’il
entre dans le viewport, tous ses enfants démarrent dans l’ordre. Une position
de scroll restaurée ne peut donc pas déclencher seulement une partie du groupe.

## Intensité

L’option `mode` configure toute la racine :

- `smooth` : `2rem`, `950ms`, easing doux ;
- `default` : `4rem`, `700ms`, réglage par défaut ;
- `strong` : `7rem`, `650ms`, effet plus prononcé.

Un mode peut être remplacé localement avec
`data-reveal-mode="smooth|default|strong"` sur un élément ou un conteneur. Une
valeur inconnue transmise à l’API reprend `default`. Le lifecycle restaure la
valeur initiale de `data-reveal-mode` à sa destruction.

## Variantes structurées

- `title-line` utilise `splitText` pour préserver le HTML inline, détecter les
  lignes visuelles et les révéler automatiquement avec un décalage de `90ms`.
  Les anciens wrappers explicites `data-reveal-line` restent compatibles.
- `chars-up` utilise `splitText` et révèle les caractères depuis le bas avec un
  masque par mot et un décalage maximal de `20ms`. Le décalage total est limité
  à `600ms` pour les titres longs.
- `zoom-media` se place sur un wrapper contenant une image ou une vidéo. Le
  média passe de `scale: 1.08` à `1`, sans `clip-path`.
- `draw` attend des géométries SVG marquées `data-reveal-draw`. JavaScript
  calcule leur longueur avec `getTotalLength()` et les trace avec un décalage
  de `100ms`. Le tracé dure `1400ms` par défaut et peut être ajusté avec
  `--reveal-draw-duration`.

Avec `{ auto: true }`, chaque enfant direct de la racine reçoit `fade`, sauf les
scripts, styles, liens de stylesheet, éléments déjà configurés et éléments
`data-reveal-ignore`.

## Comportement

- l’état initial masqué est conservé pendant deux frames avant l’observation,
  afin que les éléments déjà visibles rejouent aussi leur transition après un
  rechargement ou une restauration de scroll ;
- le démarrage attend `pageshow` ; lors d’un rechargement, `120ms`
  supplémentaires laissent au navigateur le temps d’afficher la position
  restaurée avant de jouer les effets ;
- les templates concernés rendent `reveal-pending`. Le CSS applique ainsi
  l’état initial avant le premier rendu, puis JavaScript le remplace
  immédiatement par `is-reveal-ready` sans flash visible. Une animation de
  secours libère le contenu après `4s` si JavaScript ne s’exécute pas ;
- les autres sont révélés une seule fois à partir de `15%` de visibilité ;
- sans `IntersectionObserver`, tout est affiché immédiatement ;
- `prefers-reduced-motion: reduce` supprime les animations ;
- le contenu reste visible si JavaScript ne s’exécute pas, car les états
  masqués dépendent de `.is-reveal-ready`.

Pour préparer les enfants automatiques avant le chargement du JS, ajouter
`reveal-pending data-reveal-auto` sur la racine et initialiser avec `{ auto: true }`.
Les éléments `data-reveal-ignore` restent visibles. Sans `reveal-pending`, le
contenu reste visible tant que le module n’a pas été initialisé.

## Intégration au starter et à Forge

Le manifeste déclare son CSS (`normal`) et sa dépendance `splitText`. Le module
ne reçoit pas d’activation globale et n’est importé ni dans `app.js`, ni dans
`app.scss`. Le consommateur choisit où appeler `initReveal()` et où compiler le
SCSS `modules/reveal/reveal` (page, strate ou import global choisi pour le site).
Les familles `modules/` ne sont pas directement hydratées avec `data-module` ;
une page ou une strate hydratée peut retourner le lifecycle de `initReveal()`.
Une racine peut elle-même porter `data-reveal` ou `data-reveal-group`.
`destroy()` est idempotent et `replay()` après destruction ne redémarre rien.

## Test navigateur

`tests/browser.html` vérifie le seuil d’observation, les groupes, `splitText`,
le plafonnement du décalage, `replay()` et `destroy()`.

Commande automatisée :
```bash
node web/wp-content/themes/starterkit-lonsdale-2027/tests/reveal-browser-contract.mjs
```
Le navigateur utilise une page de test et le SCSS du module, sans modifier
le site ni ses imports. Il vérifie aussi les transitions réelles, la réduction
des mouvements, l’absence d’IntersectionObserver et le nettoyage du lifecycle.
