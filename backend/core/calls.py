"""
Call center: the call log (one row per phone call) and the daily report built from it.

  POST /api/call-logs/                 -> register a call           (caller, admin)
  GET  /api/call-logs/?date=YYYY-MM-DD -> the calls of a day (or ?family=<id>)  (a caller sees his own, an admin sees all)
  GET  /api/call-report/?days=14       -> one row per day per caller with the counts (same visibility)
"""
import uuid
from collections import defaultdict
from datetime import datetime, timedelta

from django.utils import timezone
from rest_framework import mixins, serializers, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from .models import CallLog, Family, Member
from .permissions import IsCaller, get_active_member

OUTCOMES = ('updated', 'callback', 'busy', 'no_answer')


def _visible_calls(member):
    """A caller sees only his own calls; an admin sees everyone's (inside his church)."""
    qs = CallLog.objects.filter(church_id=member.church_id)
    return qs if member.role == 'admin' else qs.filter(created_by=member.id)


def _names(member_ids):
    rows = Member.objects.filter(pk__in=member_ids)
    return {m.id: ((m.full_name or '').strip() or (m.email or '').split('@')[0]) for m in rows}


class CallLogSerializer(serializers.ModelSerializer):
    created_by_name = serializers.SerializerMethodField()

    class Meta:
        model = CallLog
        fields = '__all__'
        read_only_fields = ['id', 'church_id', 'created_by', 'created_at']

    def get_created_by_name(self, obj):
        return self.context.get('names', {}).get(obj.created_by, '')

    def validate_outcome(self, value):
        if value not in OUTCOMES:
            raise serializers.ValidationError('نتيجة غير معروفة')
        return value


class CallLogViewSet(mixins.CreateModelMixin, mixins.ListModelMixin, viewsets.GenericViewSet):
    serializer_class = CallLogSerializer
    permission_classes = [IsCaller]

    def get_queryset(self):
        member = get_active_member(self.request.user)
        qs = _visible_calls(member).order_by('-created_at')
        family = self.request.query_params.get('family')
        if family:
            qs = qs.filter(family_id=family)
        date = self.request.query_params.get('date')
        if date:
            try:
                start = timezone.make_aware(datetime.fromisoformat(date))
            except ValueError:
                raise ValidationError({'date': ['تاريخ غير صحيح (YYYY-MM-DD)']})
            qs = qs.filter(created_at__gte=start, created_at__lt=start + timedelta(days=1))
        return qs

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        if self.action == 'list':
            ctx['names'] = _names({c.created_by for c in self.get_queryset()})
        return ctx

    def perform_create(self, serializer):
        member = get_active_member(self.request.user)
        family = Family.objects.filter(pk=serializer.validated_data.get('family_id'), church_id=member.church_id).first()
        if family is None:
            raise ValidationError({'family_id': ['الأسرة غير موجودة']})
        serializer.save(id=uuid.uuid4(), church_id=member.church_id, created_by=member.id, created_at=timezone.now())


@api_view(['GET'])
@permission_classes([IsCaller])
def call_report(request):
    """Daily report: for every day (newest first) and every caller, how the calls ended."""
    member = get_active_member(request.user)
    try:
        days = max(1, min(int(request.query_params.get('days', 14)), 90))
    except ValueError:
        days = 14
    since = timezone.localtime().replace(hour=0, minute=0, second=0, microsecond=0) - timedelta(days=days - 1)
    calls = list(_visible_calls(member).filter(created_at__gte=since))
    names = _names({c.created_by for c in calls})

    per = defaultdict(lambda: {'updated': 0, 'callback': 0, 'busy': 0, 'no_answer': 0, 'total': 0, 'families': set()})
    for c in calls:
        row = per[(timezone.localtime(c.created_at).date().isoformat(), c.created_by)]
        if c.outcome in OUTCOMES:
            row[c.outcome] += 1
        row['total'] += 1
        row['families'].add(c.family_id)

    report = [
        {
            'date': date, 'caller_id': str(caller), 'caller_name': names.get(caller, ''),
            **{k: v for k, v in row.items() if k != 'families'}, 'families': len(row['families']),
        }
        for (date, caller), row in per.items()
    ]
    report.sort(key=lambda r: (r['date'], r['caller_name']), reverse=True)
    return Response(report)
