# Composant `text`

Génère un bloc de contenu dans une balise `<div>`. Le HTML autorisé par
WordPress est conservé et la classe CSS `text` est toujours ajoutée.

Le composant fonctionne uniquement avec `component('text', [...])` et un
payload associatif.

## Utilisation

```php
component('text', [
    'text' => '<p>Texte de présentation.</p>',
    'classes' => 'intro',
    'attributes' => [
        'id' => 'introduction',
        'aria-label' => 'Introduction',
    ],
]);
```

## Payload

| Clé | Type | Défaut | Rôle |
| --- | --- | --- | --- |
| `text` | `scalar\|Stringable` | `''` | Contenu éditorial |
| `paragraph` | `bool` | `false` | Entoure explicitement le contenu d’un `<p>` |
| `classes` | `string\|array` | `''` | Classes ajoutées à `text` |
| `attributes` | `array` | `[]` | Attributs HTML supplémentaires |

Une valeur `text` vide, complexe ou composée uniquement d'espaces ne produit
aucun HTML. Les anciennes clés `intro`, `legend`, `content` et `description`
ne sont plus interprétées : elles doivent être mappées explicitement à l'appel.

```php
component('text', [
    'text' => $args['intro'] ?? '',
    'classes' => 'intro',
]);
```

## Règles de rendu

- la balise générée est toujours un `<div>` ;
- la classe structurelle `text` est toujours présente ;
- le contenu passe par `wp_kses_post()` ;
- aucun paragraphe n'est ajouté par défaut, même pour du texte brut ;
- `paragraph => true` entoure explicitement le contenu nettoyé de `<p>…</p>` ;
- utiliser cette option pour du texte brut ou du HTML inline (WYSIWYG light) ;
  ne pas l'activer si le contenu possède déjà des paragraphes ou autres blocs ;
- les retours à la ligne ne créent pas de paragraphes supplémentaires ;
- les classes sont nettoyées et dédupliquées ;
- les attributs sont validés et échappés ;
- `class` ne peut pas être remplacé via `attributes`.

## Exemple de sortie

```php
component('text', [
    'text' => '<p>Une information <strong>importante</strong>.</p>',
    'classes' => 'intro',
]);
```

Produit :

```html
<div class="text intro">
    <p>Une information <strong>importante</strong>.</p>
</div>
```

## Tableaux RTE

Avec la classe `rte`, les tableaux occupent toute la largeur disponible, avec
des bordures fusionnées de la couleur du texte, des cellules espacées et
alignées en haut à gauche, et des en-têtes en gras.

## Dépendances

- `component_classes()` ;
- `component_attributes()` ;
- `wp_kses_post()` ;
- `component_bool()`.

## Dépendance de l’éditeur WordPress

`.rte` et le format `.intro` sont définis dans `assets/components/text/text.scss`.
Le CSS du WYSIWYG importe ce fichier et est compilé pour chaque site : le
manifeste active donc `text` en permanence. Il n’existe pas de SCSS distinct
pour Intro. Forge conserve le composant `text` lors du nettoyage.

Le composant `intro` a été retiré. Pour une introduction éditoriale, utiliser
`component('text', ['text' => $text, 'classes' => 'intro'])`. La strate `intro`
et le format Intro du WYSIWYG restent disponibles.

## Paragraphe explicite

L'option `paragraph` vaut `false` par défaut. Le composant ne détecte pas
le type de contenu pour ajouter automatiquement des paragraphes.

Pour du texte brut ou un WYSIWYG light :

```php
component('text', [
    'text' => 'Une information <strong>importante</strong>.<br>La suite.',
    'paragraph' => true,
]);
```

Produit :

```html
<div class="text">
    <p>Une information <strong>importante</strong>.<br>La suite.</p>
</div>
```

Le WYSIWYG light du projet fournit du texte avec d'éventuelles balises
`<strong>` et `<br>`, sans paragraphes. Cette option permet donc d'en créer
un explicitement au rendu, sans modifier le contenu enregistré.

Pour du HTML contenant déjà des blocs, laisser l'option désactivée :

```php
component('text', [
    'text' => '<p>Premier paragraphe.</p><p>Second paragraphe.</p>',
]);
```

L'option entoure tout le contenu d'un unique `<p>` ; elle ne remplace pas
`wpautop()`, ne découpe pas les retours à la ligne et ne corrige pas des
paragraphes imbriqués. Le contenu reste nettoyé par `wp_kses_post()`.

## Modèle de champs ACF pour Forge

Le manifeste propose le champ **Texte** (`text`) dans
« Ajouter les champs d’un composant ». C’est un modèle éditorial copié et
modifiable ; il ne crée pas de groupe ACF global. Dans une strate Forge, son
insertion ajoute aussi la dépendance au composant.

```php
component('text', ['text' => $args['text'] ?? '']);
```

Le champ utilise un WYSIWYG Full avec paragraphes.
