"""Notifications au patient. Le texte ne contient jamais de donnée médicale :
il invite seulement à ouvrir l'application."""

import logging
from typing import Protocol

import httpx

from app.config import parametres
from app.models import Patient

journal = logging.getLogger("asalama.notifications")


class Notificateur(Protocol):
    async def notifier(self, patient: Patient, titre: str, corps: str) -> None: ...


class NotificateurJournal:
    async def notifier(self, patient: Patient, titre: str, corps: str) -> None:
        journal.info("Notification pour le patient %s : %s", patient.utilisateur_id, titre)


class NotificateurExpo:
    URL = "https://exp.host/--/api/v2/push/send"

    async def notifier(self, patient: Patient, titre: str, corps: str) -> None:
        if not patient.jeton_push:
            return
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                r = await client.post(
                    self.URL, json={"to": patient.jeton_push, "title": titre, "body": corps, "sound": "default"}
                )
                r.raise_for_status()
        except httpx.HTTPError:
            # Une notification perdue ne doit pas bloquer le traitement : le patient
            # retrouve l'information en ouvrant l'application.
            journal.warning("Échec de la notification pour le patient %s", patient.utilisateur_id)


def notificateur() -> Notificateur:
    return NotificateurExpo() if parametres().notifications == "expo" else NotificateurJournal()


async def orientation_prete(patient: Patient, code_dossier: str) -> None:
    await notificateur().notifier(
        patient, "Votre orientation est prête", f"Ouvrez A-Salama pour voir la réponse à la demande {code_dossier}."
    )


async def dossier_mis_a_jour(patient: Patient, code_dossier: str) -> None:
    await notificateur().notifier(
        patient, "Votre demande a été revue", f"Un soignant a répondu à la demande {code_dossier}."
    )


async def nouveau_message(patient: Patient, code_dossier: str) -> None:
    await notificateur().notifier(
        patient, "Nouveau message", f"Vous avez un nouveau message pour la demande {code_dossier}."
    )
