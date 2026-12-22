"""Shared helpers: errors, admin protection, request validation."""
import secrets
from functools import wraps

from flask import jsonify, request
from werkzeug.exceptions import HTTPException

import config


class ApiError(Exception):
    def __init__(self, status, msg):
        self.status, self.msg = status, msg


def register_error_handlers(app):
    @app.errorhandler(ApiError)
    def api_error(e):
        return jsonify(error=e.msg), e.status

    @app.errorhandler(HTTPException)
    def http_error(e):
        return jsonify(error=e.description), e.code


def admin_only(f):
    """Require the X-Admin-Key header to match ADMIN_KEY."""
    @wraps(f)
    def wrapper(*a, **kw):
        provided = request.headers.get("X-Admin-Key", "")
        # print(provided)
        if not config.ADMIN_KEY or not secrets.compare_digest(provided, config.ADMIN_KEY):
            raise ApiError(401, "Invalid admin key")
        return f(*a, **kw)
    return wrapper


def body():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ApiError(400, "JSON body required")
    return data


def num(data, key, lo=0, hi=None, default=None):
    v = data.get(key, default)
    if isinstance(v, bool) or not isinstance(v, int) or v < lo or (hi is not None and v > hi):
        raise ApiError(422, f"'{key}' must be an integer" + (f" between {lo} and {hi}" if hi else f" >= {lo}"))
    return v


def text(data, key, min_len=1, default=None):
    v = data.get(key, default)
    if not isinstance(v, str) or len(v.strip()) < min_len:
        raise ApiError(422, f"'{key}' is required")
    return v.strip()
