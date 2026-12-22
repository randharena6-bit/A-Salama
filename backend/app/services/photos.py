"""Vérification et nettoyage des photos reçues.

Le téléphone supprime déjà le GPS et les métadonnées. Le serveur recommence par
précaution : l'image est décodée puis réencodée sans EXIF ni XMP.
"""

import io

from PIL import Image, ImageOps, UnidentifiedImageError

FORMATS = {"JPEG": "image/jpeg", "PNG": "image/png", "WEBP": "image/webp"}


class ImageInvalide(ValueError):
    pass


def nettoyer_image(donnees: bytes) -> tuple[bytes, str]:
    """Renvoie l'image sans métadonnées et son type MIME."""
    try:
        with Image.open(io.BytesIO(donnees)) as image:
            format_ = image.format or ""
            if format_ not in FORMATS:
                raise ImageInvalide(f"Format d'image non accepté : {format_ or 'inconnu'}")
            image.load()
            # Applique la rotation EXIF avant de la supprimer, pour garder le bon sens.
            propre = ImageOps.exif_transpose(image)
            if format_ == "JPEG" and propre.mode not in ("RGB", "L"):
                propre = propre.convert("RGB")
            sortie = io.BytesIO()
            options: dict[str, object] = {"quality": 92} if format_ in ("JPEG", "WEBP") else {}
            # Image neuve faite des seuls pixels : aucune métadonnée n'est recopiée.
            neuve = Image.frombytes(propre.mode, propre.size, propre.tobytes())
            palette = propre.getpalette() if propre.mode == "P" else None
            if palette:
                neuve.putpalette(palette)
            neuve.save(sortie, format=format_, **options)
            return sortie.getvalue(), FORMATS[format_]
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
        raise ImageInvalide("Le fichier reçu n'est pas une image lisible") from exc
