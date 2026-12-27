# Strates du thème

Les strates sont les sections de page du thème. Elles assemblent des
composants, des cards et, si nécessaire, un module JavaScript.

Pour modifier une strate, lire ce README puis son README local lorsqu’il
existe.

## Appel

```php
strate('text', [
    'title' => 'Titre de la section',
    'text' => '<p>Contenu éditorial.</p>',
]);
```

Le premier argument correspond au suffixe du fichier :

```text
strate('text', [...])
→ template-parts/strates/strate-text.php
→ assets/strates/strate-text/strate-text.scss
→ assets/strates/strate-text/strate-text.js
```

Ne pas inclure le préfixe `strate-` dans l’appel.

Le dispatcher accepte uniquement les lettres, chiffres, tirets et underscores.
Un nom vide ou contenant un segment de chemin est ignoré.

Le second argument est un tableau associatif. `strate()` enregistre les assets,
place ce tableau dans `template_args`, puis charge le template. La strate le
récupère avec :

```php
$args = get_template_args();
```

Le précédent `template_args` est restauré après le rendu. Une strate peut donc
appeler un autre template sans écraser le contexte de son parent.

## Strates ACF

Les strates éditoriales proviennent du flexible content ACF `strates`,
disponible sur la page d'accueil et les contenus du CPT `news`.
`template-parts/utils/dispatch-strates.php` :

1. récupère les champs de la page avec `theme_get_fields()` ;
2. parcourt `strates` ;
3. lit `acf_fc_layout` ;
4. transmet tout le tableau du layout à `strate()`.

Le nom du layout ACF doit correspondre exactement au suffixe du fichier :

```text
acf_fc_layout = text-image
template       = strate-text-image.php
appel          = strate('text-image', $strate)
```

Le dispatcher ignore les entrées invalides et les layouts sans nom.
Le dispatcher accepte encore les anciens noms `text_image`, `text_animated`
et `content-columns` si ces valeurs lui parviennent. Le thème normalise aussi les anciennes valeurs
du champ flexible `strates` avant le chargement ACF : les sous-champs existants
de `text_image` restent accessibles sans migration manuelle de la base.
Il en va de même pour `content-columns`, renommé `columns-content`.

### Ajouter un layout ACF

1. Définir d’abord son payload et ses champs dans le README local.
2. Repérer dans `acf-json/` le champ `flexible_content` nommé `strates`.
3. Ajouter le layout dans `layouts` avec des clés `layout_*` et `field_*`
   uniques et stables.
4. Faire correspondre exactement le nom du layout au suffixe de la strate et
   les noms des champs aux clés lues dans `$args`.
5. Choisir explicitement les formats de retour attendus par le template :
   identifiant pour une image ou un fichier WordPress, valeur pour un choix.
6. Pour les options communes, ajouter un onglet **Options** puis cloner le
   groupe **Strates - Options** en affichage `seamless`, sans préfixer les noms.
7. Mettre à jour la valeur `modified`, valider le JSON et vérifier que
   WordPress charge le nouveau layout.

Ne pas renommer une clé de layout ou de champ déjà utilisée sans prévoir la
migration des contenus enregistrés. Ne pas recopier les champs du groupe
**Strates - Options** dans chaque layout : utiliser son clone.

## Groupes de strates dans Forge

Le catalogue `assets/strate-groups/` fournit des modèles de contenus flexibles
avec leur sélection ordonnée de strates et leurs règles de localisation.
Voir le [README des groupes](../strate-groups/README.md).

Pour un site généré avec des groupes explicites, Forge crée une définition ACF
source par strate. Les layouts des contenus flexibles clonent ces définitions
sans préfixer les noms. Chaque flexible conserve le nom `strates` : les appels
`strate()` et le dispatcher existant gardent leur contrat. Les groupes doivent
avoir des règles qui ne se chevauchent pas.

## Options communes

La plupart des strates configurables utilisent :

```php
<section <?= options('strate strate-example', $args) ?>>
```

`options()` lit la clé ACF `options` et génère les classes ou l’identifiant de
la section.

Structure reconnue :

```php
'options' => [
    'name' => 'Notre équipe',
    'container' => 'sm',
    'margin' => [
        'top' => 'lg',
        'bottom' => 'sm',
    ],
    'background' => [
        'hasbackground' => true,
        'color' => 'color-2',
        'padding' => [
            'top' => 'lg',
            'bottom' => 'lg',
        ],
    ],
],
```

Effets principaux :

| Clé | Résultat |
| --- | --- |
| `name` | Attribut `id` normalisé |
| `container` | Classe `ctr-{valeur}` |
| `margin.top` | Classe `mt-{valeur}` |
| `margin.bottom` | Classe `mb-{valeur}` ; avec `options`, une valeur vide produit `mb-0` |
| `background.color` | Classe `bg-{valeur}` si le fond est actif |
| `background.padding` | Classes `pt-{valeur}` et `pb-{valeur}` |

Les valeurs `md` correspondent au comportement CSS par défaut et ne génèrent
pas certaines classes utilitaires.

Par exemple, `name => 'Notre équipe'` produit `id="notre-equipe"`. Une valeur
vide ne produit aucun attribut `id`.

Le groupe ACF **Strates - Options** expose les valeurs réellement disponibles :

| Réglage | Valeurs |
| --- | --- |
| Conteneur | défaut, `sm`, `fluid`, `full` |
| Marge haute | aucune, `sm`, `md`, `lg` |
| Marge basse | `0`, `sm`, `md`, `lg` ; défaut `md` |
| Couleur de fond | `color-1`, `color-2`, `color-3` |
| Padding haut | `0`, `xs`, `sm`, `md`, `lg` ; défaut `md` |
| Padding bas | `0`, `sm`, `md`, `lg` ; défaut `md` |

La couleur et les paddings sont affichés seulement lorsque l’arrière-plan est
activé. Les valeurs par défaut correspondent au CSS de `.strate` afin que
l’ajout du groupe ne modifie pas les espacements existants.

## Grille de layout : `full`, `fluid`, `ctr` et `ctr-sm`

Chaque `.strate` utilise la grille globale :

```scss
.strate {
    display: grid;
    grid-template-columns: var(--layout);
    --ctr: ctr;

    > * {
        grid-column: var(--ctr);
    }
}
```

Par défaut, les enfants directs d’une strate occupent donc `ctr`.

### Rails disponibles

| Rail | Zone occupée |
| --- | --- |
| `full` | Toute la largeur de la fenêtre, jusqu’aux bords |
| `fluid` | Largeur disponible moins les gouttières extérieures |
| `ctr` | Conteneur principal, limité par `--ctr-width: 135rem` |
| `ctr-sm` | Conteneur plus étroit que `ctr` sur grand écran |
| `center` | Rail central interne de la grille ; actuellement sans classe utilitaire et non utilisé par les strates |

Les gouttières extérieures viennent de `--ctr-offset` :

- `1.6rem` sous `768px` ;
- `6rem` à partir de `768px`.

Sous `768px`, `fluid`, `ctr`, `ctr-sm` et `center` partagent la même zone
intérieure. `full` reste le seul rail allant jusqu’aux bords de la fenêtre.

### Classes de conteneur sur la strate

La clé `options.container` produit une classe `ctr-{valeur}`. Les classes
réellement disponibles sont :

| Valeur ACF | Classe produite | Effet |
| --- | --- | --- |
| absente | aucune | La strate conserve son défaut `ctr` |
| `fluid` | `ctr-fluid` | Force `--ctr: fluid` |
| `full` | `ctr-full` | Force `--ctr: full` |
| `sm` | `ctr-sm` | Force `--ctr: ctr-sm` à partir de `1025px`; reste `ctr` en dessous |

Il n’existe pas actuellement de classe `.ctr-ctr`. Pour placer une zone sur le
rail `ctr`, le SCSS de la strate doit utiliser explicitement :

```scss
.strate-example {
    .strate-content {
        grid-column: ctr;
    }
}
```

### Mélanger plusieurs largeurs dans une strate

Si tous les enfants utilisent la même largeur, laisser `.strate-content` comme
enfant direct et choisir son rail :

```scss
.strate-example .strate-content {
    grid-column: ctr;
}
```

Si une même strate contient des zones de largeurs différentes, son conteneur
doit couvrir `full` et réutiliser la grille parente avec `subgrid` :

```scss
.strate-example {
    .strate-content {
        display: grid;
        grid-template-columns: subgrid;
        grid-column: full;
        min-width: 0;
    }

    .strate-header {
        grid-column: ctr;
    }

    .media-full {
        grid-column: full;
    }

    .content-fluid {
        grid-column: fluid;
    }
}
```

Cette structure permet par exemple de garder un titre dans `ctr` tout en
affichant un marquee bord à bord dans `full`. Ajouter `min-width: 0` sur les
conteneurs de grille qui hébergent un slider, un marquee ou un média large afin
d’éviter un débordement intrinsèque.

## Squelette d’une strate configurable

```php
<?php
$args = get_template_args();
?>

<section <?= options('strate strate-example', $args) ?>>
    <div class="strate-content">
        <?php component('header', [
            'title' => $args['title'] ?? '',
            'text' => $args['text'] ?? '',
            'classes' => 'strate-header',
        ]); ?>

        <?php component('list', [
            'items' => $args['items'] ?? [],
            'card' => 'news',
        ]); ?>
    </div>
</section>
```

Règles :

- la strate possède la balise `<section>` et sa structure de layout ;
- les éléments réutilisables sont rendus avec `component()` ou `card()` ;
- transmettre des payloads explicites plutôt que le tableau complet lorsque
  les clés attendues diffèrent ;
- filtrer et normaliser les options propres à la strate ;
- laisser chaque composant gérer son échappement ;
- fournir les libellés variables depuis la strate ou l’appelant, sans ajouter
  de clés de traduction dans les composants ;
- documenter le payload public dans un README local.

## Strate statique

Une strate de démonstration peut être entièrement statique :

```php
strate('text-animated');
```

Elle doit indiquer dans son README qu’elle ignore les arguments transmis. Une
strate éditoriale destinée à ACF doit rester configurable.

## Hydratation et propriété du JavaScript

Une seule couche doit posséder l’interactivité.

Si la strate ne fait qu’afficher un composant autonome, le composant peut
conserver son hydratation.

Si la strate pilote le cycle de vie du composant, elle désactive son hydratation
et porte elle-même le module :

```php
<section
    <?= options('strate strate-marquee', $args) ?>
    data-module="strates/strate-marquee"
    data-context="@visible true">
    <div class="strate-content">
        <?php component('marquee', [
            'items' => $args['items'] ?? [],
            'hydrate' => false,
        ]); ?>
    </div>
</section>
```

Le JavaScript délègue alors le cycle de vie au composant :

```js
import initMarquee from '@components/marquee/marquee';

export default function initStrateMarquee(root) {
    const element = root.querySelector(':scope > .strate-content > .marquee');
    if (!element) return;
    return initMarquee(element);
}
```

Pour un module suspendable hors écran, retourner `destroy`, `pause` et `resume`.
Le chargeur d’hydratation appelle automatiquement ces méthodes.

Une strate qui initialise plusieurs modules peut retourner directement leurs
lifecycles :

```js
export default function initStrateExample(root) {
    return [
        initAnimation(root),
        initSlider(root),
        initOtherModule(root),
    ];
}
```

Chaque entrée peut être une fonction de nettoyage, un objet lifecycle partiel
ou `undefined`. L'hydrateur appelle les `pause()` et `resume()` disponibles et
les `destroy()` dans l'ordre inverse. Un module qui travaille continuellement
doit fournir à la fois `pause()` et `resume()`.

## Fichiers et assets

Structure complète :

```text
template-parts/strates/strate-<nom>.php
assets/strates/strate-<nom>/README.md
assets/strates/strate-<nom>/strate-<nom>.scss
assets/strates/strate-<nom>/strate-<nom>.js
```

Le PHP est obligatoire. Le README, le SCSS et le JavaScript dépendent du
comportement de la strate. Les imports SCSS actifs sont déclarés dans
`assets/app.scss`.

## Strates disponibles

| Strate | État actuel |
| --- | --- |
| `accordion` | Assemble le composant `accordion` |
| `columns-content` | Affiche une à trois colonnes éditoriales |
| `intro` | Texte éditorial d’introduction |
| `keynumbers` | Assemble une liste de `card-keynumber` |
| `logos` | Affiche une grille statique de logos |
| `marquee` | Assemble et pilote `marquee` |
| `media` | Permet de choisir entre image et vidéo dans une même strate |
| `image` | Affiche uniquement une image |
| `video` | Affiche uniquement une vidéo, avec poster facultatif |
| `pushes` | Sélection de contenus existants, dans l’ordre choisi |
| `pushes-auto` | Remontée automatique des derniers contenus d’un CPT |
| `pushes-more` | Remontée automatique avec chargement progressif « Voir plus » |
| `pushes-slider` | Remontée automatique dans un carrousel |
| `slider-images` | Slider d’images saisies dans le BO |
| `slider-cards` | Slider de cards éditoriales saisies dans le BO |
| `quote` | Assemble le composant `quote` |
| `snap` | Parcourt des sections éditoriales configurées par repeater |
| `steps` | Affiche des étapes numérotées |
| `text` | Assemble `title` et `text` |
| `text-animated` | Strate statique de démonstration, pilotée par `textAnimated` |
| `text-image` | Assemble `title`, `text` et `picture` |

Ne pas considérer un template vide comme une strate terminée. Avant de
l’utiliser, vérifier son PHP et son README local.

## Documentation locale

Créer un README local dès qu’une strate possède un payload, des options, des
champs ACF ou une hydratation spécifiques. Il doit contenir :

- un exemple d’appel ;
- le tableau des clés, types et valeurs par défaut ;
- les noms de champs ACF ;
- les composants et cards assemblés ;
- le propriétaire de l’hydratation ;
- les cas produisant une strate vide ;
- les limites connues.

Le README local est la source de vérité de la strate. Une IA doit le lire avant
de modifier son template ou ses assets.

Les payloads positionnels non vides sont ignorés. Un template de strate absent
ne charge aucun asset ; il émet un diagnostic lorsque `WP_DEBUG` est actif.

## Contrôles de régression

- `php web/wp-content/themes/starterkit-lonsdale-2027/tests/components-contract.php` ;
- `node tests/strates-hydration-browser-contract.mjs` (Chrome installé) ;
- contrat WordPress, sans création de contenu en base :

```sh
docker compose -f .docker/docker-compose.yml run --rm --no-deps -T \
  -v "$PWD/tests:/tmp/starter-tests:ro" wordpress \
  wp --allow-root eval-file /tmp/starter-tests/strates-wordpress-contract.php
```

## Version du catalogue

Le champ `version` du manifeste `{nom}/{nom}.json` indique la version de
l’élément affichée dans Forge et ses Design systems. Le suivi commence à
`"1.0.0"` ; incrémenter cette valeur lors des prochaines évolutions.
Elle est indépendante de `schemaVersion`, qui décrit le format du manifeste.
Sans version déclarée, l’élément reste compatible et affiche « Version non renseignée ».

### Choisir les options disponibles dans Forge

Le panneau **Options** de chaque définition de strate permet de conserver
uniquement les groupes utiles à sa contribution : conteneur, marges et fond.
Seul le premier niveau est sélectionnable ; les enfants sont activés ou retirés
avec leur groupe (haut/bas pour les marges, couleur et paddings pour le fond). Forge lit le groupe canonique ACF `options`, puis adapte
la copie de la strate sans modifier le groupe source partagé du starter.
La sélection est portée par ses champs ACF : le même schéma sert à la contribution
Forge et au BO du site généré, y compris avec les groupes de strates par clones.
Aucune option n’est retirée automatiquement des strates existantes.

### Ajouter un composant avec Forge

Le bloc **Components** de Forge permet d’ajouter un composant à une strate et
à ses dépendances. Forge insère son appel avant le `</section>` racine dans le
PHP du site généré, sans modifier le starter d’origine. Les marqueurs et les
références `forgeAddedComponents` / `forgeComponentCalls` du manifeste empêchent
les doublons et protègent les appels modifiés manuellement. Une section racine
unique et fermée est nécessaire ; les templates ambigus restent à adapter à la main.

Les champs éditoriaux du composant s’ajoutent séparément avec son modèle ACF.
Le payload généré suit ce modèle, ou transmet `$args` en l’absence de modèle.
Les composants déjà présents dans le template restent inchangés.

### Strates sans contribution ACF

Dans Forge, désactiver **Disponible dans ACF** conserve les fichiers PHP et les
assets de la strate, mais l’exclut des layouts ACF et des choix de contribution.
La propriété facultative `"acf": false` de son manifeste définit le même choix
pour le catalogue. En son absence, ACF reste activé.

Une strate sans ACF se rend normalement avec `strate('nom', $args)` depuis un
template PHP. Les composants et leurs dépendances restent installés ; aucune
page ni aucun layout éditorial ne sont créés pour cette strate. Son mode ne peut
pas être désactivé tant qu’une page contribuée ou un groupe de strates l’utilise.

### Modifier un ID dans Forge avant création

En Build, l’ID peut être saisi à la création ou modifié dans la définition d’une
strate. Add/Save refusent les ID vides, mal formés, déjà utilisés ou réservés par
un autre renommage du projet. Le nom reste indépendant d’un ID saisi manuellement.

Save met à jour les références dans les pages et les groupes. À la génération,
Forge conserve la source du catalogue, produit les fichiers/classes sous le
nouvel ID et réécrit les appels PHP littéraux `strate('ancien-id', ...)` ainsi que
les dépendances `strates` des manifestes générés. Les contenus contribués sont
conservés. Les appels dynamiques restent à adapter dans le PHP. Les anciens ID
sont suivis dans `previousSlugs` du blueprint pour cette génération.

En Manage, l’ID installé reste verrouillé : le renommage doit aussi migrer les
métadonnées et contributions WordPress et n’est pas réalisé par cette édition.

Le rendu d’un groupe flexible depuis une page utilise `dispatch_strates('strates')`.
Forge peut remplacer l’argument par l’ID du groupe choisi pour le template ;
voir le contrat du helper dans `inc/front/README-front.md`.
