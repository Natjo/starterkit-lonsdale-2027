# Card `card-page`

Affiche un résultat de page ou le fallback d’un type de contenu ne possédant
pas de card dédiée.

## Appel

```php
card('page', [
    'post_id' => 123,
    'suptitle' => 'Page',
    'title' => 'À propos',
    'text' => '<p>Présentation facultative.</p>',
    'link' => [
        'url' => '/a-propos/',
        'title' => 'Voir la page',
    ],
]);
```

## Payload

| Clé | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `post_id` | `int` | aucun | Identifiant facultatif du contenu source |
| `suptitle` | `scalar\|Stringable` | `''` | Type de contenu affiché en surtitre |
| `title` | `scalar\|Stringable` | `''` | Titre obligatoire rendu en `h3` |
| `text` | `scalar\|Stringable` | `''` | Résumé éditorial facultatif |
| `link` | `array` | `[]` | URL, libellé et cible facultative |

Une card sans titre ne produit aucun HTML. Une URL absente remplace le lien par
un `<div>`. La cible `_blank` ajoute `rel="noopener noreferrer"`.

La page de recherche construit explicitement ce payload depuis WordPress. Les
enrichissements ACF propres à un CPT passent par le filtre
`theme_search_result_item` déclaré dans `inc/config/search.php`. La card ne lit
aucun groupe ACF implicitement.

## Dépendances

- `component('eyebrow', [...])` ;
- `component('title', [...])` ;
- `component('text', [...])`.

## Contribution ACF

Le manifeste Forge et le groupe **Card - page** exposent les mêmes champs,
dans cet ordre : `suptitle`, `title`, `text`, `link`. Ils sont regroupés sous
`card` dans ACF. `suptitle` et `title` sont des textes, `text` est un WYSIWYG
Basic et `link` retourne un tableau ACF.

Le préparateur commun lit ces valeurs. Sans surtitre, le libellé du type de
contenu sert de repli ; sans titre ou texte, le titre WordPress et l’extrait
restent disponibles. Sans lien contribué, le permalien est utilisé.
`type` n’est plus un argument éditorial de cette card.

Les nouvelles contributions disposent de valeurs de démonstration ; voir le
[contrat des valeurs par défaut](../README.md#contenu-de-démonstration).
