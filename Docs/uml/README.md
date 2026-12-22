# Diagrammes UML d'A-Salama

Ces diagrammes traduisent le [cahier des charges](../Cahier%20des%20charges%20orientation%20médicale%20par%20photo%20et%20IA.pdf) (version 1 : adultes, problèmes de peau visibles). Ils décrivent le système prévu, pas le code actuel, qui n'est encore que le modèle Expo.

Chaque diagramme existe en trois formats : le source PlantUML (`.puml`, à modifier), une image SVG (`svg/`) et une image PNG (`png/`).

| # | Diagramme | Ce qu'il montre |
|---|-----------|-----------------|
| 1 | [Cas d'utilisation](01-cas-utilisation.puml) | Les 11 fonctions du cahier des charges, par acteur, avec les relations `include` et `extend` et l'héritage entre acteurs (Généraliste et Dermatologue sont des Médecins, qui sont des Soignants). Les fonctions souhaitables sont en gris. |
| 2 | [Classes du domaine](02-classes-domaine.puml) | Les données : comptes, consentements, dossier, réponses d'alerte, photos, analyse IA, orientations, revues, messages, rendez-vous, journal d'audit, qualité. Avec les multiplicités, les compositions, les agrégations et les énumérations. |
| 3 | [Classes des composants d'orientation](03-classes-orientation.puml) | Les quatre composants séparés du cahier des charges (règles d'alerte, contrôle photo, analyse d'image, moteur d'orientation), leurs interfaces et la règle « niveau le plus prudent ». |
| 4 | [Activité : parcours patient](04-activite-parcours.puml) | Le parcours de la page 2 du cahier des charges, réparti en couloirs : Patient, Application mobile, Serveur, Soignant, Médecin. |
| 5 | [Séquence : orientation](05-sequence-orientation.puml) | Les échanges de bout en bout, de la question d'alerte jusqu'à l'orientation affichée. |
| 6 | [Séquence : reprise de l'envoi](06-sequence-reprise-envoi.puml) | L'envoi de la photo par morceaux et sa reprise après une coupure de réseau. |
| 7 | [Séquence : revue par le médecin](07-sequence-revue-medecin.puml) | La double authentification, la liste triée par urgence, la confirmation ou la correction avec motif, le journal d'audit. |
| 8 | [États du dossier](08-etats-dossier.puml) | Le cycle de vie d'un dossier, du brouillon à la clôture ou à la suppression. |
| 9 | [Composants](09-composants.puml) | Les blocs logiciels de l'application patient, de l'espace médecin, du serveur et du service IA, et leurs dépendances. |
| 10 | [Déploiement](10-deploiement.puml) | Où tourne chaque partie : téléphone, poste du médecin, hébergement sécurisé. |

## Règles du cahier des charges reprises dans les diagrammes

- Les signes d'alerte priment sur l'IA : elle peut augmenter le niveau d'urgence, jamais le réduire (diagrammes 1, 3, 5).
- Les questions d'alerte et le contrôle de la photo fonctionnent sans réseau (diagrammes 3, 4, 9, 10).
- Photo inexploitable ou IA incertaine : un soignant relit le dossier (diagrammes 4, 5, 8).
- Sans dermatologue accessible : téléexpertise ou généraliste (diagramme 3).
- Le médecin confirme ou corrige, avec un motif obligatoire en cas de correction ; chaque correction sert à mesurer la qualité du tri (diagrammes 2, 7, 8).
- Images chiffrées, séparées de l'identité, sans GPS ni métadonnées ; chaque consultation et chaque modification est journalisée (diagrammes 2, 5, 7, 10).

## Choix faits en l'absence de précision dans le cahier des charges

- **React Native (Expo) au lieu de Flutter** pour l'application patient, puisque le projet a été démarré ainsi.
- **Le serveur réévalue les règles d'alerte** avec le même jeu de règles versionné que le téléphone, pour ne pas dépendre uniquement du calcul fait sur l'appareil.
- **Envoi par morceaux** (`POST`, `PATCH`, `HEAD` sur `/televersements`) pour la reprise après coupure, avec vérification d'une empreinte SHA-256 à la fin.
- **Une classe `Revue` unique** couvre la relecture d'un dossier incertain, la validation pendant le pilote et la confirmation finale du médecin.
- Les noms des routes d'API, des classes et des niveaux d'urgence sont des propositions, à ajuster lors de la conception détaillée.

## Régénérer les images

```bash
cd Docs/uml
plantuml -charset UTF-8 -tsvg -o svg *.puml
plantuml -charset UTF-8 -tpng -o png *.puml
```

Dans VS Code, l'extension PlantUML (jebbs.plantuml) affiche un aperçu pendant la modification avec Alt+D.
