from django.db import transaction
from django.db.models import Q, Count
from django.shortcuts import get_object_or_404
from rest_framework import serializers, viewsets, permissions
from rest_framework.decorators import action
from rest_framework.response import Response
from drf_spectacular.utils import extend_schema
from apps.properties.models import Property
from .models import Conversation, Message, Notification
from .tasks import message_notice


class ChatSerializer(serializers.ModelSerializer):
    title = serializers.CharField(source="property.title", read_only=True)
    unread = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Conversation
        fields = ["id", "property", "title", "owner", "guest", "updated_at", "unread"]


class StartSerializer(serializers.Serializer):
    property_id = serializers.UUIDField()
    initial_message = serializers.CharField(required=False, max_length=2000)


class MessageSerializer(serializers.ModelSerializer):
    class Meta:
        model = Message
        fields = ["id", "sender", "text", "is_read", "created_at"]
        read_only_fields = ["sender", "is_read"]


def send(chat, user, text):
    message = chat.messages.create(sender=user, text=text)
    chat.save(update_fields=["updated_at"])
    transaction.on_commit(lambda: message_notice.delay(message.pk), robust=True)
    return message


class Chats(viewsets.ReadOnlyModelViewSet):
    serializer_class = ChatSerializer
    permission_classes = [permissions.IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        user = self.request.user
        if not user.is_authenticated:
            return Conversation.objects.none()
        return (
            Conversation.objects.filter(Q(owner=user) | Q(guest=user))
            .select_related("property")
            .annotate(unread=Count("messages", filter=Q(messages__is_read=False) & ~Q(messages__sender=user)))
            .order_by("-updated_at")
        )

    @extend_schema(request=StartSerializer, responses={201: ChatSerializer})
    @transaction.atomic
    def create(self, request):
        data = StartSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        prop = get_object_or_404(
            Property, pk=data.validated_data["property_id"], is_active=True, moderation_status="APPROVED"
        )
        if prop.owner_id == request.user.pk:
            raise serializers.ValidationError({"detail": "Cannot message yourself."})
        chat, created = Conversation.objects.get_or_create(
            property=prop, guest=request.user, owner=prop.owner
        )
        if text := data.validated_data.get("initial_message"):
            send(chat, request.user, text)
        return Response(ChatSerializer(chat).data, status=201 if created else 200)

    @extend_schema(methods=["GET"], responses=MessageSerializer(many=True))
    @extend_schema(methods=["POST"], request=MessageSerializer, responses={201: MessageSerializer})
    @action(detail=True, methods=["get", "post"])
    @transaction.atomic
    def messages(self, request, pk=None):
        chat = self.get_object()
        if request.method == "GET":
            return Response(MessageSerializer(chat.messages.all(), many=True).data)
        data = MessageSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        return Response(
            MessageSerializer(send(chat, request.user, data.validated_data["text"])).data, status=201
        )

    @action(detail=True, methods=["patch"])
    def read(self, request, pk=None):
        chat = self.get_object()
        chat.messages.exclude(sender=request.user).update(is_read=True)
        Notification.objects.filter(user=request.user, target=f"/messages?id={chat.pk}").update(is_read=True)
        return Response(status=204)


class NoticeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Notification
        fields = ["id", "title", "event", "target", "is_read", "created_at"]


class Notices(viewsets.ReadOnlyModelViewSet):
    permission_classes = [permissions.IsAuthenticated]
    serializer_class = NoticeSerializer
    pagination_class = None

    def get_queryset(self):
        return (
            Notification.objects.filter(user=self.request.user)
            if self.request.user.is_authenticated
            else Notification.objects.none()
        )

    @action(detail=False, methods=["patch"])
    def read(self, request):
        self.get_queryset().update(is_read=True)
        return Response(status=204)
