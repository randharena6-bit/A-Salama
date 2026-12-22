"""Journal d'audit : une entrée par consultation et par modification d'un dossier."""

import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from app.enums import ActionJournal
from app.models import EntreeJournal


def tracer(
    session: AsyncSession,
    utilisateur_id: uuid.UUID,
    action: ActionJournal,
    dossier_id: uuid.UUID | None = None,
    adresse_ip: str | None = None,
    detail: str | None = None,
) -> None:
    """Ajoute l'entrée à la transaction en cours : elle est écrite avec l'action qu'elle trace."""
    session.add(
        EntreeJournal(
            utilisateur_id=utilisateur_id,
            dossier_id=dossier_id,
            action=action,
            adresse_ip=adresse_ip,
            detail=detail,
        )
    )
