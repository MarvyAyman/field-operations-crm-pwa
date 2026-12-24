"""Call-center extras: "when was each family last updated" and "which families are visited today" (to phone them)."""
import uuid

from django.utils import timezone
from django.utils.dateparse import parse_date
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Appointment, CallLog, Family, Member
from .permissions import get_active_member

# how a phone attempt for a visit ended (the same call_logs table the daily report is built from)
NOTICE_OUTCOMES = ('informed', 'busy', 'no_answer')


def _desk_member(request):
    """Call-center staff (and admins, who may look) of an active account."""
    member = get_active_member(request.user)
    if member is None or member.role not in ('caller', 'admin'):
        raise PermissionDenied('Forbidden')
    return member


def _is_uuid(text):
    try:
        uuid.UUID(str(text))
        return True
    except (ValueError, AttributeError, TypeError):
        return False


# the four results of an update call (a call that only told the family "the father visits today" is not one of them)
UPDATE_OUTCOMES = ('updated', 'callback', 'busy', 'no_answer', 'refused')


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def last_updates(request):
    """One row per family that was ever phoned:
    {family_id, last_updated (last «تم التحديث», or null), last_outcome, last_call_at, callback_on, last_visit} — the latest call and its result, and the date of the last registered visit."""
    member = _desk_member(request)
    logs = (
        CallLog.objects.filter(church_id=member.church_id, outcome__in=UPDATE_OUTCOMES, family_id__isnull=False)
        .order_by('created_at')
    )
    rows = {}
    for log in logs:
        if _is_uuid(log.note):      # a «visit today» phone attempt (its note is the appointment id), not an update call
            continue
        fid = str(log.family_id)
        row = rows.setdefault(fid, {'family_id': fid, 'last_updated': None})
        if log.outcome == 'updated':
            row['last_updated'] = log.created_at.isoformat()
        row['last_outcome'] = log.outcome
        row['last_call_at'] = log.created_at.isoformat()
        cb = getattr(log, 'callback_on', None)
        row['callback_on'] = cb.isoformat() if cb else None
    # a registered visit is a data update too: the last visit date of every family (even one never phoned)
    from django.db.models import Max
    from .models import Visit
    for fid, day in (Visit.objects.filter(church_id=member.church_id, deleted_at__isnull=True, visited_on__isnull=False, family_id__isnull=False)
                     .values_list('family_id').annotate(last=Max('visited_on'))):
        row = rows.setdefault(str(fid), {'family_id': str(fid), 'last_updated': None, 'last_outcome': None, 'last_call_at': None, 'callback_on': None})
        row['last_visit'] = day.isoformat()
    return Response(list(rows.values()))


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def visits_of_day(request):
    """The visits booked for ?date= (default today), grouped by the priest/servant who booked them, to tell the families."""
    member = _desk_member(request)
    day = parse_date(request.query_params.get('date') or '') or timezone.localdate()
    appts = list(
        Appointment.objects.filter(church_id=member.church_id, kind='visit', starts_on=day, deleted_at__isnull=True)
        .exclude(family_id__isnull=True).order_by('starts_time', 'title')
    )
    names = {m.id: m.full_name or m.email for m in Member.objects.filter(id__in={a.created_by for a in appts})}
    fams = {f.id: f for f in Family.objects.filter(id__in={a.family_id for a in appts})}

    # the latest phone attempt per appointment (the appointment id is kept in the call's note)
    ids = [str(a.id) for a in appts]
    last = {}
    for log in CallLog.objects.filter(church_id=member.church_id, outcome__in=NOTICE_OUTCOMES, note__in=ids).order_by('created_at'):
        last[log.note] = log
    out = []
    for a in appts:
        f = fams.get(a.family_id)
        log = last.get(str(a.id))
        out.append({
            'appointment_id': str(a.id),
            'family_id': str(a.family_id),
            'family_name': f.family_name if f else a.title,
            'phone': f.primary_phone if f else None,
            'time': str(a.starts_time)[:5] if a.starts_time else None,
            'status': a.status,
            'priest_id': str(a.created_by) if a.created_by else None,
            'priest_name': names.get(a.created_by) or '—',
            'outcome': log.outcome if log else None,
            'outcome_at': log.created_at.isoformat() if log else None,
        })
    return Response({'date': day.isoformat(), 'rows': out})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def notify_family(request):
    """Record how the phone call «father is visiting you today» ended: informed / busy / no_answer."""
    member = _desk_member(request)
    outcome = request.data.get('outcome')
    if outcome not in NOTICE_OUTCOMES:
        raise ValidationError({'outcome': 'Invalid value'})
    appt = Appointment.objects.filter(
        pk=request.data.get('appointment_id') or None, church_id=member.church_id, kind='visit', deleted_at__isnull=True
    ).first()
    if appt is None:
        raise ValidationError({'appointment_id': 'Not found'})
    log = CallLog.objects.create(
        id=uuid.uuid4(), church_id=member.church_id, family_id=appt.family_id, outcome=outcome,
        note=str(appt.id), created_by=member.id, created_at=timezone.now(),
    )
    return Response({'id': str(log.id), 'outcome': outcome, 'outcome_at': log.created_at.isoformat()}, status=201)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def notice_report(request):
    """Admin only. The «افتقاد الأسر» phone calls (telling a family the priest visits today), one row per day per caller:
    [{date, caller_id, caller_name, informed, busy, no_answer, total, families}], newest first."""
    from datetime import timedelta
    member = get_active_member(request.user)
    if member is None or member.role != 'admin':
        raise PermissionDenied('Forbidden')
    try:
        days = max(1, min(60, int(request.query_params.get('days', 14))))
    except ValueError:
        days = 14
    since = timezone.now() - timedelta(days=days)
    logs = CallLog.objects.filter(church_id=member.church_id, outcome__in=NOTICE_OUTCOMES, created_at__gte=since).order_by('created_at')
    names = {}
    rows = {}
    for log in logs:
        if not _is_uuid(log.note):
            continue
        day = timezone.localtime(log.created_at).date().isoformat()
        row = rows.setdefault((day, log.created_by), {'date': day, 'caller_id': str(log.created_by) if log.created_by else None,
                                                    'informed': 0, 'busy': 0, 'no_answer': 0, 'total': 0, '_f': set()})
        row[log.outcome] += 1
        row['total'] += 1
        row['_f'].add(log.family_id)
    for m in Member.objects.filter(id__in={k[1] for k in rows if k[1]}):
        names[m.id] = getattr(m, 'full_name', None) or m.email
    out = []
    for (day, cid), row in rows.items():
        row['families'] = len(row.pop('_f'))
        row['caller_name'] = names.get(cid) or ''
        out.append(row)
    out.sort(key=lambda r: r['date'], reverse=True)
    return Response(out)
