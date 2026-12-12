from django.urls import path, include
from rest_framework.routers import DefaultRouter
from . import views, calls
from . import desk_extra

router = DefaultRouter()
router.register(r'areas', views.AreaViewSet, basename='areas')
router.register(r'streets', views.StreetViewSet, basename='streets')
router.register(r'buildings', views.BuildingViewSet, basename='buildings')
router.register(r'families', views.FamilyViewSet, basename='families')
router.register(r'people', views.PersonViewSet, basename='people')
router.register(r'family-phones', views.FamilyPhoneViewSet, basename='family-phones')
router.register(r'family-internal-notes', views.FamilyInternalNoteViewSet, basename='family-internal-notes')
router.register(r'visits', views.VisitViewSet, basename='visits')
router.register(r'person-events', views.PersonEventViewSet, basename='person-events')
router.register(r'communion-members', views.CommunionMemberViewSet, basename='communion-members')
router.register(r'appointments', views.AppointmentViewSet, basename='appointments')
router.register(r'call-logs', calls.CallLogViewSet, basename='call-logs')
router.register(r'lookups', views.LookupValueViewSet, basename='lookups')
 # core/urls.py — add next to the other paths (and `from . import desk_extra` at the top):
path('desk/last-updates/', desk_extra.last_updates, name='desk_last_updates'),
path('desk/visits-today/', desk_extra.visits_of_day, name='desk_visits_of_day'),
path('desk/notify/', desk_extra.notify_family, name='desk_notify_family'),

urlpatterns = [
    # Auth
    path('auth/supabase/', views.supabase_login, name='supabase_login'),
    path('auth/me/', views.current_user, name='current_user'),
    path('auth/logout/', views.logout_view, name='logout'),
    path('auth/delete-mode/', views.set_delete_mode, name='delete_mode'),

    # Data
    path('sync/', views.sync_data, name='sync_data'),
    path('call-report/', calls.call_report, name='call_report'),
    path('dashboard/', views.admin_dashboard, name='admin_dashboard'),

    # Router
    path('', include(router.urls)),
    
    
   
]