from django.conf import settings
from django.db import models
from django.db.models import Q


class Report(models.Model):
    # A hidden item retains one anonymous marker until restored or deleted.
    reporter = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, on_delete=models.CASCADE)
    note = models.ForeignKey('notes.Note', null=True, on_delete=models.CASCADE, related_name='reports')
    comment = models.ForeignKey('notes.Comment', null=True, on_delete=models.CASCADE, related_name='reports')
    reason = models.CharField(max_length=16)
    created_at = models.DateTimeField(auto_now_add=True)
    hidden = models.BooleanField(default=False)

    class Meta:
        constraints = [
            models.CheckConstraint(condition=Q(note__isnull=True) ^ Q(comment__isnull=True),
                                   name='one_report_target'),
            models.CheckConstraint(condition=Q(hidden=True, reporter__isnull=True) |
                                   Q(hidden=False, reporter__isnull=False), name='anonymous_hidden_marker'),
            *[models.UniqueConstraint(fields=['reporter', kind], name=f'one_report_per_{kind}')
              for kind in ('note', 'comment')],
            *[models.UniqueConstraint(fields=[kind], condition=Q(hidden=True), name=f'one_hidden_{kind}')
              for kind in ('note', 'comment')],
        ]


class DailyTraffic(models.Model):
    day = models.DateField(primary_key=True)
    openings = models.PositiveBigIntegerField(default=0)
    navigations = models.PositiveBigIntegerField(default=0)
