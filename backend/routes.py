from flask import Blueprint, request, jsonify
from backend.utils import generate_study_notes, generate_quiz, API_PROVIDER

# Create Blueprint for API routes
api_bp = Blueprint("api", __name__)


@api_bp.route("/health", methods=["GET"])
def health():
    """
    Returns system health status and active AI Provider
    """
    return jsonify({
        "status": "healthy",
        "provider": API_PROVIDER if API_PROVIDER else "mock",
        "message": "AI Study Notes Generator API is fully functional."
    }), 200


@api_bp.route("/generate-notes", methods=["POST"])
def generate_notes_route():
    """
    Endpoint to generate study notes from a topic or text content.
    """
    data = request.get_json() or {}
    
    input_content = data.get("input_content", "").strip()
    is_topic = data.get("is_topic", True)
    length = data.get("length", "medium").lower()
    tone = data.get("tone", "balanced").lower()

    # Input Validation
    if not input_content:
        return jsonify({
            "success": False,
            "error": "Input content is required and cannot be empty."
        }), 400

    if len(input_content) > 50000:
        return jsonify({
            "success": False,
            "error": "Input is too long. Please limit your input to 50,000 characters."
        }), 400

    if length not in ["short", "medium", "detailed"]:
        length = "medium"

    if tone not in ["balanced", "simplified", "academic", "funny"]:
        tone = "balanced"

    try:
        notes = generate_study_notes(
            input_content=input_content,
            is_topic=is_topic,
            length=length,
            tone=tone
        )
        return jsonify({
            "success": True,
            "notes": notes
        }), 200

    except Exception as e:
        return jsonify({
            "success": False,
            "error": f"An error occurred during study notes generation: {str(e)}"
        }), 500


@api_bp.route("/generate-quiz", methods=["POST"])
def generate_quiz_route():
    """
    Endpoint to generate a multiple-choice quiz based on the provided study notes.
    """
    data = request.get_json() or {}
    study_notes = data.get("study_notes", "").strip()

    # Input Validation
    if not study_notes:
        return jsonify({
            "success": False,
            "error": "Study notes content is required to generate a quiz."
        }), 400

    try:
        quiz = generate_quiz(study_notes)
        return jsonify({
            "success": True,
            "quiz": quiz
        }), 200

    except Exception as e:
        return jsonify({
            "success": False,
            "error": f"An error occurred during quiz generation: {str(e)}"
        }), 500
