import hmac
from ipaddress import ip_address

from slowapi import Limiter
from slowapi.util import get_remote_address
from app.config import settings

CLIENT_IP_HEADER = "x-gc-client-ip"
EDGE_TOKEN = hmac.digest(settings.SECRET_KEY.encode(), b"gradchoice-edge-ip-v1", "sha256").hex().encode()


def get_real_ip(request):
    """Use the client IP from our authenticated Pages proxy, or the connection peer."""
    token = request.headers.get("x-gc-edge-token", "").encode()
    if hmac.compare_digest(token, EDGE_TOKEN):
        try:
            return str(ip_address(request.headers.get(CLIENT_IP_HEADER, "")))
        except ValueError:
            pass
    return get_remote_address(request)


limiter = Limiter(key_func=get_real_ip, default_limits=["200/minute"])
