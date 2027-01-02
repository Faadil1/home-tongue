# Dernier contrôle avant envoi — HT-R13 (`a383698`)

**Verdict : prêt à envoyer dès que trois actions du propriétaire sont faites** : URL publique, post, formulaire.
**Clôture : 2 janvier 2027, 02 h 59 EST (07 h 59 UTC).** Viser un envoi avant 00 h 00 EST.

## Vérifié le 2 janvier vers 00 h 20 UTC, sans accès au Sprite
| Contrôle | Résultat |
|---|---|
| Règles officielles (https://fly.io/hackmas/) | Code, démo, description courte, Sprite, au moins un connecteur, post taguant @flydotio, envoi avant minuit PST |
| Code de l'application sur cette branche | Identique à `a383698` |
| Tests sur `a383698` | 55/55 Python, 5/5 solveur, tous les scénarios navigateur |
| CI de `a383698` | Verte |
| Dépôt et branche, sans connexion | HTTP 200 |
| Post | 276 caractères |
| Démo de secours | 89 s, locale, muette, étiquetée « LOCAL CAPTURE » |
| Accès anonyme au site, vérifié à 00 h 26 UTC | **Privé** : `/` et `/health` redirigent (302) vers la connexion Sprites |

## Preuves anciennes, fournies par le propriétaire (non revérifiées aujourd'hui)
Révision déployée `a383698`, schéma 5, checkpoint `v1`, deux exécutions planifiées confirmées, aucun doublon, Fly 0,02 $ sur 0,75 $, voix en cache. Voir [les preuves](../HT-R14-LIVE-EVIDENCE.md).

## À faire par le propriétaire, dans cet ordre
Depuis un checkout de `a383698` ([commandes et retour arrière](PUBLIC-RELEASE.md)).

- [ ] **1. État et dépenses** (rien n'est modifié) : `scripts/status.sh`. Attendu : `url-auth` = `sprite`, révision `a383698…`, plafond 0,75 $. S'arrêter si la révision diffère.
- [ ] **2. Checkpoint** : `fly sprites checkpoint create -s home-tongue --comment "before submission, a383698"`
- [ ] **3. Exécution planifiée** (réveille le Sprite ; le visiteur doit avoir une étoffe) : ouvrir le site, coudre une correction, fermer l'onglet, puis `scripts/qualify-worker.sh start`, attendre 6 min, `scripts/qualify-worker.sh check`. Attendu : `CONFIRMED`. Filmer l'écran de retour (« by the scheduled job ») et le verdict. Jamais `automations run` ni `cron --scheduled` à la main.
- [ ] **4. Écoute Deepgram** dans le navigateur, son activé : « Hear Nana Rose » (environ 8 s), son souvenir (15 s), la phrase de fin (3 s). Sous le bouton : « A synthetic voice (Deepgram) ». La ligne `v1` existe en cache mais aucun bouton ne la joue : ne pas l'annoncer.
- [ ] **5. Cadence** : deux fois par jour, section 2 de PUBLIC-RELEASE.
- [ ] **6. URL publique** *(autorisation)* : `fly sprites config update home-tongue --url-auth public`
- [ ] **7. Visiteur anonyme** : section 4 de PUBLIC-RELEASE, sur téléphone, en fenêtre privée.
- [ ] **8. Post** *(autorisation)* : texte de [SUBMISSION.md](SUBMISSION.md), vidéo jointe, liens en réponse.
- [ ] **9. Formulaire** *(autorisation)* : https://docs.google.com/forms/d/e/1FAIpQLSfyfa0GMCBakU0rt54H54aFKYaVroS7R0yL96fNtbItREuRxg/viewform ; nom, courriel, courriel Fly, lien du post. Vérifier que le pays de résidence n'est pas exclu.
- [ ] **10. Surveiller** dépenses et crédit Deepgram jusqu'au 7 janvier. À 0,75 $, le site répond 503.

## Si le temps manque
Garder 1, 2, 6, 7, 8 et 9. La vidéo n'entre pas dans la note. La démo locale peut accompagner le post, à condition de la dire locale.

## Risque accepté
Le connecteur Deepgram est ouvert à tous les Sprites du compte : le restreindre avant d'en créer un autre.
