# Module textAnimated

Révèle progressivement la couleur des caractères d'un titre au scroll.
Utilise splitText pour les mots/graphèmes et le singleton ScrollDriver pour la
progression. Le JavaScript ne crée pas de boucle RAF propre.

## Utilisation

Le module cherche le premier descendant `.text-animated` de sa racine :

```html
<section class="example">
    <h2 class="text-animated">Un titre animé au scroll</h2>
</section>
```

```js
import textAnimated from "@modules/scrollDriver/textAnimated/textAnimated";

export default function initExample(root) {
    return textAnimated(root);
}
```

Importer le module dans le propriétaire hydraté (page, hero, strate ou composant).
L'hydrateur ne charge pas directement les chemins `modules/...`.

Le SCSS doit être chargé par le propriétaire. Pour la homepage actuelle, il
est importé dans `assets/pages/front-page/front-page.scss`, chargé en `once`.

## Options

```js
textAnimated(root, {
    trigger: root,
    range: [0, 100],
    onProgress(progress) {},
});
```

| Option | Défaut | Rôle |
| --- | --- | --- |
| trigger | Le titre | Élément mesuré par le driver |
| range | [85, 40] | Plage de progression du driver |
| onProgress | Aucun | Callback synchrone après mise à jour, valeur 0..1 |

La plage par défaut commence lorsque le haut du titre atteint 85 % du viewport
et se termine lorsque son bas atteint 40 %. Pour une section de 200vh et un
contenu sticky de 100vh, `trigger: root, range: [0, 100]` couvre le maintien sticky.

Un titre absent ou un trigger invalide retourne undefined, sans modifier le DOM.
Une valeur non appelable de onProgress est ignorée. Si ce callback lève une
exception, l'erreur est signalée une fois en console et le callback est désactivé
pour cette instance. L'animation et son nettoyage restent fonctionnels.

## Initialisation et mouvement réduit

Le split est différé jusqu'à l'entrée du titre dans une marge de 100px autour
du viewport. La préférence de mouvement est vérifiée avant cette mutation.

Une préférence réduite active, au chargement ou pendant la page :

- déconnecte l'observation d'entrée ;
- retire l'inscription au driver ;
- restaure le texte original et les variables inline d'origine ;
- laisse le texte entièrement visible via le CSS réduit.

Le retour à no-preference reprend l'observation et recrée l'animation à la
position de scroll courante, sauf si le propriétaire a appelé pause ou destroy.
Le lifecycle est donc retourné aussi quand le mouvement réduit est actif au
départ. Il conserve uniquement l'écoute de préférence ; aucun split ni listener
scroll du driver n'est démarré pour cette instance tant qu'elle reste réduite.

Le fallback CSS rend également les caractères visibles si le texte est encore
splitté lors du changement de préférence. Le mode réduit n'ajoute pas de RAF.

## Lifecycle

```js
const lifecycle = textAnimated(root);
lifecycle?.pause();
lifecycle?.resume();
lifecycle?.destroy();
```

- pause retire l'inscription et suspend l'observation ; un split existant reste
  en place pour éviter de reconstruire le DOM à chaque retour à l'écran ;
- resume reprend l'inscription ou l'observation si le mouvement est autorisé ;
- destroy est idempotent : retire l'observation, l'écoute de préférence et
  l'inscription, efface les styles générés puis restaure le split et aria-label ;
- les anciennes valeurs inline de --p, --denom et --softness sont conservées et
  restaurées ; un attribut style créé vide par le module est retiré ;
- le nettoyage du split est détenu directement par textAnimated et fonctionne
  même si scrollAnimation refuse l'inscription ou échoue à l'initialisation.

scrollAnimation retire aussi une inscription dont le callback initial lève une
erreur avant que son lifecycle soit retourné. Une erreur d'initialisation du
module est signalée en console après nettoyage. Une reprise explicite peut
réessayer si la cause transitoire a disparu.

## CSS et stabilité du texte

La progression --p est écrite sur le titre. Les caractères utilisent --i et
--denom pour calculer --progress. La douceur par défaut est --softness: 6.
La couleur est interpolée entre currentColor à 25 % et currentColor opaque ;
elle suit donc la couleur héritée et n'est pas limitée au blanc.

Avant le split, `:not(:has(.char))` affiche le titre à 25 % d'opacité pour éviter
un flash entièrement révélé. Sans JS, il reste dans cet état atténué : vérifier
le contraste sur les couleurs réelles. En mouvement réduit, l'opacité vaut 1.

Les spans restent inline, les mots utilisent white-space: nowrap ; cela évite
le changement de baseline dû aux inline-block. Aucun contain: paint ne coupe
les descendantes et aucun will-change par caractère n'est nécessaire à cet effet.

## Performance et limites

- une seule écriture de progression sur le titre par frame de scroll utile ;
- aucun split répété pendant une simple pause/reprise ;
- aucun RAF propre, dimensions et listeners partagés par ScrollDriver ;
- le DOM et les recalculs de couleur croissent avec le nombre de caractères :
  privilégier des titres courts plutôt que de longs paragraphes ;
- un seul titre par racine ; pas de redécoupage automatique si son contenu change ;
- douceur et couleur configurées en CSS, plage configurable en JS ;
- l'effet complet repose sur les APIs de ScrollDriver, dont IntersectionObserver.
  Si l'initialisation ne peut aboutir, le rollback restaure le texte ;
- après un changement de layout hors resize, appeler ScrollDriver().refresh().

Tests : `node --test tests/text-animated-contract.mjs tests/scroll-driver-contract.mjs`.
