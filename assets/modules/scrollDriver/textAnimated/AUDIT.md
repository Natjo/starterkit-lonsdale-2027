# Audit de textAnimated

Date : 16 novembre 2026. Audit fonctionnel et performance, sans modification du code applicatif.

## Méthode

Lecture de textAnimated.js, de son SCSS, de splitText et de scrollAnimation.
Tests dans Chrome headless 157, viewport 1440 × 900, sans throttling CPU.

Fixture locale isolée : modules ES servis directement depuis les sources actuelles,
imports réécrits uniquement dans la réponse HTTP, CSS compilé existant, texte blanc
sur fond vert. La section de test mesure 1800 px, avec trigger sur la section et
plage [0, 100]. Pas de Lenis dans cette fixture : le scroll natif permet d'isoler
le module et le driver. Aucun fichier applicatif, watcher ou configuration modifié.

Les erreurs sont provoquées volontairement pour vérifier les chemins de nettoyage.
Les mesures ne constituent ni un profil heap de longue durée, ni un test GPU/mobile.

## P2 — Le changement de mouvement réduit n'est pas géré

Références : textAnimated.js:34, :44–45 et :48–52 ; textAnimated.scss, media query finale.

La préférence est vérifiée seulement à l'appel de textAnimated. Le lifecycle ne
s'abonne pas à son changement, et initialize ne la vérifie pas avant le split.
Le CSS réduit n'agit que sur le texte non splitté, via :not(:has(.char)).

Reproductions :

- après initialisation normale, activer prefers-reduced-motion puis scroller :
  les 46 caractères restent splittés, le driver conserve son inscription et
  --p continue de changer (0 vers 0,2593 dans le test) ;
- initialiser hors écran, activer le mouvement réduit, puis entrer dans le
  viewport : splitText crée tout de même 46 spans, mais scrollAnimation refuse
  l'inscription. Après destroy, ces 46 spans restent dans le DOM.

Au chargement avec mouvement réduit déjà actif, le comportement est correct :
0 span et 0 inscription.

Correction recommandée : gérer le changement de préférence, revérifier avant
le split et assurer un rollback indépendant de l'inscription au driver. Le CSS
doit aussi rendre tout le texte visible même s'il a déjà été splitté. Définir
explicitement si le retour à no-preference relance l'animation.

## P2 — Une erreur de callback pendant l'initialisation empêche le nettoyage

Références : textAnimated.js:15–17, :20–29, :44–45 et :84–89.

initialized passe à true avant que initTextAnimation retourne le lifecycle.
scrollAnimation peut exécuter son update initial synchroniquement ; si onProgress
lève une exception à ce moment, l'affectation à animation n'est pas terminée.
L'instance reste sans handle de nettoyage alors que le split et l'inscription
au driver ont déjà eu lieu.

Reproduction : onProgress qui lève une erreur, attendre l'entrée IO, puis destroy.
Résultat : 46 spans restants, 1 section enregistrée, driver toujours activé et
exceptions remontées dans le navigateur. La même situation peut survenir si
une option onProgress non appelable est passée.

Ce n'est pas une fuite de heap mesurée. C'est une inscription conservée après
le nettoyage du propriétaire, avec des références et potentiellement du travail
au scroll tant que le driver global n'est pas détruit.

Correction recommandée : valider le callback, isoler ses erreurs ou effectuer
un rollback complet en cas d'échec ; attribuer l'état initialized après succès.
La restauration du split ne doit pas dépendre uniquement du handle animation.
Vérifier aussi les exceptions provenant de l'initialisation partagée du driver.

## P2 — Trigger invalide : split conservé même après destroy

Références : textAnimated.js:8 et :20 ; scrollDriver.js, validation de scrollAnimation.

Le split a lieu avant la validation de la cible par scrollAnimation. Un trigger
invalide, par exemple {}, fait retourner undefined à scrollAnimation sans
exécuter le destroy personnalisé qui contient restore.

Reproduction : textAnimated(root, { trigger: {} }), puis destroy.
Résultat : 46 spans restants, aucune inscription au driver, DOM non restauré.
Le lifecycle ne peut pas réessayer car initialized est déjà true.

Correction recommandée : valider le trigger avant mutation du DOM et appeler
restore si scrollAnimation ne retourne aucun lifecycle. La même correction
couvre la préférence réduite devenue active entre l'attente IO et le split.

## Performance : coût JS maîtrisé, rendu proportionnel au texte

Mesures sur 60 frames de scroll natif, progression variable après initialisation :

| Taille du texte | Spans char | Spans word | Écritures CSS au scroll | Lectures rect | Layouts | Recalculs style | Temps style cumulé | Temps JS cumulé |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Titre court | 46 | 9 | 59 | 0 | 0 | 59 | 26,36 ms | 6,02 ms |
| Texte répété ×10 | 460 | 90 | 59 | 0 | 0 | 59 | 195,43 ms | 5,09 ms |

Une première capture indépendante donnait respectivement 26,79 et 200,57 ms de
recalcul de style : même tendance, sans en déduire un facteur universel.
Les durées sont cumulées sur la capture entière, pas par frame. Les compteurs
CDP couvrent la fixture et l'instrumentation, pas une attribution exclusive au module.

Le nombre d'écritures JS reste constant : une variable --p sur le titre. En
revanche, sa propagation fait recalculer les variables et la couleur de chaque
caractère. Une animation de couleur implique du rendu ; ce n'est pas une
animation transform/opacity exécutée entièrement sur le compositeur.

Le split lui-même a été chronométré séparément avec cinq passages à chaud :

- 46 caractères / 9 mots : 0,1 à 0,2 ms, médiane 0,1 ms ;
- 460 caractères / 90 mots : 0,6 à 1,6 ms, médiane 0,9 ms.

Ces valeurs excluent le premier chargement, les allocations initiales de
Intl.Segmenter et le coût complet de première mise en page. La résolution du
chronomètre et la taille de l'échantillon limitent leur précision.

Le DOM ajouté croît avec le nombre de caractères et de mots (55 spans pour le
titre court, 550 pour le texte long). Le chemin splitText conserve aussi ses
nœuds texte d'origine pour pouvoir les restaurer.

Recommandation : conserver cet effet pour des titres courts. Pour de longs
paragraphes ou de nombreuses sections, mesurer le coût de rendu sur mobile
avant d'étendre l'usage ; envisager un découpage par mot ou bloc si le résultat
visuel le permet. La priorité n'est pas une réécriture du split pour le titre actuel.

## Lifecycle normal vérifié

- lazy init : pas de split tant que le titre de test est hors écran ;
- initialisation : 46 chars, 9 words, 1 inscription ;
- pause : spans conservés, inscription retirée, driver désactivé s'il est vide ;
- resume : une seule inscription et aucun doublon de spans ;
- destroy idempotent après succès : 0 span, 0 inscription, texte et aria-label
  d'origine restaurés, variables générées supprimées ;
- un attribut style vide reste sur le titre, ce qui diffère du HTML initial
  octet pour octet mais ne constitue pas ici une régression visuelle ;
- aucune boucle RAF propre à textAnimated : le driver partagé pilote la progression.

La formule de couleur suit currentColor, donc n'est pas intrinsèquement limitée
au blanc ou aux fonds sombres. Le contraste de l'état à 25 % doit être évalué
selon les couleurs réelles ; il n'est pas garanti par le module.

## P3 — Documentation à réaligner

Le README contient encore plusieurs affirmations devenues inexactes :

- inclusion dans le bundle critique : la homepage actuelle importe le SCSS
  depuis front-page.scss, chargé en once ;
- plage non configurable : range est aujourd'hui une option ;
- IntersectionObserver requis : le code possède un fallback d'initialisation directe ;
- fallback reduced-motion supprimant will-change : ce hint a déjà été retiré ;
- --denom écrit à chaque frame : il est préparé et mis en cache, seul --p varie ;
- couleur blanche et fonds sombres : l'implémentation repose sur currentColor.

## Ordre recommandé

1. Rendre le nettoyage fiable indépendamment du succès d'initialisation.
2. Gérer la préférence de mouvement réduit pendant l'attente et après le split.
3. Valider trigger et onProgress avant mutation du DOM.
4. Conserver la progression O(1) en écritures JS et limiter la quantité de texte animé.
5. Mettre à jour le README et ajouter des tests de ces chemins d'erreur.

Aucune correction applicative n'a été réalisée pendant cet audit.

## Corrections appliquées après l'audit

Les trois constats P2 sont corrigés : validation du trigger avant split,
restauration indépendante de la réussite de l'inscription et gestion dynamique
de la préférence de mouvement. onProgress est validé et une exception ne fait
plus perdre le handle de nettoyage ; le callback fautif est désactivé après
signalement unique. Le chemin partagé scrollAnimation retire également une
inscription qui échoue pendant son callback initial synchrone.

Un lifecycle est maintenant retourné même avec la préférence réduite initiale,
pour permettre la reprise quand elle est désactivée. Il n'initialise pas le
split ni le scroll dans cet état. Le README a été réécrit pour ce contrat.

Les variables inline initiales --p, --denom et --softness sont restaurées ;
l'attribut style vide créé par le module est retiré. La progression normale
garde une écriture par frame et le split reste différé.

Validation :

- compilation production et inventaire des assets : OK ;
- 9 tests ciblés passent dans text-animated-contract et scroll-driver-contract ;
- Chrome, modules réels : split/pause/reprise/destroy, callback qui lève une
  erreur puis nettoyage, trigger invalide, mouvement réduit initial et dynamique,
  préférence changée pendant l'attente hors écran et pendant pause ;
- après nettoyage réussi ou erreur de callback : 0 span, 0 inscription, HTML
  du titre restauré ; aucun événement error non intercepté dans ces scénarios ;
- CSS réduit : opacité du texte restauré égale à 1 ;
- régression des animations de homepage vérifiée sur fixture séparée.

Le coût CSS des longs textes reste une limite intrinsèque de l'effet par caractère.
