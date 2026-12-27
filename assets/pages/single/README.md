# Default single

Template WordPress `single.php`.

Affiche une fiche individuelle selon la hiérarchie des templates WordPress.

Hero déclaré : `page`.

Le template rend les strates ACF via le dispatcher partagé. Leur disponibilité
dépend des groupes de strates et de leurs règles de localisation.

Le contenu courant est initialisé avec `if (have_posts()) : the_post();` avant
le hero et les strates. Le titre est rendu par le hero ; le template n’ajoute
ni titre, ni contenu natif `the_content()`, ni enveloppe `article` supplémentaires.

## Forge

Le manifeste co-localisé déclare les dépendances utilisées par la génération.

Pour un Single configuré dans Forge, ce `single.php` est le prototype PHP copié.
Il n’a pas besoin de zones ou de commentaires réservés. Forge adapte les appels
littéraux `hero('page', ...)` et `dispatch_strates('strates')`, puis ajoute les
common choisis après `<main>` ou avant `</main>`. Les autres balises et
l’initialisation du contenu restent celles de ce fichier.

Conserver un seul main littéral. Les dépendances fixes ajoutées à cette base
se déclarent dans `single.json`. Modifier le prototype s’applique aux prochaines
créations ; cela ne réécrit pas les singles déjà installés sur les sites.
