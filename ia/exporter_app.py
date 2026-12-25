"""Exporte ia/modeles/modele_peau.pkl vers src/domain/modele-svm.json, lu par src/domain/analyse.ts.

    python ia/exporter_app.py    (après entrainer.py et entrainer_pkl.py)

L'application combine ce SVM et la régression logistique d'entrainer.py, et retient l'avis le plus prudent.
Écrit aussi l'évaluation de cette combinaison dans ia/rapport/evaluation_app.md.
"""

import json
from collections import defaultdict

import entrainer as reg
import entrainer_pkl as pkl
import joblib
import numpy as np
import pandas as pd
from asalama_ia.donnees import CANCERS, RACINE, SYMPTOMES, VARIABLES, charger, preparer, tirer_inconnus
from sklearn.metrics import roc_auc_score
from sklearn.model_selection import StratifiedGroupKFold

AGE_MAX = 120
logit = reg.logit


def recaler(p, seuil):
    """Ramène l'échelle du SVM à celle de l'application : son seuil devient reg.SEUIL."""
    z = logit(np.clip(p, 1e-6, 1 - 1e-6)) - logit(seuil) + logit(reg.SEUIL)
    return 1 / (1 + np.exp(-z))


def exporter(paquet, d):
    prep, svm = paquet["modele"][0], paquet["modele"][-1]
    regions = list(prep.named_transformers_["onehotencoder"].categories_[0])
    ages = pd.DataFrame({"age": np.arange(AGE_MAX + 1, dtype=float)})
    n_sp = 6
    sv = svm.support_vectors_
    X = preparer(d)[VARIABLES]
    X = tirer_inconnus(X)
    debut, groupes = 0, []
    for n in svm.n_support_:
        # Des lésions identiques d'une même classe ont le même noyau : leurs coefficients s'additionnent.
        g = defaultdict(lambda: np.zeros(len(svm.classes_) - 1))
        for i in range(debut, debut + n):
            v, ligne = sv[i], X.iloc[svm.support_[i]]
            bits = sum(int(b) << j for j, b in enumerate(v[n_sp + len(regions):]))
            g[(int(ligne.age), int(v[n_sp : n_sp + len(regions)].argmax()), bits)] += svm.dual_coef_[:, i]
        groupes.append([[*k, *c.round(7).tolist()] for k, c in g.items()])
        debut += n
    sortie = {
        "version": paquet["version"],
        "classes": svm.classes_.tolist(),
        "gamma": svm.gamma,
        "symptomes": [reg.SYMPTOMES[s] for s in SYMPTOMES],
        "regions": regions,
        "effectifs": [int((X.region == r).sum()) for r in regions],
        "ages": prep.named_transformers_["splinetransformer"].transform(ages).round(8).tolist(),
        "supports": groupes,
        "constantes": svm.intercept_.round(8).tolist(),
        "probA": svm.probA_.round(8).tolist(),
        "probB": svm.probB_.round(8).tolist(),
        "decalage": round(float(logit(reg.SEUIL) - logit(paquet["seuil_cancer"])), 8),
    }
    (RACINE / "src/domain/modele-svm.json").write_text(json.dumps(sortie, separators=(",", ":")) + "\n")


def evaluer_svm(nom, X, y, patients):
    """Validation croisée imbriquée : seuil et modèle choisis sans voir le pli de test."""
    cancer, classes, p = np.isin(y, CANCERS), np.unique(y), np.empty(len(y))
    for a, t in StratifiedGroupKFold(5, shuffle=True, random_state=0).split(X, y, patients):
        m = pkl.candidats()[nom]
        interne = pkl.p_cancer(pkl.proba_hors_pli(m, X.iloc[a], y[a], patients.iloc[a]), classes)
        seuil = np.quantile(interne[cancer[a]], 1 - pkl.SENSIBILITE_VISEE)
        p[t] = recaler(pkl.p_cancer(m.fit(X.iloc[a], y[a]).predict_proba(X.iloc[t]), classes), seuil)
    return p


def main():
    paquet = joblib.load(RACINE / "ia/modeles/modele_peau.pkl")
    if not paquet["nom"].startswith("SVM"):
        raise SystemExit(f"L'application ne sait lire qu'un SVM, le .pkl contient : {paquet['nom']}")
    d = charger()
    exporter(paquet, d)

    y = d.diagnostic.to_numpy()
    c, mel = np.isin(y, CANCERS), y == "MEL"
    svm = evaluer_svm(paquet["nom"], tirer_inconnus(preparer(d))[VARIABLES], y, d.patient_id)
    lineaire = reg.evaluer(*reg.charger())[1]
    L = [
        "# Évaluation du modèle de l'application", "",
        "Généré par `ia/exporter_app.py`. **La photo n'est pas analysée.** Validation croisée par patient,",
        f"{len(d)} lésions, dont {c.sum()} cancers et {mel.sum()} mélanomes.", "",
        "| Modèle | AUC | Cancers non écartés | Mélanomes non écartés | Non-cancers écartés | Relecture humaine |",
        "|---|---|---|---|---|---|",
    ]
    s = reg.SEUIL
    for nom, p in [
        ("Régression logistique", lineaire), ("SVM (.pkl)", svm),
        ("**Les deux, avis le plus prudent**", np.maximum(lineaire, svm)),
    ]:
        L.append(
            f"| {nom} | {roc_auc_score(c, p):.3f} | {100 * (p[c] >= s).mean():.1f} % | {(p[mel] >= s).sum()} sur "
            f"{mel.sum()} | {100 * (p[~c] < s).mean():.1f} % | {100 * ((p >= s) & (p <= 1 - s)).mean():.1f} % |"
        )
    L += ["", "Limites : voir `evaluation.md` (peaux foncées presque absentes, un seul site).", ""]
    (RACINE / "ia/rapport/evaluation_app.md").write_text("\n".join(L))
    print("\n".join(L))


if __name__ == "__main__":
    main()
