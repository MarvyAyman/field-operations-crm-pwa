"""Activity feed for the admins: who MOVED or DELETED a family / building / street / area / person, and when.
Every change reaches the server through a normal save of the row, so a pre_save / post_save pair is enough to notice it
(a bulk QuerySet.update() would not fire them — the sync saves rows one by one).
Logging must never break a save: everything here is wrapped so that a failure is only printed."""
import uuid
from datetime import timedelta

from django.db.models.signals import post_save, pre_save
from django.utils import timezone
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from django.db import models

from .models import Area, Building, Family, Member, Person, Street
from .permissions import get_active_member


class ActivityLog(models.Model):
    id = models.UUIDField(primary_key=True)
    church_id = models.UUIDField()
    actor_id = models.UUIDField(blank=True, null=True)
    action = models.TextField()        # moved | deleted
    kind = models.TextField()          # family | building | street | area | person
    entity_id = models.UUIDField()
    label = models.TextField(blank=True, default='')    # the family's name, «مبنى 12», …
    detail = models.TextField(blank=True, default='')   # where it is now (moved) / where it was (deleted)
    source = models.TextField(blank=True, default='')   # where it was before (moved)
    created_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'activity_log'
        app_label = 'core'


KINDS = {Family: 'family', Building: 'building', Street: 'street', Area: 'area', Person: 'person'}


def _area_text(a):
    if a is None:
        return ''
    if getattr(a, 'kind', None) == 'other_church':
        return a.name or 'كنيسة'
    return f'منطقة {a.area_no or ""}'.strip()


def _street_chain(street_id):
    s = Street.objects.filter(pk=street_id).first() if street_id else None
    if s is None:
        return ''
    area = Area.objects.filter(pk=s.area_id).first()
    return ' › '.join(x for x in (_area_text(area), s.name) if x)


def _building_chain(building_id):
    b = Building.objects.filter(pk=building_id).first() if building_id else None
    if b is None:
        return ''
    return ' › '.join(x for x in (_street_chain(b.street_id), f'مبنى {b.house_no}' if b.house_no else '') if x)


def _label(instance):
    if isinstance(instance, Family):
        return instance.family_name or ''
    if isinstance(instance, Person):
        return instance.full_name or ''
    if isinstance(instance, Building):
        return f'مبنى {instance.house_no}' if instance.house_no else 'مبنى'
    if isinstance(instance, Street):
        return instance.name or ''
    return _area_text(instance)


def _where(instance, building_id=None, street_id=None, area_id=None):
    """The place text for the row (or for a given parent id, when it moved)."""
    if isinstance(instance, Family):
        return _building_chain(building_id if building_id is not None else instance.building_id)
    if isinstance(instance, Building):
        return _street_chain(street_id if street_id is not None else instance.street_id)
    if isinstance(instance, Street):
        return _area_text(Area.objects.filter(pk=area_id if area_id is not None else instance.area_id).first())
    if isinstance(instance, Person):
        f = Family.objects.filter(pk=instance.family_id).first()
        return f.family_name if f else ''
    return ''


def _remember(sender, instance, **kwargs):
    try:
        instance._activity_old = None if instance._state.adding else sender.objects.filter(pk=instance.pk).values().first()
    except Exception as exc:  # noqa: BLE001
        print('activity pre_save failed:', exc)
        instance._activity_old = None


def _record(sender, instance, created=False, **kwargs):
    try:
        old = getattr(instance, '_activity_old', None)
        if created or not old or not instance.church_id:
            return
        events = []
        if old.get('deleted_at') is None and instance.deleted_at is not None:
            events.append(('deleted', _where(instance), ''))
        elif instance.deleted_at is None:
            if isinstance(instance, Family) and (old.get('building_id') != instance.building_id or bool(old.get('moved')) != bool(getattr(instance, 'moved', False))):
                events.append(('moved', _where(instance), _where(instance, building_id=old.get('building_id'))))
            elif isinstance(instance, Building) and old.get('street_id') != instance.street_id:
                events.append(('moved', _where(instance), _where(instance, street_id=old.get('street_id'))))
            elif isinstance(instance, Street) and old.get('area_id') != instance.area_id:
                events.append(('moved', _where(instance), _where(instance, area_id=old.get('area_id'))))
        for action, detail, source in events:
            ActivityLog.objects.create(
                id=uuid.uuid4(), church_id=instance.church_id, actor_id=getattr(instance, 'updated_by', None), action=action,
                kind=KINDS[type(instance)], entity_id=instance.pk, label=_label(instance), detail=detail, source=source, created_at=timezone.now(),
            )
    except Exception as exc:  # noqa: BLE001
        print('activity post_save failed:', exc)


def connect():
    for model in KINDS:
        pre_save.connect(_remember, sender=model, dispatch_uid=f'activity_pre_{model.__name__}')
        post_save.connect(_record, sender=model, dispatch_uid=f'activity_post_{model.__name__}')


GROUP_WINDOW = timedelta(minutes=10)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def activity_feed(request):
    """Admin only. The last ?days= (default 14) of moves and deletions; a bulk change (one person moving 30 families to a building,
    deleting a building with its families) is ONE item: {id, at, actor_name, action, kind, count, labels[], detail, source}."""
    member = get_active_member(request.user)
    if member is None or member.role != 'admin':
        raise PermissionDenied('Forbidden')
    try:
        days = max(1, min(60, int(request.query_params.get('days', 14))))
    except ValueError:
        days = 14
    logs = list(ActivityLog.objects.filter(church_id=member.church_id, created_at__gte=timezone.now() - timedelta(days=days)).order_by('-created_at')[:2000])
    names = {m.id: (getattr(m, 'full_name', None) or m.email) for m in Member.objects.filter(id__in={l.actor_id for l in logs if l.actor_id})}
    groups = []
    for log in logs:
        key = (log.actor_id, log.action, log.kind, log.detail)
        g = next((x for x in groups[-6:] if x['_key'] == key and x['_oldest'] - log.created_at <= GROUP_WINDOW), None)
        if g is None:
            g = {'_key': key, '_oldest': log.created_at, 'id': str(log.id), 'at': log.created_at.isoformat(), 'actor_name': names.get(log.actor_id) or '—',
                 'action': log.action, 'kind': log.kind, 'count': 0, 'labels': [], 'detail': log.detail, 'source': log.source}
            groups.append(g)
        g['count'] += 1
        g['_oldest'] = log.created_at
        if len(g['labels']) < 5:
            g['labels'].append(log.label)
    for g in groups:
        g.pop('_key'), g.pop('_oldest')
        if g['count'] > 1:
            g['source'] = ''
    return Response(groups[:100])
