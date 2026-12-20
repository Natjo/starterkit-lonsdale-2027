# Common `prefooter`

Affiche le titre, le texte éditorial et les réseaux sociaux du préfooter global.
La version avec formulaire est la variante
[`prefooter-newsletter`](../prefooter-newsletter/README.md).

## Appel

```php
common('prefooter');
```

À appeler explicitement dans les templates souhaités, sans payload éditorial.
Il n’est pas affiché par défaut sur la page d’accueil.

## Données WordPress

Lit le groupe ACF `prefooter` dans les options globales (`Options > Prefooter`).

| Champ | Rôle |
| --- | --- |
| `title` | Titre |
| `text` | Texte éditorial riche |
| `socials` | Répéteur des réseaux et de leurs URL |

Les champs newsletter ne sont pas lus par ce common. Aucun HTML n’est produit
si le titre, le texte et la liste des réseaux sont vides.

## Dépendances

- Composants `title`, `text` et `socials` ;
- `assets/common/prefooter/prefooter.scss`, intégré à `app.css`.

### Classes à l’appel

```php
common('prefooter', ['classes' => 'ma-classe']);
```

`classes` accepte aussi un tableau. Les classes de la racine sont conservées,
nettoyées et dédupliquées. Ce réglage ne remplace pas les données WordPress.
