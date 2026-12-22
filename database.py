"""Database: schema, seed data, connection handling."""
import sqlite3
from datetime import datetime, timezone

from flask import g

import config

SCHEMA = """
CREATE TABLE IF NOT EXISTS products(
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, tagline TEXT DEFAULT '',
  price INTEGER NOT NULL CHECK(price >= 0), image_url TEXT DEFAULT '',
  stock INTEGER NOT NULL DEFAULT 0 CHECK(stock >= 0), active INTEGER NOT NULL DEFAULT 1,
  hover_image TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS carts(id TEXT PRIMARY KEY, created_at TEXT);
CREATE TABLE IF NOT EXISTS cart_items(
  cart_id TEXT REFERENCES carts(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id), qty INTEGER NOT NULL CHECK(qty > 0),
  PRIMARY KEY(cart_id, product_id));
CREATE TABLE IF NOT EXISTS orders(
  id TEXT PRIMARY KEY, name TEXT, email TEXT, phone TEXT, address TEXT, city TEXT, state TEXT,
  payment TEXT, subtotal INTEGER, shipping INTEGER, total INTEGER, status TEXT, created_at TEXT);
CREATE TABLE IF NOT EXISTS order_items(
  order_id TEXT REFERENCES orders(id) ON DELETE CASCADE, product_id INTEGER,
  name TEXT, price INTEGER, qty INTEGER);
"""

SEED = [
    ("Emerald Dome Satchel", "Smooth leather · silver hardware", 85000, 15, "/images/green-satchel.jpg", ""),
    ("Crescent Monogram Hobo", "Monogram canvas · gold clasp", 120000, 10, "/images/hobo-front.jpg", "/images/hobo-back.jpg"),
    ("Geometric Weave Backpack", "Pinwheel print · zip pocket", 65000, 20, "/images/weave-backpack.jpg", ""),
    ("Smile Charm Backpack", "Quilted leather · drawstring flap", 58000, 25, "/images/smile-backpack.jpg", ""),
]


def db():
    """One connection per request (manual transactions)."""
    if "db" not in g:
        g.db = sqlite3.connect(config.DB_PATH, isolation_level=None)
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys=ON")
    return g.db


def close_db(_exc=None):
    con = g.pop("db", None)
    if con:
        con.close()


def init_db():
    """Create tables and seed products on first run."""
    con = sqlite3.connect(config.DB_PATH)
    con.executescript(SCHEMA)
    if con.execute("SELECT COUNT(*) FROM products").fetchone()[0] == 0:
        con.executemany(
            "INSERT INTO products(name,tagline,price,stock,image_url,hover_image) VALUES(?,?,?,?,?,?)", SEED)
    con.commit()
    con.close()


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")
