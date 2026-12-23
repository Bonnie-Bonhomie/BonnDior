"""Settings. Override any of these with environment variables."""
import os

DB_PATH = os.getenv("DB_PATH", "bonidior.db")
ADMIN_KEY = os.getenv("ADMIN_KEY", "")
CORS_ORIGINS = os.getenv(
    "CORS_ORIGINS",
    "https://bonndior-frontend.onrender.com",
)

FREE_SHIPPING_FROM = 150_000   # naira
SHIPPING_FEE = 3_500
STATUSES = ("pending", "paid", "shipped", "delivered", "cancelled")
PAYMENTS = ("Pay on delivery", "Bank transfer", "Card")
