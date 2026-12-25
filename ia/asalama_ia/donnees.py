"""Lecture et préparation de Docs/metadata.csv (PAD-UFES-20)."""

from pathlib import Path

import numpy as np
import pandas as pd

RACINE = Path(__file__).resolve().parents[2]
CSV = RACINE / "Docs/metadata.csv"
CANCERS = ["BCC", "MEL", "SCC"]
SYMPTOMES = ["itch", "grew", "hurt", "changed", "bleed", "elevation"]
VARIABLES = ["age", "region", *SYMPTOMES]

# Remplies seulement quand la lésion a été biopsiée, or tous les cancers l'ont été et presque aucune
# lésion bénigne : leur simple présence révèle le diagnostic. Ne jamais les donner au modèle.
COLONNES_FUITE = [
    "smoke", "drink", "background_father", "background_mother", "pesticide", "gender",
    "skin_cancer_history", "cancer_history", "has_piped_water", "has_sewage_system",
    "fitspatrick", "diameter_1", "diameter_2",
]


def preparer(brut: pd.DataFrame) -> pd.DataFrame:
    """Met des lignes brutes au format attendu par le modèle. Un symptôme inconnu devient manquant."""
    X = pd.DataFrame(index=brut.index)
    X["age"] = brut["age"].astype(float)
    X["region"] = brut["region"].astype(str).str.upper()
    for s in SYMPTOMES:
        X[s] = brut[s].astype(str).str.upper().map({"TRUE": 1.0, "FALSE": 0.0})
    return X


def tirer_inconnus(X: pd.DataFrame, graine: int = 0) -> pd.DataFrame:
    """Remplace chaque symptôme inconnu par un oui/non tiré au hasard, à la fréquence globale du symptôme.

    "Inconnu" est bien plus fréquent chez les cancers. Une moyenne (0,43) ou une catégorie à part
    resterait reconnaissable par un modèle à arbres et révélerait le diagnostic.
    """
    X, rng = X.copy(), np.random.default_rng(graine)
    for s in SYMPTOMES:
        vide = X[s].isna()
        X.loc[vide, s] = (rng.random(vide.sum()) < X[s].mean()).astype(float)
    return X


def charger() -> pd.DataFrame:
    """Une ligne par lésion : plusieurs photos d'une même lésion ne comptent qu'une fois."""
    return pd.read_csv(CSV).drop_duplicates("lesion_id").reset_index(drop=True)
