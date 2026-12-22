from PIL import Image
from django.core.exceptions import ValidationError

def validate_3d_render_image(file):
    max_size = 2 * 1024 * 1024  # 2 МБ
    if file.size > max_size:
        raise ValidationError("Розмір файлу перевищує максимально допустимі 2 МБ.")

    try:
        img = Image.open(file)
        img.verify()
        file.seek(0)
        img = Image.open(file)
    except Exception:
        raise ValidationError("Файл пошкоджено або не є коректним зображенням.")

    if img.format not in ['WEBP', 'JPEG', 'PNG']:
        raise ValidationError("Непідтримуваний формат. Дозволено лише WEBP, JPEG або PNG.")

    width, _ = img.size
    if width < 800:
        raise ValidationError(f"Мінімальна ширина рендеру має бути 800px (поточна: {width}px).")

    file.seek(0)