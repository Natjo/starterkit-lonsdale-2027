# Flexible

Modèle sélectionnable `template-flexible.php` pour une page éditoriale composée
librement avec les strates ACF du champ `strates`.

Le template affiche le hero `flexible`, puis les strates dans leur ordre de
contribution. Il ne fournit ni sidebar ni navigation par ancres et ne possède
pas de CSS ou de JavaScript de page propre.

Le rendu des sections utilise `dispatch_strates('strates')`. Forge peut affecter
un autre groupe au modèle et remplacer cet argument lors de la création.
