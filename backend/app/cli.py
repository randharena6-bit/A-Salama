"""Outils en ligne de commande.

    uv run python -m app.cli generer-cles
    uv run python -m app.cli creer-admin --email admin@exemple.mg --nom Rakoto --prenom Jean
"""

import argparse
import asyncio
import base64
import getpass
import os
import secrets
import sys


def generer_cles() -> None:
    print(f"ASALAMA_CLE_JWT={secrets.token_urlsafe(48)}")
    print(f"ASALAMA_CLE_CHIFFREMENT={base64.b64encode(os.urandom(32)).decode()}")
    print("# Gardez ces clés secrètes. Perdre la clé de chiffrement rend les images illisibles.", file=sys.stderr)


async def creer_admin(email: str, nom: str, prenom: str) -> None:
    from app.db import FabriqueSession
    from app.enums import TypeUtilisateur
    from app.services.comptes import creer_personnel

    mot_de_passe = getpass.getpass("Mot de passe (10 caractères au moins) : ")
    if len(mot_de_passe) < 10 or mot_de_passe != getpass.getpass("Confirmez : "):
        sys.exit("Mot de passe trop court ou différent.")
    async with FabriqueSession() as session:
        u, uri = await creer_personnel(
            session,
            type_=TypeUtilisateur.ADMINISTRATEUR,
            email=email,
            mot_de_passe=mot_de_passe,
            nom=nom,
            prenom=prenom,
        )
        await session.commit()
    print(f"Administrateur créé : {u.id}")
    print("Ajoutez ce compte à une application d'authentification (Aegis, Google Authenticator…) :")
    print(uri)


def main() -> None:
    parseur = argparse.ArgumentParser(prog="python -m app.cli")
    sous = parseur.add_subparsers(dest="commande", required=True)
    sous.add_parser("generer-cles", help="Affiche des clés JWT et de chiffrement neuves")
    admin = sous.add_parser("creer-admin", help="Crée le premier compte administrateur")
    admin.add_argument("--email", required=True)
    admin.add_argument("--nom", required=True)
    admin.add_argument("--prenom", required=True)
    args = parseur.parse_args()

    if args.commande == "generer-cles":
        generer_cles()
    else:
        asyncio.run(creer_admin(args.email, args.nom, args.prenom))


if __name__ == "__main__":
    main()
