from django.db import models


class Church(models.Model):
    id = models.UUIDField(primary_key=True)
    name = models.TextField(blank=True, null=True)
    app_name = models.TextField(blank=True, null=True)   # the app name shown to this church's members
    logo_url = models.TextField(blank=True, null=True)   # public https link of the church logo
    created_at = models.DateTimeField(blank=True, null=True)
    updated_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'churches'


class Member(models.Model):
    id = models.UUIDField(primary_key=True)
    church_id = models.UUIDField(blank=True, null=True)
    email = models.TextField(blank=True, null=True)
    full_name = models.TextField(blank=True, null=True)  # shown as "visited by"
    role = models.TextField(blank=True, null=True)  # admin, servant, viewer
    active = models.BooleanField(blank=True, null=True)
    can_delete_locations = models.BooleanField(default=False)  # granted (in Supabase) to a few admins only
    delete_mode = models.BooleanField(default=False)           # the admin's own on/off switch for that power
    created_at = models.DateTimeField(blank=True, null=True)
    updated_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'members'


class Area(models.Model):
    id = models.UUIDField(primary_key=True)
    church_id = models.UUIDField(blank=True, null=True)
    area_no = models.TextField(blank=True, null=True)
    kind = models.TextField(default='own')  # 'own' = one of our areas, 'other_church' = a church families moved to
    name = models.TextField(blank=True, null=True)  # the church name (other_church only)
    created_at = models.DateTimeField(blank=True, null=True)
    updated_at = models.DateTimeField(blank=True, null=True)
    updated_by = models.UUIDField(blank=True, null=True)
    deleted_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'areas'


class Street(models.Model):
    id = models.UUIDField(primary_key=True)
    church_id = models.UUIDField(blank=True, null=True)
    area_id = models.UUIDField(blank=True, null=True)
    name = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)
    updated_at = models.DateTimeField(blank=True, null=True)
    updated_by = models.UUIDField(blank=True, null=True)
    deleted_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'streets'


class Building(models.Model):
    id = models.UUIDField(primary_key=True)
    church_id = models.UUIDField(blank=True, null=True)
    street_id = models.UUIDField(blank=True, null=True)
    house_no = models.TextField(blank=True, null=True)
    direction = models.TextField(blank=True, null=True)
    notes = models.TextField(blank=True, null=True)
    lat = models.FloatField(blank=True, null=True)
    lng = models.FloatField(blank=True, null=True)
    location_accuracy = models.FloatField(blank=True, null=True)
    maps_url = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)
    updated_at = models.DateTimeField(blank=True, null=True)
    updated_by = models.UUIDField(blank=True, null=True)
    deleted_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'buildings'


class LookupValue(models.Model):
    id = models.UUIDField(primary_key=True)
    church_id = models.UUIDField(blank=True, null=True)
    list_key = models.TextField(blank=True, null=True)
    code = models.TextField(blank=True, null=True)
    label = models.TextField(blank=True, null=True)
    label_f = models.TextField(blank=True, null=True)
    active = models.BooleanField(blank=True, null=True)
    sort_order = models.IntegerField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)
    updated_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'lookup_values'


class Family(models.Model):
    id = models.UUIDField(primary_key=True)
    church_id = models.UUIDField(blank=True, null=True)
    building_id = models.UUIDField(blank=True, null=True)
    family_name = models.TextField(blank=True, null=True)
    floor_no = models.TextField(blank=True, null=True)
    apartment_no = models.TextField(blank=True, null=True)
    primary_phone = models.TextField(blank=True, null=True)
    landline = models.TextField(blank=True, null=True)
    membership_no = models.TextField(blank=True, null=True)
    contract_type_id = models.UUIDField(blank=True, null=True)
    notes = models.TextField(blank=True, null=True)
    last_visit_on = models.DateField(blank=True, null=True)
    moved = models.BooleanField(default=False)  # the family moved to another church
    extra = models.JSONField(blank=True, null=True)
    import_key = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)
    updated_at = models.DateTimeField(blank=True, null=True)
    updated_by = models.UUIDField(blank=True, null=True)
    deleted_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'families'


class Person(models.Model):
    id = models.UUIDField(primary_key=True)
    church_id = models.UUIDField(blank=True, null=True)
    family_id = models.UUIDField(blank=True, null=True)
    person_no = models.TextField(blank=True, null=True)
    full_name = models.TextField(blank=True, null=True)
    gender = models.TextField(blank=True, null=True)  # male / female
    relation_id = models.UUIDField(blank=True, null=True)
    status_id = models.UUIDField(blank=True, null=True)
    marital_status_id = models.UUIDField(blank=True, null=True)
    job = models.TextField(blank=True, null=True)
    confessor_id = models.UUIDField(blank=True, null=True)
    birth_date = models.DateField(blank=True, null=True)
    extra = models.JSONField(blank=True, null=True)
    import_key = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)
    updated_at = models.DateTimeField(blank=True, null=True)
    updated_by = models.UUIDField(blank=True, null=True)
    deleted_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'people'


class FamilyPhone(models.Model):
    id = models.UUIDField(primary_key=True)
    church_id = models.UUIDField(blank=True, null=True)
    family_id = models.UUIDField(blank=True, null=True)
    person_id = models.UUIDField(blank=True, null=True)
    phone = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)
    updated_at = models.DateTimeField(blank=True, null=True)
    updated_by = models.UUIDField(blank=True, null=True)
    deleted_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'family_phones'


class Visit(models.Model):
    id = models.UUIDField(primary_key=True)
    church_id = models.UUIDField(blank=True, null=True)
    family_id = models.UUIDField(blank=True, null=True)
    status_id = models.UUIDField(blank=True, null=True)
    visited_on = models.DateField(blank=True, null=True)
    notes = models.TextField(blank=True, null=True)
    created_by = models.UUIDField(blank=True, null=True)  # the member who registered the visit
    created_at = models.DateTimeField(blank=True, null=True)
    updated_at = models.DateTimeField(blank=True, null=True)
    updated_by = models.UUIDField(blank=True, null=True)
    deleted_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'visits'


class FamilyInternalNote(models.Model):
    id = models.UUIDField(primary_key=True)
    church_id = models.UUIDField(blank=True, null=True)
    family_id = models.UUIDField(blank=True, null=True)
    note = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)
    updated_at = models.DateTimeField(blank=True, null=True)
    updated_by = models.UUIDField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'family_internal_notes'

class CallLog(models.Model):
    """One phone call made by a call-center member to a family (the daily report is built from these rows)."""
    id = models.UUIDField(primary_key=True)
    church_id = models.UUIDField(blank=True, null=True)
    family_id = models.UUIDField(blank=True, null=True)
    outcome = models.TextField()  # updated / callback / busy / no_answer
    note = models.TextField(blank=True, null=True)
    callback_on = models.DateField(blank=True, null=True)  # when to call again (outcome = callback)
    created_by = models.UUIDField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'call_logs'


class PersonEvent(models.Model):
    """A church-life event of one person: confession, communion ... (visits stay in `visits`, they belong to a family)."""
    id = models.UUIDField(primary_key=True)
    church_id = models.UUIDField(blank=True, null=True)
    person_id = models.UUIDField(blank=True, null=True)
    kind = models.TextField(default='confession')      # confession / communion
    event_on = models.DateField(blank=True, null=True)
    confessor_id = models.UUIDField(blank=True, null=True)  # the priest (lookup value) who heard it
    notes = models.TextField(blank=True, null=True)
    created_by = models.UUIDField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)
    updated_at = models.DateTimeField(blank=True, null=True)
    updated_by = models.UUIDField(blank=True, null=True)
    deleted_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'person_events'


class CommunionMember(models.Model):
    """A person on the communion follow-up list ("المتناولون"). Each communion itself is a person_events row (kind='communion')."""
    id = models.UUIDField(primary_key=True)
    church_id = models.UUIDField(blank=True, null=True)
    person_id = models.UUIDField(blank=True, null=True)
    note = models.TextField(blank=True, null=True)           # e.g. "يفضل الاتصال مساءً"
    status = models.TextField(default='active')               # active / archived
    archive_reason = models.TextField(blank=True, null=True)  # deceased / recovered
    archived_on = models.DateField(blank=True, null=True)
    created_by = models.UUIDField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)
    updated_at = models.DateTimeField(blank=True, null=True)
    updated_by = models.UUIDField(blank=True, null=True)
    deleted_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'communion_members'


class Appointment(models.Model):
    """A personal agenda entry ("مواعيدي"): a planned visit, a meeting, or a communion. Only its owner sees it."""
    id = models.UUIDField(primary_key=True)
    church_id = models.UUIDField(blank=True, null=True)
    kind = models.TextField()                                   # visit / meeting / communion
    starts_on = models.DateField()
    starts_time = models.TimeField(blank=True, null=True)
    family_id = models.UUIDField(blank=True, null=True)         # visit (and the family of a communion person)
    person_id = models.UUIDField(blank=True, null=True)         # communion
    title = models.TextField(blank=True, null=True)             # name shown on the card (family / person / meeting title)
    place = models.TextField(blank=True, null=True)             # meetings
    note = models.TextField(blank=True, null=True)
    status = models.TextField(default='planned')                # planned / done
    done_at = models.DateTimeField(blank=True, null=True)
    created_by = models.UUIDField(blank=True, null=True)
    created_at = models.DateTimeField(blank=True, null=True)
    updated_at = models.DateTimeField(blank=True, null=True)
    updated_by = models.UUIDField(blank=True, null=True)
    deleted_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'appointments'
