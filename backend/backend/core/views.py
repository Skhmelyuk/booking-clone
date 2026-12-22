from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from django.db import connection
from django.db.utils import OperationalError

class HealthCheckView(APIView):
    def get(self, request):
        db_status = "ok"
        try:
            connection.ensure_connection()
        except OperationalError:
            db_status = "unreachable"

        data = {
            "status": "online",
            "database": db_status,
            "message": "Booking 3D API is up and running"
        }
        
        http_status = status.HTTP_200_OK if db_status == "ok" else status.HTTP_503_SERVICE_UNAVAILABLE
        return Response(data, status=http_status)
        