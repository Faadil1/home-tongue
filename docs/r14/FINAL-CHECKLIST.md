# Dernier contrôle avant envoi — HT-R13 (`a383698`)

**Verdict : prêt à envoyer.** Le site est public et vérifié. Restent la cadence, le post et le formulaire, tous au propriétaire.
**Clôture : 2 janvier 2027, 02 h 59 EST (07 h 59 UTC).** Viser un envoi avant 00 h 00 EST.

**Lien du dépôt à coller : https://github.com/Faadil1/home-tongue**, valable une fois la version promue sur `main`. Sans promotion, utiliser https://github.com/Faadil1/home-tongue/tree/review/ht-r14-submission.

## Rapporté par le propriétaire le 2 janvier (Sprite réel)
Révision `a383698…` ; santé OK, schéma 5, mode `fixture` ; Fly 0,03 $ estimés sur 0,75 $ ; checkpoint `v2` créé ; URL publique ; Deepgram connecté, quatre narrations en cache, aucun caractère à payer pour elles ; six étoffes, aucun doublon ; deux reçus du worker sur R13 ; automatisations en pause.

## Vérifié le 2 janvier à 01 h 43 UTC, en visiteur anonyme (Chromium)
| Contrôle | Bureau 1280×720 | Téléphone émulé 390×844 |
|---|---|---|
| `/health` : révision `a383698…`, schéma 5 | OK | |
| Trois narrations lues jusqu'au bout : 8,00 s, 14,92 s, 3,04 s, libellé « A synthetic voice (Deepgram) » | OK | OK |
| Pratique, souvenir, pliage, point, fil tiré : « Four changed. Twelve didn't move. » | OK | OK |
| Situation inconnue (« a clay pot ») refusée | OK | OK |
| Rechargement : la correction est conservée | OK | OK |
| Erreurs JavaScript, réponses HTTP ≥ 400, débordement horizontal | Aucun | Aucun |

Ce contrôle a créé deux étoffes de visiteur (aucune étoffe existante modifiée). « Lue jusqu'au bout » mesure la lecture dans le navigateur ; ce n'est pas une écoute humaine. La quatrième ligne (`v1`) n'est jouée par aucun bouton. Non testés : Safari, Firefox, téléphone physique, lecteur d'écran, microphone.

## Restant à faire (propriétaire)
- [ ] **Écouter** une fois les trois voix sur un vrai téléphone.
- [ ] **Cadence** deux fois par jour, commandes dans [PUBLIC-RELEASE.md](PUBLIC-RELEASE.md#2-twice-daily-worker). La première exécution (11 h 17 UTC) tombe **après** la clôture.
- [ ] Facultatif, environ 7 min : exécution planifiée unique avant la cadence (`scripts/qualify-worker.sh start`, puis `check`).
- [ ] **Post** avec vidéo et `@flydotio` *(autorisation)* : [SUBMISSION.md](SUBMISSION.md).
- [ ] **Formulaire** *(autorisation)* : https://docs.google.com/forms/d/e/1FAIpQLSfyfa0GMCBakU0rt54H54aFKYaVroS7R0yL96fNtbItREuRxg/viewform ; vérifier que le pays de résidence n'est pas exclu.
- [ ] **Surveiller** dépense et crédit Deepgram jusqu'au 7 janvier ; à 0,75 $, le site répond 503.

Retour arrière (masquer le site) : `fly sprites config update home-tongue --url-auth sprite`

## Risque accepté
Le connecteur Deepgram est ouvert à tous les Sprites du compte : le restreindre avant d'en créer un autre.
