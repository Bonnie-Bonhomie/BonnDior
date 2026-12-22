"""BoniDior entry point: builds the Flask app and serves the website from /static.
Run:  ADMIN_KEY=your-secret flask --app app run --debug
"""
from flask import Flask, jsonify, send_from_directory

import config
from database import close_db, init_db
from routes import register_routes
from utils import register_error_handlers


def create_app():
    app = Flask(__name__, static_folder="static", static_url_path="")
    app.teardown_appcontext(close_db)
    register_error_handlers(app)
    register_routes(app)

    @app.after_request
    def cors(resp):
        resp.headers["Access-Control-Allow-Origin"] = config.CORS_ORIGINS
        resp.headers["Access-Control-Allow-Headers"] = "Content-Type, X-Admin-Key"
        resp.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
        return resp

    @app.route("/api/<path:_>", methods=["OPTIONS"])
    def preflight(_):
        return "", 204

    @app.get("/")
    def home():
        return send_from_directory(app.static_folder, "index.html")

    @app.get("/api/health")
    def health():
        return jsonify(ok=True)

    init_db()
    return app


app = create_app()

if __name__ == "__main__":
    app.run(debug=True)
