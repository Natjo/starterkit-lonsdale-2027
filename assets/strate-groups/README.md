# Groupes de strates

Ces manifestes fournissent les modèles du catalogue Forge : Strates, Strates
Homepage et Strates Flexible. Ils n’activent aucun groupe dans le starter.

Chaque dossier porte le même nom que son manifeste et son `slug`. `name`
définit le libellé, `strates` une liste ordonnée de slugs, et `locations` les
règles ACF (ET dans une ligne, OU entre les lignes). Une liste `strates` vide
signifie que Forge préselectionne les strates déjà ajoutées au site lors de la
prévisualisation du modèle ; elle reste éditable avant Add.

La génération crée un groupe source indépendant par strate et un contenu
flexible par groupe. Les layouts clonent les sources en mode seamless, sans
préfixe, et conservent le nom `strates`. Le dispatch PHP existant reste utilisable.
Un seul groupe doit correspondre à une page ; Forge signale les conflits.
