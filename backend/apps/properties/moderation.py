from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import serializers, generics
from rest_framework.response import Response
from apps.users.permissions import IsAdminRole
from .models import Property


class Decision(serializers.ModelSerializer):
    moderation_status = serializers.ChoiceField(choices=["APPROVED", "REJECTED"])

    class Meta:
        model = Property
        fields = ["moderation_status", "moderation_note"]


class Moderate(generics.GenericAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = Decision

    @transaction.atomic
    def post(self, request, pk):
        prop = get_object_or_404(Property.objects.select_for_update(), pk=pk)
        data = self.get_serializer(prop, data=request.data)
        data.is_valid(raise_exception=True)
        data.save(moderation_note=data.validated_data.get("moderation_note", ""))
        return Response(data.data)
