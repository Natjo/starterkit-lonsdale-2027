# Default single

Template WordPress `single.php`.

Affiche une fiche individuelle selon la hiérarchie des templates WordPress.

Hero déclaré : `page`.

Le template rend les strates ACF via le dispatcher partagé. Leur disponibilité
dépend des groupes de strates et de leurs règles de localisation.

Le contenu natif WordPress est également rendu avec `the_content()`.

## Forge

Le manifeste co-localisé déclare les dépendances utilisées par la génération.
