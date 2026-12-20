# Header minimaliste

```php
common('header-nav-minimal');
```

## Structure et données

Logo et bouton Menu sur desktop comme sur mobile. Le menu reste dans un
panneau plein écran à toutes les largeurs.

- `menu-header` : navigation principale, premier niveau uniquement.
- Pas de recherche dans cette variante.
- Le même mécanisme de panneau s'applique à toutes les largeurs ; le breakpoint
  CSS mobile n'intervient pas dans cette variante.

Le nom et l'URL du site viennent de WordPress, le logo du symbole `logo`.
Le common accepte seulement le réglage `classes` et ne lit aucun champ ACF.
Les menus sont rendus avec le walker nettoyant les classes et IDs WordPress.

## Interaction

Le bouton ouvre le panneau avec `aria-expanded`, place le focus sur son premier
élément interactif et garde Tab/Maj+Tab dans la navigation. Échap ferme le panneau
et rend le focus au bouton. Les liens ferment aussi le panneau.
La navigation fermée est `inert`. Un panneau vide reçoit lui-même le focus.
Les animations respectent `prefers-reduced-motion` et le scroll interne utilise
`data-lenis-prevent`. Le header reste fixe, comme le header classique.

## Forge et assets

Le manifeste déclare `variantOf: "header-nav"`. Forge affiche cette version dans
le sélecteur du header et ajoute ses menus et composants. À la génération, ses
fichiers et sélecteurs sont renommés en `header-nav`. Un seul header par page.

SCSS critique et JS global dans `assets/app.scss` et `assets/app.js`. Aucun
`data-module` supplémentaire : ne pas initialiser deux fois la navigation.
Les fichiers sont indépendants des autres variantes pour rester adaptables
une fois copiés dans un site. Aucun moteur de configuration n'est nécessaire.

## Vérifications

```sh
php web/wp-content/themes/starterkit-lonsdale-2027/tests/header-variants-contract.php
node web/wp-content/themes/starterkit-lonsdale-2027/tests/header-nav-mobile-focus-contract.mjs
```

### Classes à l’appel

```php
common('header-nav-minimal', ['classes' => 'ma-classe']);
```

`classes` accepte aussi un tableau. Les classes de la racine sont conservées,
nettoyées et dédupliquées. Ce réglage ne remplace pas les données WordPress.
