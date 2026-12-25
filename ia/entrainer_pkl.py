"""Compare plusieurs modèles et enregistre le meilleur dans ia/modeles/modele_peau.pkl.

    python ia/entrainer_pkl.py

Le modèle utilise l'âge, la région du corps et six symptômes. IL NE REGARDE PAS LA PHOTO.
Dépendances : numpy, pandas, scikit-learn, joblib.
"""

import joblib
import numpy as np
import pandas as pd
import sklearn
from asalama_ia.donnees import CANCERS, COLONNES_FUITE, RACINE, SYMPTOMES, VARIABLES, charger, preparer, tirer_inconnus
from sklearn.compose import make_column_transformer
from sklearn.ensemble import ExtraTreesClassifier, HistGradientBoostingClassifier, RandomForestClassifier, VotingClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import balanced_accuracy_score, confusion_matrix, roc_auc_score
from sklearn.model_selection import StratifiedGroupKFold, cross_val_predict
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import OneHotEncoder, SplineTransformer
from sklearn.svm import SVC

SENSIBILITE_VISEE = 0.95
VERSION = "symptomes-pkl-1.0"


def pipeline(modele):
    return make_pipeline(
        make_column_transformer(
            (SplineTransformer(n_knots=4, degree=3), ["age"]),
            (OneHotEncoder(handle_unknown="ignore", sparse_output=False), ["region"]),
            # Sert seulement à la prédiction : à l'entraînement, tirer_inconnus() a déjà tout rempli.
            (SimpleImputer(strategy="most_frequent"), SYMPTOMES),
        ),
        modele,
    )


def candidats():
    commun = {"class_weight": "balanced", "random_state": 0}
    lr = LogisticRegression(C=0.5, max_iter=5000, class_weight="balanced")
    rf = RandomForestClassifier(400, min_samples_leaf=5, **commun)
    et = ExtraTreesClassifier(400, min_samples_leaf=4, **commun)
    gb = HistGradientBoostingClassifier(
        learning_rate=0.04, max_iter=120, max_leaf_nodes=8, min_samples_leaf=20, l2_regularization=5, **commun
    )
    return {
        "Régression logistique": pipeline(lr),
        "SVM (RBF)": pipeline(SVC(C=1, gamma=0.1, probability=True, **commun)),
        "Forêt aléatoire": pipeline(rf),
        "Extra Trees": pipeline(et),
        "Gradient boosting": pipeline(gb),
        "Ensemble (4 modèles)": pipeline(
            VotingClassifier([("lr", lr), ("rf", rf), ("et", et), ("gb", gb)], voting="soft")
        ),
    }


def proba_hors_pli(modele, X, y, groupes):
    cv = StratifiedGroupKFold(5, shuffle=True, random_state=1)
    return cross_val_predict(modele, X, y, groups=groupes, cv=cv, method="predict_proba", n_jobs=2)


def p_cancer(proba, classes):
    return proba[:, np.isin(classes, CANCERS)].sum(1)


def auc_fuite(d, y_cancer):
    """AUC obtenue en regardant seulement si les colonnes interdites sont remplies."""
    return roc_auc_score(y_cancer, d[COLONNES_FUITE].notna().mean(axis=1))


def main():
    d = charger()
    complet = preparer(d)[SYMPTOMES].notna().all(axis=1).to_numpy()
    X, y = tirer_inconnus(preparer(d))[VARIABLES], d.diagnostic.to_numpy()
    cancer, classes = np.isin(y, CANCERS), np.unique(y)

    # 20 % des patients mis de côté, utilisés une seule fois, à la fin.
    app, test = next(
        StratifiedGroupKFold(5, shuffle=True, random_state=0).split(X, y, d.patient_id)
    )
    Xa, ya, ga = X.iloc[app], y[app], d.patient_id.iloc[app]

    comparaison, hors_pli = [], {}
    for nom, m in candidats().items():
        proba = hors_pli[nom] = proba_hors_pli(m, Xa, ya, ga)
        comparaison.append(
            {
                "modele": nom,
                "auc_cancer": roc_auc_score(cancer[app], p_cancer(proba, classes)),
                "exactitude_equilibree": balanced_accuracy_score(ya, classes[proba.argmax(1)]),
            }
        )
        print(comparaison[-1], flush=True)
    comparaison = pd.DataFrame(comparaison).sort_values("auc_cancer", ascending=False)
    choisi = comparaison.iloc[0].modele

    # Seuil réglé sur les patients d'apprentissage, puis appliqué tel quel au test.
    seuil = float(np.quantile(p_cancer(hors_pli[choisi], classes)[cancer[app]], 1 - SENSIBILITE_VISEE))
    modele = candidats()[choisi].fit(Xa, ya)
    proba = modele.predict_proba(X.iloc[test])
    p, yt, ct = p_cancer(proba, classes), y[test], cancer[test]
    rng, tirages = np.random.default_rng(0), []
    patients = d.patient_id.iloc[test].to_numpy()
    lignes_de = {q: np.flatnonzero(patients == q) for q in np.unique(patients)}
    for _ in range(1000):
        i = np.concatenate([lignes_de[q] for q in rng.choice(list(lignes_de), len(lignes_de))])
        tirages.append(roc_auc_score(ct[i], p[i]))
    bas, haut = np.quantile(tirages, [0.025, 0.975])
    mesures = {
        "auc_cancer": float(roc_auc_score(ct, p)),
        "auc_ic95": [float(bas), float(haut)],
        "auc_reponses_completes": float(roc_auc_score(ct[complet[test]], p[complet[test]])),
        "sensibilite_cancer": float((p[ct] >= seuil).mean()),
        "specificite": float((p[~ct] < seuil).mean()),
        "exactitude_6_classes": float((classes[proba.argmax(1)] == yt).mean()),
        "exactitude_equilibree": float(balanced_accuracy_score(yt, classes[proba.argmax(1)])),
        "n_lesions": len(test),
        "n_cancers": int(ct.sum()),
    }

    # Modèle livré : même recette, réentraînée sur toutes les lésions.
    paquet = {
        "modele": candidats()[choisi].fit(X, y),
        "nom": choisi,
        "version": VERSION,
        "variables": VARIABLES,
        "cancers": CANCERS,
        "seuil_cancer": seuil,
        "mesures_test": mesures,
        "sklearn": sklearn.__version__,
        "regarde_la_photo": False,
    }
    sortie = RACINE / "ia/modeles/modele_peau.pkl"
    sortie.parent.mkdir(exist_ok=True)
    joblib.dump(paquet, sortie, compress=3)

    pc = lambda v: f"{100 * v:.1f} %"  # noqa: E731
    L = [
        f"# Évaluation de modele_peau.pkl ({VERSION})", "",
        "Généré par `ia/entrainer_pkl.py`. **Ce modèle ne regarde pas la photo.**", "",
        f"Données : {len(d)} lésions, {d.patient_id.nunique()} patients (`Docs/metadata.csv`).", "",
        "## Comparaison (validation croisée par patient, hors test)", "",
        "| Modèle | AUC cancer | Exactitude équilibrée (6 classes) |", "|---|---|---|",
        *[f"| {r.modele} | {r.auc_cancer:.3f} | {pc(r.exactitude_equilibree)} |" for r in comparaison.itertuples()],
        "", f"## Test final : {choisi}, {len(test)} lésions de patients jamais vus", "",
        f"- AUC cancer : {mesures['auc_cancer']:.3f} (intervalle à 95 % : {bas:.3f} à {haut:.3f})",
        f"- AUC sur les {int(complet[test].sum())} lésions aux réponses complètes : {mesures['auc_reponses_completes']:.3f}",
        f"- Cancers repérés : {pc(mesures['sensibilite_cancer'])} ({int((p[ct] >= seuil).sum())} sur {ct.sum()})",
        f"- Non-cancers écartés : {pc(mesures['specificite'])}",
        f"- Diagnostic exact parmi 6 : {pc(mesures['exactitude_6_classes'])}",
        f"- Exactitude équilibrée : {pc(mesures['exactitude_equilibree'])}", "",
        "Lignes : vrai diagnostic. Colonnes : prédiction.", "",
        "| | " + " | ".join(classes) + " |", "|---" * (len(classes) + 1) + "|",
        *[f"| **{c}** | " + " | ".join(map(str, l)) + " |"
          for c, l in zip(classes, confusion_matrix(yt, classes[proba.argmax(1)], labels=classes), strict=True)],
        "", "## Colonnes exclues volontairement", "",
        ", ".join(f"`{c}`" for c in COLONNES_FUITE) + ".", "",
        "Elles ne sont remplies que pour les lésions biopsiées. Regarder seulement si elles sont remplies, sans",
        f"lire leur contenu, donne déjà une AUC de {auc_fuite(d, cancer):.3f} : un score trompeur, sans rapport avec la maladie.", "",
    ]
    (RACINE / "ia/rapport/evaluation_pkl.md").write_text("\n".join(L))
    print("\n".join(L))


if __name__ == "__main__":
    main()
