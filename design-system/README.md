# Design System

Ce dossier contient le socle partagé du Design System, ses exemples et toutes
ses commandes. Il utilise les vrais composants, strates, heroes et assets du
starter, sans créer de page WordPress.

## Générer et publier le Design System

**Depuis la racine du starter, avec Docker démarré et les assets compilés :**

```bash
make -C design-system publish
```

Cette commande génère le Design System puis le pousse sur la branche
`design-sytem` définie dans `design-system/config.json`.

## Démonstrations

Les images de démonstration sont centralisées dans `assets/img/placeholders/`
du starter. Le Design System utilise leurs URLs compilées dans les assets du
thème ; aucune image d’exemple n’est stockée dans ce dossier.

Chaque card présente trois exemples de contenus de longueurs différentes dans
une grille dédiée, sans les wrappers de prévisualisation des composants.
Un curseur dans le titre ajuste chaque grille de 1 à 3 colonnes. Le manifeste
de la card peut définir `"designSystem": { "columns": 2 }` pour sa valeur initiale
(3 si absente ou invalide). Relancer `make docs` après modification.
Le nombre d’exemples visibles suit le nombre de colonnes sélectionné.
Les exemples restent fictifs et ne créent aucun contenu WordPress.

Les strates, heroes et la première card utilisent les mêmes valeurs initiales
que Forge : `default_value` des champs ACF, `default` des champs du manifeste
pour les cards, puis `defaults` du manifeste en priorité. Les listes sont
remplacées intégralement, sans conserver d’anciens éléments de démonstration.
Les marqueurs `__forgeStarterMediaPath` deviennent des URLs vers les mêmes
placeholders compilés ; Forge les importe dans la médiathèque à la création.
Les autres cards ne varient que le texte pour comparer les longueurs, sans
changer d’image. Le DS ne lit pas les contributions enregistrées des pages.
Relancer `make docs` puis publier pour mettre à jour le DS starter en ligne.

Pour définir les marges initiales d’un exemple de strate, ajouter à son manifeste :

```json
"designSystem": {
  "options": {
    "margin": { "top": "sm", "bottom": "0" }
  }
}
```

Valeurs : `top` accepte `""` (aucune), `sm`, `md`, `lg` ; `bottom` accepte
`"0"` (aucune), `sm`, `md`, `lg`. Chaque marge vaut `md` par défaut si elle
est absente ou invalide dans le manifeste. Relancer `make docs` pour actualiser les métadonnées.
Le rendu et les contrôles Options partagent ces valeurs ; Réinitialiser les
restaure. Ces réglages ne modifient pas les marges du site ni les défauts ACF.

Le fond s’étend jusqu’au début de `.st-components`, hors du header, avec un
réseau de particules sur Canvas, sans bibliothèque (65 points
maximum, 30 images/s). L’animation se suspend hors écran et quand l’onglet est
masqué ; elle reste fixe avec `prefers-reduced-motion`.

## Commandes

Depuis la racine du starter :

```sh
cd design-system
make help
```

| Commande depuis ce dossier | Action |
| --- | --- |
| `make docs` | Installer les dépendances et générer la documentation |
| `make watch` | Régénérer la documentation lors des changements de README ou manifestes |
| `make export URL=https://votre-starter.code` | Générer l’export dans `dist/`, sans le publier |
| `make publish` | Générer le DS et le publier dans le dépôt dédié sur `main` |
| `make test` | Tester les routes, les certificats locaux et la publication Git |

On peut aussi utiliser `make -C design-system publish` depuis la racine.
Les anciennes commandes racine (`make design-system`,
`make design-system-watch`, `make design-system-export`,
`make design-system-publish`) délèguent à ce Makefile.

## Développer le starter

Lancer Docker et le watcher CSS/JS habituels, puis `make watch` dans ce dossier.
Ouvrir `https://votre-starter.code/design-system/` : PHP au refresh, CSS/JS après
compilation par le watcher du starter. `make watch` surveille la documentation,
il ne démarre ni Docker ni le compilateur des assets du thème.

La route est virtuelle. Le thème charge `bootstrap.php` seulement avec
`ENV_LOCAL === true`. Docker monte ce dossier en lecture seule sous
`web/.forge/design-system`. Il n’y a aucun plugin à activer dans le BO.

## Publication dans le dépôt du starter

Modifier `config.json` dans ce dossier :

```json
{
  "repository": "git@github.com:Natjo/starterkit-lonsdale-2027.git",
  "branch": "design-sytem"
}
```

`make publish` utilise ces valeurs. L’URL peut être HTTPS ou SSH ; les accès Git
existants sont utilisés, sans stocker de mot de passe dans ce fichier. Le préfixe
GitHub Pages est déduit automatiquement du nom du dépôt. Pour un dépôt non vide,
une branche absente est créée avec un historique vide, sans copier les sources.

## Publier

```sh
# Depuis design-system/ :
make publish
# Ou pour préciser le site source :
make publish URL=https://votre-starter.code
```

Destination définie par `repository` et `branch` dans `config.json`.
Le domaine est automatiquement lu dans les `.env` du starter si URL est absent.
Le WordPress local doit être démarré et les assets compilés. Pour une publication
autonome, utiliser les assets de production du starter.

Le certificat `.docker/certs/{domaine}.crt` est reconnu automatiquement. HTTPS
reste vérifié, y compris le nom de domaine. Une CA supplémentaire peut être
indiquée avec `SSL_CERT_FILE`.

La publication utilise un checkout temporaire et les accès Git existants. Elle
conserve l’historique, le README distant et les réglages GitHub. Elle remplace
uniquement les rubriques et assets générés. Aucun commit si rien ne change,
aucun push forcé et aucun changement à l’index ou à l’historique du starter.
Une erreur interrompt la publication. Les tests utilisent un dépôt temporaire,
jamais GitHub.

GitHub Pages : **Settings → Pages → Deploy from a branch → design-sytem → /(root)**.
La publication ajoute `.nojekyll` et adapte les chemins au préfixe du dépôt,
avec des URLs comme `/starterkit-lonsdale-2027/styles/` ou `/starterkit-lonsdale-2027/components/`.

## Fichiers générés

- `docs/` : documentation HTML et métadonnées des sources.
- `dist/` : export HTML/CSS/JS/images prêt à publier.
- `node_modules/` : dépendances des commandes.

Ces dossiers sont ignorés par Git. Ne pas modifier `docs/` ou `dist/` à la main.
L’export ne contient ni la base ni les uploads privés. Les contrôles Common
utilisent des fragments HTML prérendus dans `common/previews.json` : les sélecteurs
et options du header et du footer restent interactifs sans serveur PHP. Les interactions côté
navigateur restent disponibles.

## Forge

Le bouton **DS Starter** ouvre directement le site publié sur GitHub Pages.
Il ne clone pas le dépôt et ne démarre aucun conteneur.

Pour le **DS du site**, Forge installe le même socle dans le dossier local
`web/.forge/design-system`, ignoré par Git et protégé contre l’accès HTTP direct.
Il utilise le WordPress existant : aucune page ni contenu de démonstration n’est
créé en base. Un ticket de 60 secondes à usage unique ouvre une session HttpOnly
d’une heure. Sans session, la route répond 404 ; elle est désactivée en production.
Fermer la popup n’arrête pas le site.

Le dossier source `design-system/` est exclu des sites générés. Les ressources
embarquées dans Forge servent d’instantané de compatibilité ; les sources de ce
dossier sont prioritaires lorsqu’elles sont disponibles dans le starter synchronisé.

Les sources restent sur la branche de développement du starter. La branche
`design-sytem` (orthographe volontaire) contient uniquement le DS généré.

Dans Heroes et Cards, la version du manifeste est intégrée au titre de section et alignée
à droite. Dans Strates, elle termine la toolbar, après les boutons Options/README,
et s’aligne tout à droite.

Les contrôles Options des strates lisent les champs `options` de chaque
définition ACF clonée dans les sites Forge (`group_forge_strate_definition_*`).
Seules les options réellement disponibles pour cette strate sont proposées.
Dans le starter, sans définition clonée, le groupe commun
`group_strates_options.json` reste la source. Une définition sans options
ne reprend pas les réglages globaux.

## Options propres à une strate

Le manifeste déclare explicitement les champs ACF à exposer et leur classe :

```json
"designSystem": {
  "controls": {
    "reverse": { "class": "reverse" },
    "center": { "class": "center" }
  }
}
```

La première version prend en charge les champs ACF `true_false`, y compris un
chemin de groupe tel que `layout.reverse`. Le libellé et le défaut sont lus
dans la définition ACF de la strate (clone Forge ou layout du starter) ; le
payload de démonstration garde la priorité pour la case initiale. Un champ
absent, un autre type ou une classe invalide est ignoré. Une même classe ne
peut être pilotée que par un contrôle. Les contrôles apparaissent avant les
options communes, dans « Options de la strate ».

Les changements basculent uniquement les classes déclarées. Ils ne modifient
ni les fichiers du site, ni les contributions ACF, ni les instances JavaScript
de l’exemple. Réinitialiser restaure les cases et les classes initiales, et les
réglages non exposés restent intacts. Une option nécessitant un nouveau HTML ou
une réhydratation n’est pas prise en charge par ce mécanisme de classes.

Régénérer la documentation (`make docs` ou « Mettre à jour » dans Forge) après
modification du manifeste. Vérifications :

```bash
php tests/design-system-strate-options-contract.php
node tests/design-system-strate-options-browser-contract.mjs
```

### Contrôle de l’export Common

L’export prérend séparément 32 configurations de navigation, 72 de footer,
3 de prefooter (masqué, standard, newsletter) et 2 de breadcrumb (masqué, visible).
Les requêtes sont limitées à quatre en parallèle. Le navigateur charge une fois
`common/previews.json`, puis réutilise le même remplacement de région et la même
hydratation que les aperçus PHP locaux. Le préfixe GitHub Pages est appliqué aux
liens contenus dans ces fragments lors de la publication.

Après un export, servir `dist/` avec un serveur HTTP local puis lancer
`DS_PREVIEW_URL=http://127.0.0.1:18764 node tests/design-system-common-preview-browser-contract.mjs`
depuis la racine du dépôt. Le contrat vérifie le clic sur le sélecteur, les
changements de navigation et footer, les options et l’isolation des CSS.

Les aperçus de header fournissent temporairement une action « Nous contacter »
et des liens secondaires « À propos / Contact » lorsque les menus WordPress
correspondants sont absents ou vides. Les menus renseignés restent prioritaires.
Ces exemples utilisent des filtres retirés après le rendu et ne créent aucune
donnée en base. L’export refuse un aperçu dont une option activée est absente.

Dans Common, les contrôles Header Nav précèdent l’article et les contrôles Footer
le suivent dans `.forge-common-main`. Un seul formulaire englobe ces deux groupes
et le contenu de démonstration ; les aperçus du header et du footer restent
à l’extérieur du formulaire pour que leurs recherches conservent leurs propres
formulaires. L’introduction ne contient plus ces contrôles.

### Prefooter et breadcrumb dans Common

Le breadcrumb est affiché sous le header ; son panneau avant l’article permet
l’affichage ou le masquage. Un parcours « Accueil / Design system / Common »
est fourni uniquement pour cette démonstration via `theme_breadcrumb_items`.
Le prefooter apparaît avant le footer, avec un sélecteur Aucun / Standard /
Newsletter après l’article. Ses contenus utilisent les options ACF existantes,
complétées par des exemples si les blocs sont vides ; le filtre de formatage
ACF est retiré après le rendu, sans écriture en base.
Les quatre zones utilisent des fragments indépendants en local et dans l’export
statique. Les formulaires newsletter du DS ne soumettent pas d’inscription.
