# Card `news`

Affiche une actualité avec exactement cinq champs éditoriaux : `date`, `title`,
`text`, `image`, `link`. Le manifeste Forge et le groupe ACF **Card - news**
exposent les mêmes champs, dans cet ordre, sous le groupe WordPress `card`.

## Utilisation

```php
card('news', [
    'date' => '22 juillet 2026',
    'datetime' => '2026-07-22',
    'title' => 'Titre de l’actualité',
    'text' => '<p>Résumé de l’actualité.</p>',
    'image' => 123,
    'link' => ['url' => '/actualites/titre/', 'title' => 'Lire l’actualité', 'target' => ''],
]);

card('news', 123); // Données du post et replis WordPress.
```

| Champ | Type ACF | Contrat PHP |
| --- | --- | --- |
| `date` | Date, retour `Y-m-d` | Date ISO ; `Ymd` et `d/m/Y` sont également reconnus |
| `title` | Texte | Titre du `h3.title-3` |
| `text` | WYSIWYG basique | Résumé HTML filtré |
| `image` | Image, retour ID | ID ou URL explicite ; repli sur l’image mise en avant pour un post |
| `link` | Lien, retour tableau | `url`, `title`, `target` |

La taille d’image est fixée à `large` dans le template de la card, au moment de
l’appel à `picture`. `image_size` ne fait plus partie du payload.
`datetime` est un argument PHP facultatif, sans champ ACF ni entrée dans les
champs du manifeste Forge. Pour un appel par ID, le préparateur fournit la date
machine du post ou de sa date de card normalisée. Un payload explicite peut
fournir `datetime` si nécessaire. La card ne transforme ni ne reformate `date` ;
le composant Date conserve sa validation habituelle du format machine.

Sans image, `assets/img/placeholder.svg` est affiché en `cover`, avec un texte
alternatif vide. Le champ responsive `images` n’est plus exposé ni consommé
comme payload News. Les autres cards gardent leurs propres contrats.

## Publications WordPress

Le préparateur commun lit `card.date`, `card.title`, `card.text`, `card.image`
et `card.link`, puis les éventuels mappings et les replis WordPress. Sans lien
contribué, le permalien est conservé. Le renderer transmet la date visible et le `datetime` préparé ; les surcharges
PHP explicites restent prioritaires.

```php
card('news', ['post_id' => 123, 'title' => 'Titre remplacé']);
```

Les posts absents, privés ou protégés ne sont pas rendus. Les tableaux vides,
positionnels et les IDs sous forme de chaîne sont refusés par `card()`.

## Lien et dépendances

`link.url` détermine si `.card-content` est un lien ou un `div`. Le libellé
n’est pas affiché ; `_blank` ajoute `rel="noopener noreferrer"`.
La card utilise les composants `picture`, `date`, `title` et `text`, ainsi que
les helpers de rendu communs. Les nouvelles contributions utilisent les défauts
du manifeste ; voir le [README des cards](../README.md#contenu-de-démonstration).

## Migration depuis la version 1

Le groupe ACF conserve son identifiant et la clé historique de `text`. Le groupe
`images` est remplacé par `image` ; les anciennes métadonnées ne sont pas effacées.
Les définitions déjà installées dans un projet ne sont pas écrasées par une simple
synchronisation du catalogue : leur mise à niveau reste une modification explicite.
Dans un WordPress existant, synchroniser le groupe ACF après mise à jour des
sources ; le marqueur `modified` du JSON signale cette nouvelle version.
