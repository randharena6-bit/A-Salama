"""Erreurs métier et traduction des refus de la base en réponses HTTP."""

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError


class ErreurMetier(Exception):
    """Refus d'une action : le message est destiné à l'utilisateur."""

    def __init__(self, message: str, statut: int = 409, code: str | None = None) -> None:
        super().__init__(message)
        self.message = message
        self.statut = statut
        self.code = code


def _message_base(exc: IntegrityError) -> str:
    cause = getattr(exc.orig, "__cause__", None) or exc.orig
    return getattr(cause, "message", None) or str(cause).splitlines()[0]


def installer_gestionnaires(app: FastAPI) -> None:
    @app.exception_handler(ErreurMetier)
    async def _metier(_: Request, exc: ErreurMetier) -> JSONResponse:
        contenu: dict[str, str] = {"detail": exc.message}
        if exc.code:
            contenu["code"] = exc.code
        return JSONResponse(contenu, status_code=exc.statut)

    @app.exception_handler(IntegrityError)
    async def _integrite(_: Request, exc: IntegrityError) -> JSONResponse:
        # Contraintes et déclencheurs de database/a-salama.sql (âge, consentement,
        # niveau le plus prudent, correction motivée…)
        return JSONResponse({"detail": _message_base(exc), "code": "REFUS_BASE"}, status_code=409)
