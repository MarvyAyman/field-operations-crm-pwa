from django.apps import AppConfig


# class CoreConfig(AppConfig):
#     name = 'core'


# core/apps.py — make the activity signals live (add the ready() method to CoreConfig):
class CoreConfig(AppConfig):
    name = 'core'

    def ready(self):
        from . import activity
        activity.connect()