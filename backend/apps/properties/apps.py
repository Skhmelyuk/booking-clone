from django.apps import AppConfig


class PropertiesConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.properties"
    verbose_name = "Помешкання та 3D-рендери"

    def ready(self):
        from .cache import register

        register()
