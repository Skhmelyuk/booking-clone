from django.core.exceptions import ValidationError
from PIL import Image


def validate_render(file):
    if file.size > 2 * 1024 * 1024:
        raise ValidationError("Maximum size is 2 MB.")
    try:
        file.open()
        image = Image.open(file)
        if (
            image.format not in ("WEBP", "JPEG", "PNG")
            or image.width < 800
            or image.width * image.height > 24000000
        ):
            raise ValidationError("Use WebP, PNG or JPEG, width ≥ 800 px and up to 24 MP.")
        image.verify()
    except (OSError, ValueError, Image.DecompressionBombError) as exc:
        raise ValidationError("Invalid image.") from exc
    finally:
        file.seek(0)
