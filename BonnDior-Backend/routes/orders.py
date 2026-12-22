"""Checkout, customer order lookup, and admin order management."""
import re
import secrets

from flask import Blueprint, jsonify, request

import config
from database import db, now
from routes.cart import cart_view
from utils import ApiError, admin_only, body, text

bp = Blueprint("orders", __name__, url_prefix="/api")


def order_view(oid):
    o = db().execute("SELECT * FROM orders WHERE id=?", (oid,)).fetchone()
    if not o:
        raise ApiError(404, "Order not found")
    items = [dict(r) for r in db().execute(
        "SELECT product_id,name,price,qty FROM order_items WHERE order_id=?", (oid,))]
    return {**dict(o), "items": items}


# ----- customer -----
@bp.post("/checkout")
def checkout():
    d = body()
    cid = text(d, "cart_id")
    name, phone = text(d, "name", 2), text(d, "phone", 5)
    addr, city, state = text(d, "address", 3), text(d, "city", 2), text(d, "state", 2)
    email = text(d, "email")
    if not re.match(r"^\S+@\S+\.\S+$", email):
        raise ApiError(422, "'email' is invalid")
    pay = d.get("payment")
    if pay not in config.PAYMENTS:
        raise ApiError(422, f"'payment' must be one of {config.PAYMENTS}")

    con = db()
    con.execute("BEGIN IMMEDIATE")  # lock so two buyers can't take the last item
    try:
        cart = cart_view(cid)
        if not cart["items"]:
            raise ApiError(400, "Cart is empty")
        for i in cart["items"]:  # prices and stock always come from the DB, never the client
            cur = con.execute("UPDATE products SET stock=stock-? WHERE id=? AND stock>=? AND active=1",
                              (i["qty"], i["product_id"], i["qty"]))
            if not cur.rowcount:
                raise ApiError(409, f"'{i['name']}' is out of stock")
        oid = "BD-" + secrets.token_hex(3).upper()
        con.execute("INSERT INTO orders VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    (oid, name, email.lower(), phone, addr, city, state, pay,
                     cart["subtotal"], cart["shipping"], cart["total"], "pending", now()))
        con.executemany("INSERT INTO order_items VALUES(?,?,?,?,?)",
                        [(oid, i["product_id"], i["name"], i["price"], i["qty"]) for i in cart["items"]])
        con.execute("DELETE FROM cart_items WHERE cart_id=?", (cid,))
        con.execute("COMMIT")
    except BaseException:
        con.execute("ROLLBACK")
        raise
    return jsonify(order_view(oid)), 201


@bp.get("/orders/<oid>")
def track_order(oid):
    o = order_view(oid)
    if o["email"] != request.args.get("email", "").strip().lower():
        raise ApiError(404, "Order not found")
    return jsonify(o)


# ----- admin -----
@bp.get("/admin/orders")
@admin_only
def all_orders():
    status = request.args.get("status")
    q, args = "SELECT id FROM orders", ()
    if status:
        q, args = q + " WHERE status=?", (status,)
    return jsonify([order_view(r["id"]) for r in db().execute(q + " ORDER BY created_at DESC", args)])


@bp.get("/admin/customers")
@admin_only
def all_customers():
    rows = db().execute("""SELECT orders.email,
                                  (SELECT name FROM orders latest
                                   WHERE latest.email=orders.email
                                   ORDER BY latest.created_at DESC, latest.rowid DESC LIMIT 1) name,
                                  (SELECT phone FROM orders latest
                                   WHERE latest.email=orders.email
                                   ORDER BY latest.created_at DESC, latest.rowid DESC LIMIT 1) phone,
                                  COUNT(*) order_count, SUM(total) total_spent,
                                  MAX(created_at) last_order_at
                           FROM orders GROUP BY orders.email ORDER BY last_order_at DESC""")
    return jsonify([dict(r) for r in rows])


@bp.patch("/admin/orders/<oid>/status")
@admin_only
def set_status(oid):
    status = body().get("status")
    if status not in config.STATUSES:
        raise ApiError(422, f"status must be one of {config.STATUSES}")
    cur = order_view(oid)
    if status == "cancelled" and cur["status"] != "cancelled":  # put stock back
        for i in cur["items"]:
            db().execute("UPDATE products SET stock=stock+? WHERE id=?", (i["qty"], i["product_id"]))
    db().execute("UPDATE orders SET status=? WHERE id=?", (status, oid))
    return jsonify(order_view(oid))
