"""Entraîne le modèle de tri embarqué dans l'application, à partir de Docs/metadata.csv (PAD-UFES-20).

Le modèle utilise l'âge, la zone et les symptômes déclarés. IL NE REGARDE PAS LA PHOTO.
Dépendances : numpy, pandas, scikit-learn. Lancer depuis n'importe où : python ia/entrainer.py

Sorties : src/domain/modele-peau.json (poids lus par src/domain/analyse.ts)
          ia/rapport/evaluation.md    (performances sur des patients jamais vus)
"""

import json
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import StratifiedGroupKFold

RACINE = Path(__file__).resolve().parent.parent
VERSION = "symptomes-1.0"
CLASSES = ["ACK", "BCC", "MEL", "NEV", "SCC", "SEK"]
CANCERS = ["BCC", "MEL", "SCC"]
SYMPTOMES = {  # colonne du jeu de données -> champ de l'application
    "itch": "demange",
    "grew": "grandit",
    "hurt": "douloureux",
    "changed": "aChange",
    "bleed": "saigne",
    "elevation": "enRelief",
}
ZONES = {
    "TETE_COU": ["FACE", "SCALP", "NOSE", "EAR", "LIP", "NECK"],
    "BRAS_MAINS": ["ARM", "FOREARM", "HAND"],
    "TRONC": ["CHEST", "BACK", "ABDOMEN"],
    "JAMBES_PIEDS": ["THIGH", "FOOT"],
}
# Sous SEUIL : pas de suspicion. Au-dessus de 1 - SEUIL : suspicion. Entre les deux : relecture humaine.
SEUIL = 0.35  # = SEUIL_INCERTITUDE de src/domain/orientation.ts
SENSIBILITE_VISEE = 0.95
logit = lambda p: np.log(p / (1 - p))  # noqa: E731


def charger():
    d = pd.read_csv(RACINE / "Docs/metadata.csv").drop_duplicates("lesion_id").reset_index(drop=True)
    X = pd.DataFrame({"age": (d.age - 60) / 15})
    X["age2"] = X.age**2
    for zone, regions in ZONES.items():
        X[zone] = d.region.isin(regions).astype(float)
    for colonne, champ in SYMPTOMES.items():
        # "UNK" reste manquant : il dépend du diagnostic dans ces données, le compter comme "non" biaiserait.
        X[champ] = d[colonne].astype(str).str.upper().map({"TRUE": 1.0, "FALSE": 0.0})
    return d, X


def ajuster(X, y):
    moyennes = X.mean()
    m = LogisticRegression(max_iter=5000, class_weight="balanced").fit(X.fillna(moyennes), y)
    assert list(m.classes_) == CLASSES
    return m, moyennes


def suspicion(modele, X):
    """Logit de la probabilité cumulée des trois cancers."""
    m, moyennes = modele
    p = m.predict_proba(X.fillna(moyennes))[:, [CLASSES.index(c) for c in CANCERS]].sum(1)
    return logit(np.clip(p, 1e-6, 1 - 1e-6))


def plis(d, graine):
    return StratifiedGroupKFold(5, shuffle=True, random_state=graine).split(d, d.diagnostic, d.patient_id)


def calculer_decalage(d, X, graine=1):
    """Décalage prudent : au plus 5 % des cancers sous SEUIL, sur des patients hors entraînement."""
    s = np.empty(len(d))
    for a, t in plis(d, graine):
        s[t] = suspicion(ajuster(X.iloc[a], d.diagnostic.iloc[a]), X.iloc[t])
    cancers = s[d.diagnostic.isin(CANCERS)]
    return logit(SEUIL) - np.quantile(cancers, 1 - SENSIBILITE_VISEE)


def evaluer(d, X):
    """Validation croisée imbriquée : le décalage est choisi sans voir le pli de test."""
    brut, p = np.empty(len(d)), np.empty(len(d))
    for a, t in plis(d, 0):
        da, Xa = d.iloc[a].reset_index(drop=True), X.iloc[a].reset_index(drop=True)
        brut[t] = suspicion(ajuster(Xa, da.diagnostic), X.iloc[t])
        p[t] = 1 / (1 + np.exp(-(brut[t] + calculer_decalage(da, Xa))))
    return brut, p


def main():
    d, X = charger()
    y = d.diagnostic.isin(CANCERS)
    brut, p = evaluer(d, X)
    pc = lambda v: f"{100 * np.mean(v):.0f} %"  # noqa: E731
    lignes = [
        f"# Évaluation du modèle {VERSION}", "",
        "Généré par `ia/entrainer.py`. Données : `Docs/metadata.csv` (PAD-UFES-20, Brésil).", "",
        "**Le modèle n'analyse pas la photo.** Il utilise l'âge, la zone et six symptômes.", "",
        f"- {len(d)} lésions, {d.patient_id.nunique()} patients, validation croisée par patient",
        f"- AUC cancer / non-cancer : {roc_auc_score(y, brut):.3f}",
        f"- Cancers non écartés (suspicion ou relecture) : {pc(p[y] >= SEUIL)}",
        f"- Lésions bénignes ou précancéreuses écartées : {pc(p[~y] < SEUIL)}", "",
        "| Diagnostic | Lésions | Sans suspicion | Relecture humaine | Suspicion |", "|---|---|---|---|---|",
    ]
    for c in CLASSES:
        q = p[d.diagnostic == c]
        lignes.append(f"| {c} | {len(q)} | {pc(q < SEUIL)} | {pc((q >= SEUIL) & (q <= 1 - SEUIL))} | {pc(q > 1 - SEUIL)} |")
    photo = d.fitspatrick.value_counts()
    lignes += [
        "", "## Limites", "",
        f"- Phototypes connus pour {int(photo.sum())} lésions : I-II {int(photo.reindex([1, 2]).sum())}, "
        f"III-IV {int(photo.reindex([3, 4]).sum())}, V-VI {int(photo.reindex([5, 6]).sum())}. "
        "Performance inconnue sur les peaux foncées.",
        "- Aucune éruption, infection ou plaie récente dans les données : ces demandes vont en relecture humaine.",
        "- Un seul site, des patients déjà adressés à un dermatologue. Pas de test sur un autre site,",
        "  exigé par le cahier des charges avant tout usage réel.", "",
    ]
    texte = "\n".join(lignes)
    (RACINE / "ia/rapport").mkdir(exist_ok=True)
    (RACINE / "ia/rapport/evaluation.md").write_text(texte)

    m, _ = modele = ajuster(X, d.diagnostic)
    sortie = {
        "version": VERSION,
        "variables": list(X.columns),
        "classes": CLASSES,
        "cancers": CANCERS,
        "poids": m.coef_.round(6).tolist(),
        "constantes": m.intercept_.round(6).tolist(),
        "decalage": round(float(calculer_decalage(d, X)), 6),
    }
    (RACINE / "src/domain/modele-peau.json").write_text(json.dumps(sortie, indent=1) + "\n")
    print(texte)
    return d, X, modele, sortie


if __name__ == "__main__":
    main()
