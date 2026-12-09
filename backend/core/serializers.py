from rest_framework import serializers
from .models import (
    Area, Street, Building, Family, Person,
    FamilyPhone, Visit, LookupValue, FamilyInternalNote, Member, PersonEvent, CommunionMember, Appointment
)


class AreaSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(required=False)  # created on the device

    class Meta:
        model = Area
        fields = '__all__'

    def validate(self, attrs):
        kind = attrs.get('kind', getattr(self.instance, 'kind', 'own'))
        if kind not in ('own', 'other_church'):
            raise serializers.ValidationError({'kind': ['Must be own or other_church']})
        label = attrs.get('name') if kind == 'other_church' else attrs.get('area_no')
        if self.instance is None and not (label or '').strip():
            raise serializers.ValidationError({'name' if kind == 'other_church' else 'area_no': ['Required']})
        return attrs


class StreetSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(required=False)  # created on the device

    class Meta:
        model = Street
        fields = '__all__'

    def validate(self, attrs):
        if self.instance is None and not (attrs.get('name') or '').strip():
            raise serializers.ValidationError({'name': ['Required']})
        return attrs


class BuildingSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(required=False)  # created on the device

    class Meta:
        model = Building
        fields = '__all__'

    def validate(self, attrs):
        """
        The GPS position sent by the app: real ranges, and latitude/longitude always
        come together (also when only one of them is sent in an edit).
        """
        inst = self.instance
        lat = attrs['lat'] if 'lat' in attrs else getattr(inst, 'lat', None)
        lng = attrs['lng'] if 'lng' in attrs else getattr(inst, 'lng', None)
        acc = attrs['location_accuracy'] if 'location_accuracy' in attrs else getattr(inst, 'location_accuracy', None)

        errors = {}
        # written as "not (a <= x <= b)" so NaN / infinity are rejected too
        if lat is not None and not (-90 <= lat <= 90):
            errors['lat'] = ['Latitude must be between -90 and 90']
        if lng is not None and not (-180 <= lng <= 180):
            errors['lng'] = ['Longitude must be between -180 and 180']
        if (lat is None) != (lng is None):
            errors['lat'] = errors.get('lat', ['Latitude and longitude must be sent together'])
        if acc is not None and not (0 <= acc <= 1_000_000):
            errors['location_accuracy'] = ['Accuracy must be between 0 and 1,000,000 metres']
        if errors:
            raise serializers.ValidationError(errors)

        if lat is None and lng is None and ('lat' in attrs or 'lng' in attrs):
            attrs['location_accuracy'] = None   # position removed -> its accuracy goes too
        return attrs


class LookupValueSerializer(serializers.ModelSerializer):
    class Meta:
        model = LookupValue
        fields = '__all__'


class FamilySerializer(serializers.ModelSerializer):
    # The app creates the UUID on the device (so a family can be saved offline
    # and re-sent safely). If it is not sent, the server generates one.
    id = serializers.UUIDField(required=False)

    class Meta:
        model = Family
        fields = '__all__'


class PersonSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(required=False)  # created on the device

    class Meta:
        model = Person
        fields = '__all__'


class FamilyPhoneSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(required=False)  # created on the device

    class Meta:
        model = FamilyPhone
        fields = '__all__'


class CreatedByNameMixin(serializers.Serializer):
    """created_by_name = the member who registered the row (cached per request)."""
    created_by_name = serializers.SerializerMethodField()

    def get_created_by_name(self, obj):
        if not obj.created_by:
            return ''
        cache = self.context.setdefault('_member_names', {})
        if obj.created_by not in cache:
            m = Member.objects.filter(pk=obj.created_by).first()
            cache[obj.created_by] = ((m.full_name or '').strip() or (m.email or '').split('@')[0]) if m else ''
        return cache[obj.created_by]


class VisitSerializer(CreatedByNameMixin, serializers.ModelSerializer):
    id = serializers.UUIDField(required=False)  # created on the device

    class Meta:
        model = Visit
        fields = '__all__'
        read_only_fields = ['created_by']  # set by the server from the logged-in member


class FamilyInternalNoteSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(required=False)  # created on the device

    class Meta:
        model = FamilyInternalNote
        fields = '__all__'


class PersonEventSerializer(CreatedByNameMixin, serializers.ModelSerializer):
    id = serializers.UUIDField(required=False)  # created on the device

    class Meta:
        model = PersonEvent
        fields = '__all__'
        read_only_fields = ['created_by']  # set by the server from the logged-in member

    def validate_kind(self, value):
        if value not in ('confession', 'communion'):
            raise serializers.ValidationError('نوع غير معروف')
        return value


class CommunionMemberSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(required=False)  # created on the device

    class Meta:
        model = CommunionMember
        fields = '__all__'
        read_only_fields = ['created_by']

    def validate_status(self, value):
        if value not in ('active', 'archived'):
            raise serializers.ValidationError('حالة غير معروفة')
        return value

    def validate_archive_reason(self, value):
        if value and value not in ('deceased', 'recovered'):
            raise serializers.ValidationError('سبب غير معروف')
        return value


class AppointmentSerializer(serializers.ModelSerializer):
    id = serializers.UUIDField(required=False)  # created on the device

    class Meta:
        model = Appointment
        fields = '__all__'
        read_only_fields = ['created_by']

    def validate_kind(self, value):
        if value not in ('visit', 'meeting', 'communion', 'confession'):
            raise serializers.ValidationError('نوع غير معروف')
        return value

    def validate_status(self, value):
        if value not in ('planned', 'done'):
            raise serializers.ValidationError('حالة غير معروفة')
        return value
