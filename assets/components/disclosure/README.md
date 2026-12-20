# Composant `disclosure`

Affiche ou masque un contenu éditorial dans le flux de la page, avec un bouton
et un panneau animé. Son API est `component('disclosure', [...])`. Il ne lit
aucun champ ACF et ne contient aucun libellé traduit implicitement.

## État d’intégration au starter

Le PHP utilise désormais le helper `component_string()` du starter.
Le composant importé nécessite encore une adaptation avant utilisation :

- Il appelle `component('btn-close', ...)`, absent du catalogue. Ce composant
  reste déclaré dans les dépendances du manifeste puisque l’appel existe dans
  le PHP. Forge doit signaler cette dépendance manquante plutôt que l’ignorer.
- Le JS attend un nœud de libellé dans `btn` (`data-btn-label` ou un `span`).
  Or le `btn` actuel rend le texte directement sans wrapper s’il n’a pas
  d’icône/SVG : dans ce cas, le disclosure ne s’initialise pas. Le cas avec
  `btn.icon` possède un span et correspond au sélecteur actuel.

Le README et le manifeste décrivent le code présent ; ils ne constituent pas
une validation fonctionnelle de ces dépendances. Aucun appel n’est ajouté aux
pages et aucun import global n’est créé par cette documentation.

## Utilisation prévue après adaptation

```php
component('disclosure', [
    'label' => 'Voir la transcription',
    'label_open' => 'Masquer la transcription',
    'content' => '<p>La transcription de la vidéo.</p>',
    'close_label' => 'Fermer la transcription',
    'btn' => [
        'classes' => 'btn-outline',
        'icon' => ['name' => 'blank', 'width' => 16, 'height' => 16],
    ],
    'classes' => 'video-transcription',
    'attributes' => ['data-tracking' => 'transcription'],
]);
```

Le symbole `blank` existe dans le sprite du starter. Le contenu éditorial peut
provenir de l’appelant ou d’ACF, mais le composant ne le récupère pas lui-même.

## Payload

| Clé | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `label` | `scalar\|Stringable` | `''` | Libellé fermé, obligatoire |
| `label_open` | `scalar\|Stringable` | `''` | Libellé ouvert, obligatoire |
| `content` | `scalar\|Stringable` | `''` | HTML éditorial, obligatoire |
| `close_label` | `scalar\|Stringable` | `''` | Libellé du bouton de fin de panneau |
| `btn` | tableau associatif | `[]` | `classes` et `icon` du déclencheur |
| `classes` | `string\|array` | `''` | Classes supplémentaires de la racine |
| `attributes` | tableau | `[]` | Attributs supplémentaires de la racine |

Un payload positionnel est refusé. Un label, label ouvert ou contenu vide ne
produit aucun HTML. Le composant `text` filtre le HTML avec `wp_kses_post()`.
Les libellés, classes et attributs sont échappés à leur sortie.
Seules `btn.classes` et `btn.icon` sont transmises au bouton ; le composant
réserve son type, ses libellés et ses attributs de contrôle.
Le comportement avec `close_label` vide dépend du contrat de `btn-close`, qui
n’est pas encore présent : le PHP lui transmet actuellement le libellé vide.

## Rendu et interactions

La racine `.disclosure` porte `data-module="components/disclosure"` et
`data-context="@visible true"`. Le déclencheur `.disclosure__trigger` utilise
`aria-expanded` et `aria-controls`. Les identifiants du bouton et du panneau
sont générés par `component_id()`. Le panneau `.disclosure__panel` est fermé
avec `hidden` au rendu PHP.

Le JS alterne les deux libellés et anime la hauteur sur 400ms. Pendant la
fermeture, `inert` neutralise les liens ; `hidden` est appliqué en fin
d’animation. Les clics rapides inversent l’animation depuis la hauteur courante.
Avec `prefers-reduced-motion: reduce` ou sans Web Animations, le changement est
immédiat. Le bouton de fin de panneau rend le focus au déclencheur.
Les instances et leurs panneaux imbriqués restent indépendants.

Le nettoyage retire les listeners, annule l’animation et restaure les styles
inline : le panneau devient visible et le déclencheur est masqué. Une nouvelle
initialisation réaffiche le déclencheur. Avec `scripting: none`, le CSS affiche
le panneau et masque les boutons. Cela ne couvre pas une erreur d’import JS
sur un navigateur dont JavaScript reste activé.

## Styles et compilation

`disclosure.scss` déclare une grille avec un gap de 2rem, un panneau blanc, un
padding éditorial de 6rem et les styles de fermeture basés sur `--color-2`.
Le manifeste conserve `assets.css.loading: normal` : si ce CSS est importé
normalement, il rejoint `app.css`. Les fichiers sources doivent être compilés
avant de pouvoir être chargés ; il n’existe actuellement aucun import
`components/disclosure/disclosure` dans `assets/app.scss` du starter.

Le JS est déclaré `visible`, en accord avec le contexte d’hydratation du PHP.
Ne pas l’importer directement dans `app.js` en plus de `data-module`.

## Attributs réservés

`class`, `data-module`, `data-context`, `data-label` et `data-label-open` sont
réservés sur la racine. Le composant génère les attributs du bouton et du panneau.

## Dépendances et manifeste

`disclosure.json`, version `1.0.0`, déclare `btn`, `btn-close` et `text`, les
assets et les données de démonstration `defaults`. Ces valeurs n’activent pas le
composant globalement. `btn-close` doit être ajouté ou l’appel adapté avant de
pouvoir résoudre toutes les dépendances du catalogue.

## Vérification

`tests/browser.html` teste le contrôleur avec plusieurs balisages simulés,
l’imbrication, la conservation du focus et des icônes, et le nettoyage.
Résultat attendu : `body[data-disclosure-result="ok"]`. Ce test utilise ses
propres boutons ; il ne valide pas le rendu PHP ni les composants manquants.
