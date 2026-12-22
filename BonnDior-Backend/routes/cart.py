"""Cart: create a cart, add / change / remove items. Totals are always computed from DB prices."""
import secrets

from flask import Blueprint, jsonify

import config
from database import db, now
from utils import ApiError, body, num

bp = Blueprint("cart", __name__, url_prefix="/api/cart")


def cart_view(cid):
    """Full cart with line totals, subtotal, shipping and total (also used by checkout)."""
    con = db()
    if not con.execute("SELECT 1 FROM carts WHERE id=?", (cid,)).fetchone():
        raise ApiError(404, "Cart not found")
    rows = con.execute("""SELECT p.id product_id, p.name, p.price, p.image_url, p.stock, c.qty
                          FROM cart_items c JOIN products p ON p.id=c.product_id
                          WHERE c.cart_id=? ORDER BY p.id""", (cid,)).fetchall()
    items = [{**dict(r), "line_total": r["price"] * r["qty"]} for r in rows]
    sub = sum(i["line_total"] for i in items)
    ship = 0 if (not items or sub >= config.FREE_SHIPPING_FROM) else config.SHIPPING_FEE
    return {"cart_id": cid, "items": items, "count": sum(i["qty"] for i in items),
            "subtotal": sub, "shipping": ship, "total": sub + ship}


@bp.post("")
def new_cart():
    cid = secrets.token_urlsafe(16)
    db().execute("INSERT INTO carts VALUES(?,?)", (cid, now()))
    return jsonify(cart_view(cid)), 201


@bp.get("/<cid>")
def get_cart(cid):
    return jsonify(cart_view(cid))


@bp.post("/<cid>/items")
def add_item(cid):
    cart_view(cid)
    data = body()
    pid, qty = num(data, "product_id", 1), num(data, "qty", 1, 20, 1)
    p = db().execute("SELECT stock FROM products WHERE id=? AND active=1", (pid,)).fetchone()
    if not p:
        raise ApiError(404, "Product not found")
    cur = db().execute("SELECT qty FROM cart_items WHERE cart_id=? AND product_id=?", (cid, pid)).fetchone()
    total = (cur["qty"] if cur else 0) + qty
    if total > p["stock"]:
        raise ApiError(409, f"Only {p['stock']} in stock")
    db().execute("""INSERT INTO cart_items VALUES(?,?,?)
                    ON CONFLICT(cart_id,product_id) DO UPDATE SET qty=excluded.qty""", (cid, pid, total))
    return jsonify(cart_view(cid))


@bp.patch("/<cid>/items/<int:pid>")
def set_qty(cid, pid):
    cart_view(cid)
    qty = num(body(), "qty", 1, 20)
    p = db().execute("SELECT stock FROM products WHERE id=?", (pid,)).fetchone()
    if not p:
        raise ApiError(404, "Product not found")
    if qty > p["stock"]:
        raise ApiError(409, f"Only {p['stock']} in stock")
    cur = db().execute("UPDATE cart_items SET qty=? WHERE cart_id=? AND product_id=?", (qty, cid, pid))
    if not cur.rowcount:
        raise ApiError(404, "Item not in cart")
    return jsonify(cart_view(cid))


@bp.delete("/<cid>/items/<int:pid>")
def remove_item(cid, pid):
    cart_view(cid)
    db().execute("DELETE FROM cart_items WHERE cart_id=? AND product_id=?", (cid, pid))
    return jsonify(cart_view(cid))


@bp.delete("/<cid>")
def clear_cart(cid):
    cart_view(cid)
    db().execute("DELETE FROM cart_items WHERE cart_id=?", (cid,))
    return jsonify(cart_view(cid))
