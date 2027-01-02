# HT-R16 — Living Experience

**Verdict : CONDITIONAL.** La version tient en local dans Chromium. Elle n'est ni déployée ni qualifiée sur Fly ou Deepgram réels. **La version à soumettre reste HT-R13** (`a383698`), avec le package HT-R14, sauf si le propriétaire décide de déployer et de qualifier R16.

Base : HT-R15 `4605f83`. Branche : `review/ht-r16-living-experience`. Début : 1 janvier 2027 à 23 h 44 UTC (18 h 44 EST). Clôture officielle, vérifiée sur https://fly.io/hackmas/ : avant minuit PST le 1 janvier, soit 02 h 59 EST et 07 h 59 UTC le 2 janvier.

## Différences observées entre R15 et R16

| Moment | R15 (vu dans Chromium) | R16 |
|---|---|---|
| Approbation | Petite pièce grise sans texte ; « Sewn on » | La pièce porte le nom de la situation, se coud au fil rouge ; la carte de Nana Rose gagne la ligne approuvée, avec toute sa portée |
| Suite immédiate | Bouton « Next » vers une autre question | « Practise it now » ouvre la pièce qu'on vient de coudre |
| Réversibilité | Seulement le retrait de toute l'étoffe | « Take it back » retire une pièce ; la question redevient ouverte ; l'enregistrement est supprimé |
| Progression | « 1 approved extra situations » | Légende chiffrée : carrés appris, changés depuis le premier récit, en attente ; pièces approuvées et apprises |
| Erreur | Nouvel essai sans explication | « You missed this one last time, so it's back » |
| Voix | Personnage annoncé fictif | La voix est aussi annoncée comme synthétique |

Aucune croissance simulée : la pièce, la ligne sur la carte et les compteurs sont lus dans l'état de l'application. Les seize carrés ne changent pas quand une pièce est cousue.

Preuves : [`r16/R15-vs-R16.mp4`](r16/R15-vs-R16.mp4) (côte à côte, même parcours), [`r15-sewn-desktop.jpg`](r16/r15-sewn-desktop.jpg), [`r16-sewn-desktop.jpg`](r16/r16-sewn-desktop.jpg), [`r16-sewn-phone.jpg`](r16/r16-sewn-phone.jpg), [`r16-practised-desktop.jpg`](r16/r16-practised-desktop.jpg). Ce sont des enregistrements **locaux**, sans son. Dans ces parcours, « by the scheduled job » vient d'une commande `cron --scheduled` lancée à la main sur la machine de test : ce n'est **pas** une preuve d'exécution planifiée sur Fly.

## Tests
- Python produit et HTTP : 67/67. Solveur : 5/5.
- Navigateur : 15/15 scénarios (R13 et R15), dont tailles d'écran, clavier, doubles clics et rotation.
- Parcours R16 : contribution, approbation, retrait, nouvelle approbation, exercice, erreur, rechargement, situation voisine refusée (« a wok »), au clavier seul, en 1280×720 et 390×844.

```sh
python3 -m unittest discover -s tests
(cd experiments && python3 -m unittest test_engine)
node tests/e2e/r11.js
```

## Revues indépendantes (agents IA isolés, ni humains ni jury)

**Qualité visuelle et compréhension**, à partir des seules captures, avant les dernières corrections : compréhension **6/10**, visuel **7/10** (bureau environ 7,5 ; téléphone environ 6). Le meilleur moment est « She never said. I won't guess. ». Notes non réévaluées après correction.

**Sûreté technique**, à partir du code : 8 défauts reproduits, tous corrigés ensuite. Le plus grave : « Practise it now » pouvait ouvrir une autre pièce. Les autres : pièce retirée restant affichée ou annoncée, ligne absente de la carte ou trop générale, compteurs faux, enregistrement conservé. Pas de contournement d'autorité ni d'injection trouvé. Les correctifs sont couverts en partie par les tests ; ils n'ont **pas** été relus par un second agent.

## Ce qui reste faible
- Téléphone : plusieurs boutons passent sous le pli sans signe qu'on peut défiler (formulaire de contribution, « Take it back »). Les carrés sont petits.
- L'agent reste discret : R16 n'ajoute presque rien à sa présence.
- La présence de Nana Rose repose sur la carte et la voix existante.
- Fly Sprites et Deepgram restent à peu près invisibles dans l'interface : un juge les découvrira par la vidéo et le texte.
- L'auteur reste ambigu : en démo, la même personne écrit la réponse et l'apprend. L'écran le dit, le juge l'a quand même relevé.
- L'application ne vérifie pas que les mots du contributeur concordent avec l'action choisie.
- Une pièce devenue « historique » après une correction n'a pas de bouton « Take it back ».

## Non vérifié
Sprite réel, exécution planifiée Fly, Deepgram réel, microphone, Firefox, Safari, téléphone physique, lecteur d'écran, utilisateurs réels. Lire avec le code R13 une base écrite par R15 ou R16 n'a pas été testé : faire un checkpoint avant tout essai.

## Pour passer à READY
1. Checkpoint du Sprite, déploiement privé de la révision exacte, retour à R13 prêt.
2. Refaire sur le Sprite : contribution vocale, approbation, exécution planifiée, retour, rechargement.
3. Vérifier sur un vrai téléphone.

Si cela n'est pas fait largement avant 02 h 59 EST, soumettre R13.

Rien n'a été fusionné, déployé, publié ni soumis. Aucun appel payant.
