"""Registers every route group (blueprint) on the app."""
from .cart import bp as cart_bp
from .orders import bp as orders_bp
from .products import bp as products_bp


def register_routes(app):
    for bp in (products_bp, cart_bp, orders_bp):
        app.register_blueprint(bp)
