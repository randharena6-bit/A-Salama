# Évaluation du modèle symptomes-1.0

Généré par `ia/entrainer.py`. Données : `Docs/metadata.csv` (PAD-UFES-20, Brésil).

**Le modèle n'analyse pas la photo.** Il utilise l'âge, la zone et six symptômes.

- 1641 lésions, 1240 patients, validation croisée par patient
- AUC cancer / non-cancer : 0.854
- Cancers non écartés (suspicion ou relecture) : 95 %
- Lésions bénignes ou précancéreuses écartées : 44 %

| Diagnostic | Lésions | Sans suspicion | Relecture humaine | Suspicion |
|---|---|---|---|---|
| ACK | 550 | 48 % | 37 % | 15 % |
| BCC | 574 | 5 % | 25 % | 70 % |
| MEL | 30 | 7 % | 27 % | 67 % |
| NEV | 182 | 62 % | 27 % | 11 % |
| SCC | 136 | 4 % | 31 % | 65 % |
| SEK | 169 | 12 % | 65 % | 22 % |

## Limites

- Phototypes connus pour 1037 lésions : I-II 727, III-IV 300, V-VI 10. Performance inconnue sur les peaux foncées.
- Aucune éruption, infection ou plaie récente dans les données : ces demandes vont en relecture humaine.
- Un seul site, des patients déjà adressés à un dermatologue. Pas de test sur un autre site,
  exigé par le cahier des charges avant tout usage réel.
