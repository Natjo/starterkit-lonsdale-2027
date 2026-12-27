# Audit performance — scrollDriver

Date : 16 novembre 2026. Aucun code applicatif modifié pendant l'audit.

## Périmètre et méthode

Lecture de `scrollDriver.js`, de `textAnimated`, de leurs styles et du callback
d'arrivée de la navigation dans `front-page.js`.

Deux tests dans Chrome headless 157, viewport 1440 × 900, sans throttling CPU :

1. Moteur isolé, servi en module ES depuis sa source actuelle. Des sections de
   900 px espacées de 1800 px, plage `[0, 0]`, callback écrivant `--p` via
   `style.var`. Les signaux `onScroll` sont injectés directement pour compter
   précisément les événements et les flush. Pas de Lenis dans ce test.
2. Fixture de la homepage Andera utilisant le template PHP courant, des helpers
   de rendu minimaux, les assets compilés disponibles et Lenis. Le scroll est
   piloté sur 60 frames via `lenis.scrollTo(..., { immediate: true, force: true })`.
   Ce protocole mesure les callbacks, pas l'inertie d'un vrai trackpad.

Le domaine local ayant servi un autre thème lors de l'audit précédent, les
mesures sont isolées de sa configuration et de sa base WordPress. Aucun build,
arrêt du watcher ou changement de configuration n'a été nécessaire ici.

Instrumentation temporaire dans le navigateur : flush, callbacks de sections,
écritures `setProperty`, lectures des getters offsetTop/offsetParent/clientHeight,
appels `getBoundingClientRect`, et métriques Chrome DevTools Protocol.
Les mesures CDP concernent toute la page de test. Durées cumulées, pas par frame ;
petit échantillon sans conclusion sur FPS, GPU ou mobile réel.

## Moteur isolé

| Scénario | Flush | Callbacks update | Écritures CSS | Lectures offset/hauteur | Recalculs style | Layouts |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Repos, 700 ms | 0 | 0 | 0 | 0 | 0 | 0 |
| 100 signaux avant la même frame | 1 | 1 | 1 | 0 | 1 | 0 |
| 60 frames, une section proche sur 24 | 60 | 60 | 59 | 0 | 59 | 0 |
| 60 frames, aucune section proche | 60 | 0 | 0 | 0 | 0 | 0 |
| 100 frames à position identique | 100 | 99 | 1 | 0 | 1 | 1 |
| Inscription de 100 sections par scrollAnimation | 2 | 101 | 100 | 500 | 101 | 1 |
| 100 add, puis enable | 2 | 101 | 100 | 500 | 2 | 1 |
| 100 événements resize avant la même frame | 1 | 100 | 0 | 500 | 0 | 0 |
| 60 signaux après retrait de la dernière section | 0 | 0 | 0 | 0 | 0 | 0 |

Le test à position identique inclut le retour du scroll natif à zéro et la
notification IntersectionObserver correspondante : les 99 callbacks et l'unique
écriture ne représentent pas une animation changeant 100 fois. Le layout unique
est associé à cette remise en place, pas une boucle de layouts par frame.

Les deux inscriptions de 100 sections incluent un état initial pour chacune,
puis une mise à jour IO de la section proche. Les 500 lectures de dimensions
comptent les getters sur la chaîne offsetParent : ce ne sont pas 500 layouts.

Temps JS CDP cumulés : environ 4,6 ms sur les 60 frames avec progression,
1,5 ms sur les 60 frames sans section active, 3,9 ms sur les 100 frames à
position identique. Ces valeurs incluent l'injection et l'instrumentation.

Après le dernier retrait, `_enabled` vaut false et aucun flush n'est exécuté.

## Consommateurs de la homepage

| Scénario | Lectures rect | Lectures clientHeight | Écritures CSS | Recalculs style | Layouts | Temps style cumulé | Temps JS cumulé |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Repos initial | 0 | 0 | 0 | 0 | 0 | 0 ms | 0,19 ms |
| Révélation texte, 60 frames | 0 | 0 | 59 | 59 | 0 | 36,58 ms | 8,97 ms |
| Arrivée navigation, 60 frames | 59 | 59 | 121 | 133 | 0 | 19,63 ms | 14,60 ms |
| 250 ms après l'arrivée | 0 | 0 | 0 | 11 | 0 | 1,23 ms | 0,38 ms |

La fixture contient 48 caractères splittés. L'opacité CSS de la navigation a
encore une transition en cours dans la dernière fenêtre ; cela explique que
le navigateur recalcule du style sans nouvelles écritures JS.

Ces chiffres incluent Lenis, les autres modules de la fixture et les transitions
CSS. Ils ne permettent pas d'attribuer chaque recalcul au seul scrollDriver.

## Constats et priorités

### P2 — Inscription unitaire : mesures et callbacks entrelacés

`scrollAnimation().resume()` active immédiatement le driver. Pour les sections
suivantes, `add()` appelle `_measure()` puis `_update()` avant de mesurer la
section suivante. Un callback écrivant des styles peut donc invalider le style
avant la prochaine lecture offset/clientHeight.

La comparaison à 100 sections montre 101 recalculs de style contre 2 avec des
`add()` groupés suivis de `enable()`, à nombre de mesures égal. Pas de cascade
de layouts observée avec le callback d'opacité de ce test ; un callback modifiant
les dimensions pourrait produire un coût différent.

Recommandation : possibilité de grouper les inscriptions et de séparer la phase
de mesure de la phase d'application initiale. Avec les deux animations actuellement
utilisées sur la homepage, ce coût reste faible ; éviter de changer leur rendu
initial pour gagner une frame sans vérifier les flashes à l'affichage.

### P2 — Le callback d'arrivée de nav effectue des mesures évitables

`front-page.js`, dans `initNavigation`, relit `root.clientHeight` puis le
rectangle de la section à chaque update. Les écritures des items de la frame
précédente et les callbacks des autres sections peuvent rendre ces lectures
plus coûteuses. Le test observe 59 lectures de chaque type sur 60 frames.

Recommandation : mettre en cache le ratio de hauteur avec invalidation sur resize
ou changement de dimensions, et calculer le passage au sticky à partir de bornes
fiables. Conserver la protection contre l'arrondi de `_percent` qui avait empêché
l'activation des steps. Regrouper les lectures communes avant les écritures des
consommateurs plutôt que modifier tout le moteur uniquement pour ce callback.

### P3 — RAF sans section active et positions répétées

`onScroll()` planifie systématiquement un RAF quand le driver est activé.
Il ne vérifie ni l'absence de sections proches, ni une position identique.
Le Set évite bien les callbacks hors écran, mais pas le flush vide : 60 signaux
sur 60 frames sans section proche produisent encore 60 flush.

Les callbacks de sections sont aussi rappelés à position identique : le cache
`style.var` évite les écritures DOM répétées, pas le calcul JS du consommateur.
Le coût observé est petit sur cette page ; il devient pertinent sur de longs
scrolls où les animations enregistrées sont toutes hors écran.

Recommandation : toujours mémoriser le dernier scrollY, mais ne planifier un RAF
vide que si une mesure, un refresh ou une mise à jour forcée l'exige. Une entrée
IntersectionObserver doit réappliquer l'état même sans nouveau mouvement.
Ne pas dédupliquer uniquement sur le pourcentage arrondi : une entrée/sortie,
un resize et un refresh peuvent nécessiter une mise à jour au même scrollY.

### P3 — stagger avec tableaux recrée sa préparation

Le chemin DOM racine de `stagger()` possède un cache. Le chemin Array/NodeList
fait `Array.from` et recrée son état à chaque appel, y compris la préparation
des racines et du dénominateur. Les écritures sont dédupliquées, mais pas ces
allocations et parcours. Aucun consommateur actuel ne prend ce chemin.

Recommandation : conserver la racine DOM pour les appels par frame ; prévoir
une préparation réutilisable seulement si un usage avec tableaux le justifie.

### P3 — will-change ne correspond plus à l'effet du texte

Le CSS de `textAnimated` annonce translate, scale et opacity sur les caractères,
alors que l'effet actuel anime uniquement leur couleur. Ce hint n'aide pas cette
animation de couleur et pourrait augmenter le coût de composition dans certains
usages où le titre porte `.viewed`.

Sur la homepage, le trigger est la section : la classe `.viewed` n'est pas portée
par le titre, donc ce hint n'est pas appliqué comme dans le mode par défaut du
module. Aucun coût GPU ni nombre de layers n'a été mesuré : ne pas affirmer que
chaque caractère crée une layer.

Recommandation : supprimer ce hint inutile ou le réserver à un effet qui anime
réellement des propriétés de composition.

## Points satisfaisants

- Singleton, un bridge Lenis et un RAF partagés ; les rafales d'événements sont fusionnées.
- Les dimensions sont mises en cache dans les sections : aucune lecture de
  géométrie du moteur sur le chemin de progression courant.
- IntersectionObserver limite les callbacks aux sections proches.
- `style.var` déduplique déjà les écritures, et `stagger` écrit la progression
  sur une racine plutôt que sur chacun des caractères pendant le scroll.
- `resize` regroupe les mesures, puis applique les callbacks après toutes les mesures.
- `refresh` sépare également mesures et mises à jour.
- Le dernier remove désactive les listeners et annule le RAF.
- Les caches WeakMap/WeakSet ne constituent pas à eux seuls une fuite ; les
  sections restent référencées tant qu'elles ne sont pas retirées. Toujours
  conserver le nettoyage des propriétaires. Aucun profil heap de longue durée
  n'a été effectué ici.

## Ordre recommandé

1. Optimiser le callback d'arrivée de nav sans réintroduire l'erreur de seuil.
2. Éviter les flush vides et les mises à jour de position inchangée, en préservant
   les mises à jour forcées, les entrées IO et les états de sortie.
3. Ajouter un chemin d'inscription groupée si le nombre d'animations augmente.
4. Retirer les hints CSS inutiles et reprofiler sur appareil réel.

Le moteur actuel n'appelle pas une réécriture globale. Aucun code applicatif
n'a été modifié dans le cadre de cet audit.

## Optimisations appliquées après l'audit

Changements :

- `onScroll` mémorise la dernière position mais n'alloue pas de RAF sans section
  proche ; les positions identiques ne replanifient pas de frame ;
- les sections peuvent être actualisées de force à l'entrée/sortie IO, au resize,
  au refresh et à la reprise, même à position inchangée ;
- `driver.batch(callback)` groupe les inscriptions synchrones, mesure toutes
  les nouvelles sections puis applique leurs états, sans retard d'affichage ;
- le callback d'arrivée de nav utilise les nouvelles coordonnées publiques
  en lecture seule du driver, sans relire clientHeight ou getBoundingClientRect ;
- retrait du will-change inutilisé dans textAnimated.

### Nouvelle mesure du moteur isolé

Même protocole, source courante, Chrome 157 en 1440 × 900.

| Scénario | Avant : flush / callbacks | Après : flush / callbacks |
| --- | --- | --- |
| Repos | 0 / 0 | 0 / 0 |
| 100 signaux même frame | 1 / 1 | 1 / 1 |
| 60 signaux avec progression | 60 / 60 | 59 / 59 |
| 60 signaux sans section proche | 60 / 0 | 0 / 0 |
| 100 positions identiques, avec remise en place native et IO | 100 / 99 | 1 / 1 |
| 100 resize groupés | 1 / 100 | 1 / 100 |
| Après retrait de la dernière section | 0 / 0 | 0 / 0 |

Les 59 flush avec progression correspondent aux 59 positions nouvelles : la
première des 60 injections répétait la dernière position du scénario précédent.
Le flush conservé dans le test à positions identiques est nécessaire pour la
remise en place/réentrée de la section.

Le mode unitaire conserve ses 101 recalculs de style pour 100 inscriptions ;
l'appel groupé `driver.batch(() => scrollAnimation(...))` n'en produit que 2,
comme `add` puis `enable` auparavant. Le bénéfice d'initialisation dépend donc
de l'usage explicite de batch, pas d'un regroupement asynchrone automatique.

### Nouvelle mesure de la homepage

Sur les 60 frames d'arrivée de nav : **0 lecture de rect et 0 lecture de
clientHeight**, contre 59 de chaque précédemment. Les 121 écritures CSS et
133 recalculs de style sont conservés : l'effet visuel et ses transitions
continuent de nécessiter le travail de rendu. Temps JS CDP cumulé observé :
7,97 ms ; temps style : 10,87 ms. Cette petite capture ne permet pas une
conclusion générale sur les temps CPU ou FPS.

La révélation du texte conserve 59 écritures CSS, 0 lecture géométrique et
0 recalcul de layout sur 60 frames. Les fenêtres de repos restent sans écriture
DOM du driver ; les transitions CSS peuvent encore travailler après le dernier scroll.

### Validation

- build production et inventaire SHA-256 : OK ;
- `node --test tests/scroll-driver-contract.mjs` : 3 tests passent ;
- couverts : coalescence, sorties et réentrées IO, position mémorisée hors écran,
  refresh au même scrollY, 100 resize groupés, pause/reprise, bridge Lenis,
  batches imbriqués, inscription avec driver déjà actif, suppression et
  remplacement d'une inscription, destruction et nettoyage ;
- régression Chrome sur fixture : arrivée et délai au scroll, nav par gestes et
  scrollbar, slider texte/image, cards dans les deux sens, header et aperçu ;
- mesure de centrage : écart de 0,013 px et aperçu suivant de 50,026 px.

Le chemin stagger avec Array/NodeList reste inchangé : aucun consommateur
actuel ne le justifie et le README recommande la racine DOM mise en cache.
