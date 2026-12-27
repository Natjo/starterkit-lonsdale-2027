# Module `gestureObserver`

Détecte une intention verticale et transmet `1` (bas) ou `-1` (haut) à `onStep`.
Utilitaire sans dépendance, sans CSS et sans activation automatique dans le starter.
Le consommateur décide de l’action à effectuer ; le module ne déplace aucun contenu.

## Utilisation

```js
import gestureObserver from '@modules/gestureObserver/gestureObserver';

const gestures = gestureObserver({
    onStep: direction => goToStep(direction),
    threshold: 35,
    idle: 180,
    cooldown: 450,
});

// Activer uniquement pendant la navigation contrôlée de la section.
gestures.enable();
// Rendre ensuite la main au scroll normal.
gestures.disable();
// Au démontage du consommateur :
gestures.destroy();
```

Ce helper reçoit des options, pas un élément DOM : ne pas l’utiliser directement
avec `data-module="modules/gestureObserver"`. L’import appartient au module de
la section, qui active/désactive le contrôleur et appelle `destroy()` à sa destruction.
Pour un consommateur suspendu par l’hydrateur, associer sa pause à `disable()` ;
ne réactiver au resume que si la section doit encore contrôler les gestes.
Le manifeste déclare du JS `eager` pour son import explicite par le consommateur.
L’import seul ne crée aucun listener.

## Options

| Option | Défaut | Rôle |
| --- | --- | --- |
| `onStep` | Obligatoire | Callback recevant `1` ou `-1` |
| `threshold` | `35` | Distance verticale cumulée avant déclenchement, en pixels |
| `idle` | `180` | Silence en ms avant réarmement de la molette |
| `cooldown` | `450` | Délai en ms avant un nouveau geste détecté pendant l’inertie |

`threshold` et `idle` doivent être des nombres finis strictement positifs ;
`cooldown` doit être fini et positif ou nul. Les options invalides lèvent une
exception avant l’installation des listeners.

## Comportement

- Désactivé au départ. `enable()` est idempotent et absorbe le geste d’entrée.
- Molette : normalisation des deltas pixel, ligne (`16 px`) et page (hauteur viewport).
- Trackpad : une traîne décroissante ne redéclenche pas. Après `cooldown`, une
  inversion ou une nette accélération peut signaler une nouvelle intention.
- Tactile : une étape par swipe vertical, jusqu’au prochain `touchstart`.
  Les gestes à plusieurs doigts, leur fin et leur annulation effacent le point de départ.
- Clavier : flèches haut/bas, PageUp/PageDown, espace et Maj+espace ; répétitions ignorées.
- Gestes horizontaux, zoom Ctrl+molette et raccourcis avec Alt/Ctrl/Meta ignorés.
  Les éléments interactifs et éditables sont exclus du traitement clavier.

Les événements verticaux sont interceptés globalement sur `window`, en capture,
avant leur propagation aux zones de scroll. Un seul contrôleur doit être actif
à la fois. Ne pas l’activer sur toute une page ordinaire ou sur un formulaire ;
le consommateur doit gérer les zones imbriquées et les limites de sa section.
Les frontières des gestes de trackpad restent heuristiques : vérifier le ressenti
avec une souris, un trackpad et un appareil tactile réels. Le consommateur prend
en charge les animations et `prefers-reduced-motion`.

## Nettoyage

Les listeners bloquants `wheel`/`touchmove` et le clavier existent uniquement
pendant l’activation. Les listeners tactiles passifs `touchstart`, `touchend`
et `touchcancel` restent présents jusqu’à `destroy()`, pour suivre un swipe
commencé avant l’activation de la section.
`disable()` annule le timer et remet l’état à zéro. `destroy()` retire tous les
listeners et timers ; `enable()` ne peut plus réactiver un contrôleur détruit.

## Vérification

```bash
node tests/gesture-observer-browser-contract.mjs
```

Le contrat navigateur couvre molette, inertie, normalisation des deltas,
clavier, tactile, activation/désactivation et destruction.
