"""Prédit avec ia/modeles/modele_peau.pkl. Exemple :

    python ia/predire.py --age 68 --region BACK --grew --changed

N'ouvrir que des fichiers .pkl de confiance : un .pkl peut exécuter du code à l'ouverture.
"""

import argparse

import joblib
import numpy as np
import pandas as pd
from asalama_ia.donnees import RACINE, SYMPTOMES, preparer

REGIONS = ["ABDOMEN", "ARM", "BACK", "CHEST", "EAR", "FACE", "FOOT", "FOREARM", "HAND", "LIP", "NECK", "NOSE",
           "SCALP", "THIGH"]


def predire(paquet: dict, lignes: list[dict]) -> list[dict]:
    X = preparer(pd.DataFrame(lignes))[paquet["variables"]]
    classes = paquet["modele"].classes_
    resultats = []
    for p in paquet["modele"].predict_proba(X):
        cancer = float(p[np.isin(classes, paquet["cancers"])].sum())
        resultats.append(
            {
                "suspicion": cancer >= paquet["seuil_cancer"],
                "score_cancer": round(cancer, 3),
                "scores": {str(classes[i]): round(float(p[i]), 3) for i in p.argsort()[::-1]},
            }
        )
    return resultats


if __name__ == "__main__":
    a = argparse.ArgumentParser(description="Tri d'une lésion d'après l'âge, la région et les symptômes (sans photo)")
    a.add_argument("--age", type=int, required=True)
    a.add_argument("--region", choices=REGIONS, required=True)
    for s in SYMPTOMES:
        a.add_argument(f"--{s}", action="store_true")
    paquet = joblib.load(RACINE / "ia/modeles/modele_peau.pkl")
    r = predire(paquet, [vars(a.parse_args())])[0]
    print("Suspicion :", "OUI, avis dermatologique rapide" if r["suspicion"] else "non")
    print(f"Score cancer : {r['score_cancer']} (seuil {paquet['seuil_cancer']:.3f})")
    print("Scores :", r["scores"])
