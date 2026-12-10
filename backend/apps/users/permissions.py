from rest_framework import permissions


class IsOwnerOrReadOnly(permissions.BasePermission):
    """Дозвіл на редагування тільки власнику запису або адміністратору."""

    def has_object_permission(self, request, view, obj):
        if request.method in permissions.SAFE_METHODS:
            return True
        return obj.user == request.user or request.user.role == 'ADMIN' or request.user.is_staff


class IsPropertyOwner(permissions.BasePermission):
    """Доступ лише для власників житла (OWNER) або адміністраторів."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.role in ('OWNER', 'ADMIN') or request.user.is_staff)
        )


class IsOwnerOrAdminPermission(IsPropertyOwner):
    """Псевдонім для кабінету власника."""


class IsAdminRole(permissions.BasePermission):
    """Доступ лише для адміністраторів платформи."""

    def has_permission(self, request, view):
        return bool(
            request.user
            and request.user.is_authenticated
            and (request.user.role == 'ADMIN' or request.user.is_staff)
        )
