# Évaluation du modèle de l'application

Généré par `ia/exporter_app.py`. **La photo n'est pas analysée.** Validation croisée par patient,
1641 lésions, dont 740 cancers et 30 mélanomes.

| Modèle | AUC | Cancers non écartés | Mélanomes non écartés | Non-cancers écartés | Relecture humaine |
|---|---|---|---|---|---|
| Régression logistique | 0.854 | 95.0 % | 28 sur 30 | 44.0 % | 33.9 % |
| SVM (.pkl) | 0.876 | 94.3 % | 27 sur 30 | 48.1 % | 23.5 % |
| **Les deux, avis le plus prudent** | 0.878 | 97.6 % | 29 sur 30 | 38.1 % | 26.8 % |

Limites : voir `evaluation.md` (peaux foncées presque absentes, un seul site).
