import os
import sys

# Add the parent directory of app.py (project root) to sys.path
# to allow importing 'backend' as a module
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from flask import Flask, send_from_directory, request, jsonify
from flask_cors import CORS
from dotenv import load_dotenv

# Load environmental variables
load_dotenv()

# Determine paths relative to this file
backend_dir = os.path.dirname(os.path.abspath(__file__))
project_root = os.path.dirname(backend_dir)
frontend_dir = os.path.join(project_root, "frontend")

# Initialize Flask with the frontend directory configured as the static files directory
app = Flask(
    __name__,
    static_folder=frontend_dir,
    static_url_path=""
)

# Enable CORS for frontend cross-origin requests
CORS(app)

# Register routes blueprint
from backend.routes import api_bp
app.register_blueprint(api_bp, url_prefix="/api")


@app.route("/")
def serve_index():
    """
    Serves index.html from the frontend static folder when the root url is accessed.
    """
    return app.send_static_file("index.html")


# Simple error handler for 404
@app.errorhandler(404)
def page_not_found(e):
    # If the request looks like an API call, return JSON, otherwise return 404
    if request.path.startswith("/api/"):
        return jsonify({"success": False, "error": "API route not found"}), 404
    # Attempt to fall back to serving from the static folder in case of direct routing
    try:
        return app.send_static_file("index.html")
    except Exception:
        return "404 Page Not Found", 404


if __name__ == "__main__":
    port = int(os.getenv("PORT", 5000))
    debug_mode = os.getenv("FLASK_ENV", "development") == "development"
    
    print("==================================================")
    print("AI Study Notes Generator backend running locally!")
    print(f"Open in browser: http://localhost:{port}")
    print("==================================================")
    
    app.run(host="0.0.0.0", port=port, debug=debug_mode)
