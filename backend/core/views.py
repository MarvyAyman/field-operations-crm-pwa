import uuid

import requests
from django.conf import settings
from django.contrib.auth.models import User
from django.db import connection
from django.db.models import Max, Q
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.authtoken.models import Token
from rest_framework.decorators import (
    api_view, authentication_classes, permission_classes, action
)
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from .models import (
    Area, Street, Building, Family, Person, PersonEvent,
    FamilyPhone, FamilyInternalNote, Visit, LookupValue, Member, Church, CommunionMember, Appointment,
)
from .serializers import (
    AreaSerializer, StreetSerializer, BuildingSerializer,
    FamilySerializer, PersonSerializer, FamilyPhoneSerializer, FamilyInternalNoteSerializer,
    VisitSerializer, LookupValueSerializer, PersonEventSerializer, CommunionMemberSerializer, AppointmentSerializer
)
from .permissions import IsAdminRole, IsServantOrAdmin, IsStaffMember, get_active_member, can_delete_locations


def _user_payload(user, member):
    """The profile the frontend caches on the device for offline use."""
    church = Church.objects.filter(pk=member.church_id).first() if member.church_id else None
    return {
        'id': str(member.id),
        'email': user.email,
        'name': (member.full_name or '').strip() or user.first_name or user.username,
        'role': member.role,
        'can_delete_locations': bool(member.role == 'admin' and member.can_delete_locations),
        'delete_mode': bool(member.role == 'admin' and member.can_delete_locations and member.delete_mode),
        'church_id': str(member.church_id) if member.church_id else None,
        # the church's own branding (empty = the app's default name and logo)
        'church': {
            'name': (church.name or '').strip() if church else '',
            'app_name': (church.app_name or '').strip() if church else '',
            'logo_url': (church.logo_url or '').strip() if church else '',
        },
    }


# ==========================================================
# LOGIN  (Supabase Auth = who you are, members table = what you may do)
# ==========================================================
def _issue_session(email, full_name):
    """
    Authorization step shared by every login method:
    the email must exist in the members table and be active.
    Returns the Django auth token + the profile cached on the device.
    """
    member = Member.objects.filter(email__iexact=email, active=True).first()
    if member is None:
        return Response(
            {'error': 'هذا البريد غير مسجل في الخدمة. تواصل مع المسؤول.'},
            status=403
        )

    # Only now create/update the Django user
    user, created = User.objects.get_or_create(
        username=email,
        defaults={'email': email, 'first_name': full_name}
    )
    if created:
        user.set_unusable_password()
        user.save()
    elif full_name and user.first_name != full_name:
        user.first_name = full_name
        user.save(update_fields=['first_name'])

    # Create the token (or reuse it) and restart its expiry clock
    token, _ = Token.objects.get_or_create(user=user)
    Token.objects.filter(pk=token.pk).update(created=timezone.now())

    return Response({'token': token.key, 'user': _user_payload(user, member)})


@api_view(['POST'])
@authentication_classes([])   # ignore any stale/expired token sent with the login request
@permission_classes([AllowAny])
def supabase_login(request):
    """
    The app signs in with Google through Supabase Auth and sends us the Supabase
    access token. We do NOT trust it by itself: we ask Supabase to confirm it
    (GET /auth/v1/user), read the Google email from the confirmed user, then
    check that email against the members table.
    """
    access_token = request.data.get('access_token')
    if not access_token:
        return Response({'error': 'No access token provided'}, status=400)

    if not settings.SUPABASE_URL or not settings.SUPABASE_ANON_KEY:
        return Response({'error': 'SUPABASE_URL / SUPABASE_ANON_KEY are not configured on the server'}, status=500)

    try:
        resp = requests.get(
            f"{settings.SUPABASE_URL.rstrip('/')}/auth/v1/user",
            headers={'Authorization': f'Bearer {access_token}', 'apikey': settings.SUPABASE_ANON_KEY},
            timeout=10,
        )
    except requests.RequestException:
        return Response({'error': 'تعذّر الاتصال بخدمة تسجيل الدخول. حاول مرة أخرى.'}, status=502)

    if resp.status_code in (401, 403):
        return Response({'error': 'Invalid or expired login. Please try again.'}, status=401)
    if resp.status_code != 200:
        return Response({'error': 'تعذّر التحقق من تسجيل الدخول. حاول مرة أخرى.'}, status=502)

    try:
        sb_user = resp.json()
    except ValueError:
        return Response({'error': 'تعذّر التحقق من تسجيل الدخول. حاول مرة أخرى.'}, status=502)

    # Only a real Google identity counts. Its email is the one Google confirmed, so
    # nobody can sign up in Supabase with someone else's address and get in.
    google = next((i for i in (sb_user.get('identities') or []) if i.get('provider') == 'google'), None)
    if google is None:
        return Response({'error': 'سجّل الدخول بحساب Google.'}, status=403)

    data = google.get('identity_data') or {}
    email = (data.get('email') or '').strip().lower()
    verified = data.get('email_verified')
    if verified is None:  # older responses: fall back to Supabase's own confirmation
        verified = bool(sb_user.get('email_confirmed_at')) and (sb_user.get('email') or '').lower() == email
    if not email or not verified:
        return Response({'error': 'Email not provided or not verified by Google'}, status=400)

    return _issue_session(email, data.get('full_name') or data.get('name') or '')


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def current_user(request):
    """
    Session check used by the app whenever it comes back online.
      200 -> still valid (token is renewed)
      401 -> token invalid/expired  -> app signs out
      403 -> not an active member   -> app signs out
    """
    member = get_active_member(request.user)
    if member is None:
        return Response({'error': 'Not a member'}, status=403)

    # sliding expiry: every successful check renews the token
    if request.auth is not None:
        Token.objects.filter(pk=request.auth.pk).update(created=timezone.now())

    return Response(_user_payload(request.user, member))


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def set_delete_mode(request):
    """The admin's own switch for the delete-streets/buildings power (only if it was granted to them)."""
    member = get_active_member(request.user)
    if member is None or member.role != 'admin' or not member.can_delete_locations:
        return Response({'error': 'غير مصرح'}, status=403)
    member.delete_mode = bool(request.data.get('on'))
    member.save(update_fields=['delete_mode'])
    return Response(_user_payload(request.user, member))


# @api_view(['POST'])
# @permission_classes([IsAuthenticated])
# def logout_view(request):
#     """Delete the auth token."""
#     Token.objects.filter(user=request.user).delete()
#     return Response({'message': 'تم تسجيل الخروج'})

# backend/core/views.py — replace the whole logout_view function with this one

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def logout_view(request):
    """
    The device forgets its session (the app does that itself).

    The token is NOT deleted: a person has ONE token shared by all of his devices (phone, computer...), so deleting it
    here signed him out of every other device too ("random sign-out"). A removed / disabled member is still blocked
    at once: get_active_member() answers 403 for him, and a token that is not used expires by itself.
    """
    return Response({'message': 'تم تسجيل الخروج'})

# ==========================================================
# API VIEWSETS
# ==========================================================
class OfflineWritableMixin:
    """
    Behaviour every writable table needs for the offline app:

      * a member only sees/edits rows of their own church
      * create is IDEMPOTENT: the device creates the UUID, and if the same id is
        sent again (response lost, retry) the existing row is returned, not duplicated
      * church_id / created_at / updated_at / updated_by are set by the SERVER
      * parent ids (building_id, family_id ...) must belong to the same church
      * delete is a soft delete that bumps updated_at, so other devices get it
    """
    parent_fields = {}   # {'building_id': Building}

    def get_queryset(self):
        member = get_active_member(self.request.user)
        return super().get_queryset().filter(church_id=member.church_id)

    def _check_parents(self, serializer, member):
        errors = {}
        for field, model in self.parent_fields.items():
            value = serializer.validated_data.get(field)
            if value and not model.objects.filter(
                pk=value, church_id=member.church_id, deleted_at__isnull=True
            ).exists():
                errors[field] = ['Not found']
        if errors:
            raise ValidationError(errors)

    def create(self, request, *args, **kwargs):
        client_id = request.data.get('id')
        if client_id:
            try:
                client_id = uuid.UUID(str(client_id))
            except ValueError:
                return Response({'id': ['Invalid UUID']}, status=400)

            existing = self.queryset.model.objects.filter(pk=client_id).first()
            if existing is not None:
                member = get_active_member(request.user)
                if existing.church_id != member.church_id:
                    return Response({'error': 'Forbidden'}, status=403)
                return Response(self.get_serializer(existing).data, status=200)

        return super().create(request, *args, **kwargs)

    def perform_create(self, serializer):
        member = get_active_member(self.request.user)
        self._check_parents(serializer, member)
        now = timezone.now()
        serializer.save(
            id=serializer.validated_data.get('id') or uuid.uuid4(),
            church_id=member.church_id,   # never trust church_id from the client
            created_at=now,
            updated_at=now,
            updated_by=member.id,
            **({'created_by': member.id} if hasattr(self.queryset.model, 'created_by') else {}),
        )

    def perform_update(self, serializer):
        member = get_active_member(self.request.user)
        self._check_parents(serializer, member)
        serializer.save(
            id=serializer.instance.id,                  # the id can never change
            church_id=member.church_id,
            created_at=serializer.instance.created_at,
            updated_at=timezone.now(),
            updated_by=member.id,
        )

    def destroy(self, request, *args, **kwargs):
        """Soft delete (also bumps updated_at so devices pick the change up)."""
        instance = self.get_object()
        now = timezone.now()
        instance.deleted_at = now
        instance.updated_at = now
        instance.save()
        return Response(status=204)


def _cascade_building(building, now):
    """Soft-delete a building's families and their people (updated_at bumped so every device picks it up)."""
    fam_ids = list(Family.objects.filter(building_id=building.id, deleted_at__isnull=True).values_list('id', flat=True))
    Person.objects.filter(family_id__in=fam_ids, deleted_at__isnull=True).update(deleted_at=now, updated_at=now)
    Family.objects.filter(id__in=fam_ids).update(deleted_at=now, updated_at=now)
    Building.objects.filter(id=building.id).update(deleted_at=now, updated_at=now)


class AreaViewSet(OfflineWritableMixin, viewsets.ModelViewSet):
    # writable: the family form can add a new area / a church the families moved to
    queryset = Area.objects.filter(deleted_at__isnull=True)
    serializer_class = AreaSerializer
    permission_classes = [IsServantOrAdmin]


class StreetViewSet(OfflineWritableMixin, viewsets.ModelViewSet):
    # writable: the family form can add a new street
    queryset = Street.objects.filter(deleted_at__isnull=True)
    serializer_class = StreetSerializer
    permission_classes = [IsServantOrAdmin]
    parent_fields = {'area_id': Area}

    def destroy(self, request, *args, **kwargs):
        street = self.get_object()
        member = get_active_member(request.user)
        buildings = Building.objects.filter(street_id=street.id, deleted_at__isnull=True)
        if buildings.exists():
            if not can_delete_locations(member):
                return Response({'error': 'لا يمكن حذف شارع به مبانٍ'}, status=403)
            now = timezone.now()
            for b in buildings:
                _cascade_building(b, now)
        return super().destroy(request, *args, **kwargs)

    @action(detail=False, methods=['get'], url_path='by-area/(?P<area_id>[^/.]+)')
    def by_area(self, request, area_id=None):
        streets = self.queryset.filter(area_id=area_id)
        return Response(self.get_serializer(streets, many=True).data)


class LookupValueViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = LookupValue.objects.filter(active=True)
    serializer_class = LookupValueSerializer
    permission_classes = [IsAuthenticated]


class BuildingViewSet(OfflineWritableMixin, viewsets.ModelViewSet):
    queryset = Building.objects.filter(deleted_at__isnull=True)
    serializer_class = BuildingSerializer
    permission_classes = [IsServantOrAdmin]
    parent_fields = {'street_id': Street}

    def destroy(self, request, *args, **kwargs):
        building = self.get_object()
        if Family.objects.filter(building_id=building.id, deleted_at__isnull=True).exists():
            if not can_delete_locations(get_active_member(request.user)):
                return Response({'error': 'لا يمكن حذف مبنى به أسر'}, status=403)
            _cascade_building(building, timezone.now())
        return super().destroy(request, *args, **kwargs)

    @action(detail=False, methods=['get'], url_path='by-street/(?P<street_id>[^/.]+)')
    def by_street(self, request, street_id=None):
        buildings = self.get_queryset().filter(street_id=street_id)
        return Response(self.get_serializer(buildings, many=True).data)


class FamilyViewSet(OfflineWritableMixin, viewsets.ModelViewSet):
    queryset = Family.objects.filter(deleted_at__isnull=True)
    serializer_class = FamilySerializer
    permission_classes = [IsStaffMember]
    parent_fields = {'building_id': Building}

    @action(detail=False, methods=['get'], url_path='by-building/(?P<building_id>[^/.]+)')
    def by_building(self, request, building_id=None):
        families = self.get_queryset().filter(building_id=building_id)
        return Response(self.get_serializer(families, many=True).data)


class PersonViewSet(OfflineWritableMixin, viewsets.ModelViewSet):
    queryset = Person.objects.filter(deleted_at__isnull=True)
    serializer_class = PersonSerializer
    permission_classes = [IsStaffMember]
    parent_fields = {'family_id': Family}

    @action(detail=False, methods=['get'], url_path='by-family/(?P<family_id>[^/.]+)')
    def by_family(self, request, family_id=None):
        people = self.get_queryset().filter(family_id=family_id)
        return Response(self.get_serializer(people, many=True).data)


class FamilyPhoneViewSet(OfflineWritableMixin, viewsets.ModelViewSet):
    """"Other mobile" numbers of a family."""
    queryset = FamilyPhone.objects.filter(deleted_at__isnull=True)
    serializer_class = FamilyPhoneSerializer
    permission_classes = [IsStaffMember]
    parent_fields = {'family_id': Family}


class FamilyInternalNoteViewSet(OfflineWritableMixin, viewsets.ModelViewSet):
    """
    Internal note about the family (e.g. what the old paper file said).
    The table has no deleted_at column, so a note is never deleted:
    to clear it the app saves an empty note.
    """
    queryset = FamilyInternalNote.objects.all()
    serializer_class = FamilyInternalNoteSerializer
    permission_classes = [IsStaffMember]
    parent_fields = {'family_id': Family}
    http_method_names = ['get', 'post', 'patch', 'head', 'options']


class VisitViewSet(OfflineWritableMixin, viewsets.ModelViewSet):
    queryset = Visit.objects.filter(deleted_at__isnull=True)
    serializer_class = VisitSerializer
    permission_classes = [IsServantOrAdmin]
    parent_fields = {'family_id': Family}

    @action(detail=False, methods=['get'], url_path='by-family/(?P<family_id>[^/.]+)')
    def by_family(self, request, family_id=None):
        visits = self.get_queryset().filter(family_id=family_id).order_by('-visited_on')
        return Response(self.get_serializer(visits, many=True).data)

    @staticmethod
    def _refresh_last_visit(family_id):
        """families.last_visit_on = date of the newest live visit (keeps dashboards right)."""
        if not family_id:
            return
        last = (Visit.objects.filter(family_id=family_id, deleted_at__isnull=True)
                .aggregate(m=Max('visited_on'))['m'])
        Family.objects.filter(pk=family_id).update(last_visit_on=last, updated_at=timezone.now())

    def perform_create(self, serializer):
        super().perform_create(serializer)
        self._refresh_last_visit(serializer.instance.family_id)

    @staticmethod
    def _own_only(member, visit):
        """A visit can only be edited / deleted by the account that registered it."""
        if visit.created_by != member.id:
            raise PermissionDenied('يمكنك تعديل أو حذف زياراتك فقط')

    def perform_update(self, serializer):
        self._own_only(get_active_member(self.request.user), serializer.instance)
        old_family = serializer.instance.family_id
        super().perform_update(serializer)
        self._refresh_last_visit(old_family)
        self._refresh_last_visit(serializer.instance.family_id)

    def destroy(self, request, *args, **kwargs):
        visit = self.get_object()
        self._own_only(get_active_member(request.user), visit)
        family_id = visit.family_id
        response = super().destroy(request, *args, **kwargs)
        self._refresh_last_visit(family_id)
        return response


class PersonEventViewSet(OfflineWritableMixin, viewsets.ModelViewSet):
    """Confessions / communions of a person. Only admins and servants (not the call center)."""
    queryset = PersonEvent.objects.filter(deleted_at__isnull=True)
    serializer_class = PersonEventSerializer
    permission_classes = [IsServantOrAdmin]
    parent_fields = {'person_id': Person}

    @staticmethod
    def _own_only(member, event):
        """Like a visit: only the account that registered it can change or delete it."""
        if event.created_by != member.id:
            raise PermissionDenied('يمكنك تعديل أو حذف تسجيلاتك فقط')

    def perform_update(self, serializer):
        self._own_only(get_active_member(self.request.user), serializer.instance)
        super().perform_update(serializer)

    def destroy(self, request, *args, **kwargs):
        self._own_only(get_active_member(request.user), self.get_object())
        return super().destroy(request, *args, **kwargs)


class CommunionMemberViewSet(OfflineWritableMixin, viewsets.ModelViewSet):
    """The communion follow-up list. Any servant / admin can add, edit or archive (it is a shared list)."""
    queryset = CommunionMember.objects.filter(deleted_at__isnull=True)
    serializer_class = CommunionMemberSerializer
    permission_classes = [IsServantOrAdmin]
    parent_fields = {'person_id': Person}


class AppointmentViewSet(OfflineWritableMixin, viewsets.ModelViewSet):
    """The member's own agenda. Nobody else (not even an admin) sees or changes another member's appointments."""
    queryset = Appointment.objects.filter(deleted_at__isnull=True)
    serializer_class = AppointmentSerializer
    permission_classes = [IsServantOrAdmin]
    parent_fields = {'family_id': Family, 'person_id': Person}

    def get_queryset(self):
        member = get_active_member(self.request.user)
        return super().get_queryset().filter(created_by=member.id)

    def create(self, request, *args, **kwargs):
        # a retry of my own create is fine (idempotent); the same id owned by someone else must not leak
        existing = Appointment.objects.filter(pk=request.data.get('id') or None).first() if request.data.get('id') else None
        if existing is not None and existing.created_by != get_active_member(request.user).id:
            return Response({'error': 'Forbidden'}, status=403)
        return super().create(request, *args, **kwargs)


# ==========================================================
# OFFLINE SYNC ENDPOINT
# ==========================================================
# (response key, model, serializer, supports soft delete)
# Small reference lists that are ALWAYS sent in full (never only "what changed"):
# a hidden / removed item must disappear from every phone, even when its updated_at was not touched.
REPLACE_TABLES = ['lookup_values']

SYNC_TABLES = [
    ('lookup_values', LookupValue, LookupValueSerializer, False),
    ('areas', Area, AreaSerializer, True),
    ('streets', Street, StreetSerializer, True),
    ('buildings', Building, BuildingSerializer, True),
    ('families', Family, FamilySerializer, True),
    ('people', Person, PersonSerializer, True),
    ('family_phones', FamilyPhone, FamilyPhoneSerializer, True),
    ('family_internal_notes', FamilyInternalNote, FamilyInternalNoteSerializer, False),
    ('visits', Visit, VisitSerializer, True),
    ('person_events', PersonEvent, PersonEventSerializer, True),
    ('communion_members', CommunionMember, CommunionMemberSerializer, True),
    ('appointments', Appointment, AppointmentSerializer, True),
]

# tables the call center never receives (confession records are private to the priests/servants)
NOT_FOR_CALLERS = {'person_events', 'communion_members', 'appointments'}
# tables where every member only receives the rows they created themselves
PERSONAL_TABLES = {'appointments'}


@api_view(['GET'])
@permission_classes([IsStaffMember])
def sync_data(request):
    """
    Pull sync for the offline database on the device.

      GET /api/sync/                      -> full download (first login)
      GET /api/sync/?since=<server_time>  -> only what changed since then

    Response:
      server_time : store it and send it back as ?since= next time
      full        : true when no ?since= was given (device may replace everything)
      tables      : rows created/updated, per table
      deleted     : ids soft-deleted since ?since=, per table
    Only rows of the user's own church are returned.
    """
    member = get_active_member(request.user)

    since = None
    raw_since = request.query_params.get('since')
    if raw_since:
        # a "+" in a query string can arrive as a space
        since = parse_datetime(raw_since.replace(' ', '+'))
        if since is None:
            return Response({'error': 'Invalid "since" value'}, status=400)
        if timezone.is_naive(since):
            since = timezone.make_aware(since)

    # taken BEFORE querying so nothing written during the request is missed next time
    server_time = timezone.now()

    # Paging (optional): ?limit=N asks for at most ~N rows per response. When more is left the response carries
    # "next" = {table, ts, id}; send those back as ?after_table=&after_ts=&after_id= to get the following page.
    # Without ?limit= everything comes in one response (old devices keep working).
    limit = None
    if request.query_params.get('limit'):
        try:
            limit = max(100, min(int(request.query_params['limit']), 5000))
        except ValueError:
            return Response({'error': 'Invalid "limit" value'}, status=400)
    after_table = request.query_params.get('after_table') or None
    after_ts = request.query_params.get('after_ts') or None
    after_id = request.query_params.get('after_id') or None
    if after_ts:
        after_ts = parse_datetime(after_ts.replace(' ', '+'))
        if after_ts is None:
            return Response({'error': 'Invalid "after_ts" value'}, status=400)
    keys = [t[0] for t in SYNC_TABLES]
    if after_table and after_table not in keys:
        return Response({'error': 'Invalid "after_table" value'}, status=400)
    first_page = after_table is None

    tables, deleted = {}, {}
    used = 0
    next_cursor = None
    skipping = after_table is not None
    for key, model, serializer_class, soft_delete in SYNC_TABLES:
        if skipping:
            if key != after_table:
                continue          # sent in an earlier page
            skipping = False
        if member.role == 'caller' and key in NOT_FOR_CALLERS:
            continue
        resuming = key == after_table and after_ts is not None
        if limit is not None and used >= limit:
            next_cursor = {'table': key, 'ts': None, 'id': None}
            break

        qs = model.objects.filter(church_id=member.church_id)
        if key in PERSONAL_TABLES:
            qs = qs.filter(created_by=member.id)
        live = qs.filter(deleted_at__isnull=True) if soft_delete else qs
        replace_all = key in REPLACE_TABLES
        if since is not None and not replace_all:
            live = live.filter(updated_at__gte=since)

        if replace_all or limit is None:
            tables[key] = serializer_class(live, many=True).data
            used += len(tables[key])
        else:
            if resuming:
                live = live.filter(Q(updated_at__gt=after_ts) | Q(updated_at=after_ts, id__gt=after_id))
            room = limit - used
            rows = list(live.order_by('updated_at', 'id')[:room + 1])
            more = len(rows) > room
            rows = rows[:room]
            tables[key] = serializer_class(rows, many=True).data
            used += len(rows)
            if more:
                last = rows[-1]
                next_cursor = {'table': key, 'ts': last.updated_at.isoformat(), 'id': str(last.id)}

        # the deleted ids are small: sent once, together with the first piece of the table
        if soft_delete and since is not None and not resuming:
            deleted[key] = [
                str(pk) for pk in qs.filter(deleted_at__isnull=False, deleted_at__gte=since)
                .values_list('id', flat=True)
            ]
        else:
            deleted[key] = []
        if next_cursor:
            break

    return Response({
        'server_time': server_time.isoformat(),
        'full': since is None and first_page,   # only the first page may clear the device
        'replace': REPLACE_TABLES if first_page or limit is None else [],  # lookup lists come whole, in the first pages
        'tables': tables,
        'deleted': deleted,
        'next': next_cursor,
    })


# ==========================================================
# ADMIN DASHBOARD (security_invoker)
# ==========================================================
@api_view(['GET'])
@permission_classes([IsAdminRole])
def admin_dashboard(request):
    with connection.cursor() as cursor:
        cursor.execute("SELECT * FROM public.admin_dashboard_stats;")
        row = cursor.fetchone()

    if not row:
        return Response({'error': 'No stats'}, status=404)

    return Response({
        'total_families': row[0],
        'visited_last_30_days': row[1],
        'never_visited': row[2],
    })