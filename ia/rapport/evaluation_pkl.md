# Évaluation de modele_peau.pkl (symptomes-pkl-1.0)

Généré par `ia/entrainer_pkl.py`. **Ce modèle ne regarde pas la photo.**

Données : 1641 lésions, 1240 patients (`Docs/metadata.csv`).

## Comparaison (validation croisée par patient, hors test)

| Modèle | AUC cancer | Exactitude équilibrée (6 classes) |
|---|---|---|
| SVM (RBF) | 0.864 | 49.2 % |
| Régression logistique | 0.840 | 59.6 % |
| Ensemble (4 modèles) | 0.834 | 58.1 % |
| Gradient boosting | 0.830 | 55.0 % |
| Extra Trees | 0.827 | 56.2 % |
| Forêt aléatoire | 0.815 | 55.0 % |

## Test final : SVM (RBF), 329 lésions de patients jamais vus

- AUC cancer : 0.899 (intervalle à 95 % : 0.866 à 0.931)
- AUC sur les 258 lésions aux réponses complètes : 0.938
- Cancers repérés : 95.3 % (142 sur 149)
- Non-cancers écartés : 52.2 %
- Diagnostic exact parmi 6 : 68.7 %
- Exactitude équilibrée : 49.1 %

Lignes : vrai diagnostic. Colonnes : prédiction.

| | ACK | BCC | MEL | NEV | SCC | SEK |
|---|---|---|---|---|---|---|
| **ACK** | 94 | 11 | 0 | 3 | 0 | 2 |
| **BCC** | 9 | 98 | 0 | 1 | 2 | 5 |
| **MEL** | 0 | 0 | 2 | 1 | 0 | 3 |
| **NEV** | 5 | 4 | 2 | 23 | 0 | 2 |
| **SCC** | 7 | 17 | 0 | 2 | 0 | 2 |
| **SEK** | 8 | 9 | 1 | 5 | 2 | 9 |

## Colonnes exclues volontairement

`smoke`, `drink`, `background_father`, `background_mother`, `pesticide`, `gender`, `skin_cancer_history`, `cancer_history`, `has_piped_water`, `has_sewage_system`, `fitspatrick`, `diameter_1`, `diameter_2`.

Elles ne sont remplies que pour les lésions biopsiées. Regarder seulement si elles sont remplies, sans
lire leur contenu, donne déjà une AUC de 0.842 : un score trompeur, sans rapport avec la maladie.
