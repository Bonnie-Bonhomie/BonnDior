"""Products: public listing, admin create / update / delete."""
from flask import Blueprint, jsonify

from database import db
from utils import ApiError, admin_only, body, num, text

bp = Blueprint("products", __name__, url_prefix="/api/products")


def _fields(data):
    return (text(data, "name"), text(data, "tagline", 0, ""), num(data, "price"),
            text(data, "image_url", 0, ""), num(data, "stock", default=0),
            int(bool(data.get("active", True))), text(data, "hover_image", 0, ""))


def _one(pid):
    return jsonify(dict(db().execute("SELECT * FROM products WHERE id=?", (pid,)).fetchone()))


@bp.get("")
def list_products():
    return jsonify([dict(r) for r in db().execute("SELECT * FROM products WHERE active=1 ORDER BY id")])


@bp.get("/admin")
@admin_only
def list_admin_products():
    return jsonify([dict(r) for r in db().execute("SELECT * FROM products ORDER BY id")])


@bp.get("/<int:pid>")
def get_product(pid):
    r = db().execute("SELECT * FROM products WHERE id=? AND active=1", (pid,)).fetchone()
    if not r:
        raise ApiError(404, "Product not found")
    return jsonify(dict(r))


@bp.post("")
@admin_only
def create_product():
    cur = db().execute("""INSERT INTO products(name,tagline,price,image_url,stock,active,hover_image)
                          VALUES(?,?,?,?,?,?,?)""", _fields(body()))
    return _one(cur.lastrowid), 201


@bp.put("/<int:pid>")
@admin_only
def update_product(pid):
    cur = db().execute("""UPDATE products SET name=?,tagline=?,price=?,image_url=?,stock=?,active=?,hover_image=?
                          WHERE id=?""", (*_fields(body()), pid))
    if not cur.rowcount:
        raise ApiError(404, "Product not found")
    return _one(pid)


@bp.delete("/<int:pid>")
@admin_only
def delete_product(pid):
    """Soft delete so past orders keep their history."""
    db().execute("UPDATE products SET active=0 WHERE id=?", (pid,))
    return "", 204
