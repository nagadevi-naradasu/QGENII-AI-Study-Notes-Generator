import os
import re
import json
import logging
from dotenv import load_dotenv

# Set up logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(levelname)s - %(message)s")
logger = logging.getLogger(__name__)

# Load .env file
load_dotenv()

# Setup API credentials
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")

# Choose client and print active status
API_PROVIDER = None
if GEMINI_API_KEY:
    try:
        import google.generativeai as genai
        genai.configure(api_key=GEMINI_API_KEY)
        API_PROVIDER = "gemini"
        logger.info("Using Google Gemini API as primary AI provider.")
    except ImportError:
        logger.error("google-generativeai package not installed, falling back to OpenAI if available.")

if not API_PROVIDER and OPENAI_API_KEY:
    try:
        from openai import OpenAI
        API_PROVIDER = "openai"
        logger.info("Using OpenAI API as fallback AI provider.")
    except ImportError:
        logger.error("openai package not installed.")

if not API_PROVIDER:
    logger.warning("No API provider configured! Please set GEMINI_API_KEY or OPENAI_API_KEY in the .env file. The application will operate in mock-response mode.")


def generate_study_notes(input_content, is_topic=True, length="medium", tone="balanced"):
    """
    Generates structured, styled markdown study notes based on topic or raw text input.
    """
    length_guidelines = {
        "short": (
            "SHORT summary (~250 words). Extremely concise and compact. Focus strictly on core definitions, "
            "crucial keywords, and bullet points. Skip elaborate explanations or historical contexts."
        ),
        "medium": (
            "MEDIUM-length notes (~550 words). Well-balanced study guide. Include core concepts, "
            "clear explanations, 1-2 practical examples, common misconceptions, and 5-6 review bullet points."
        ),
        "detailed": (
            "DETAILED study guide (~1000+ words). Comprehensive academic breakdown. Fully expand on subtopics "
            "using logical headings. Provide thorough real-world examples, multiple analogies, detailed lists, "
            "common pitfalls/misconceptions, self-study review questions, and vocabulary lists."
        )
    }

    tone_guidelines = {
        "balanced": "Engaging, objective, and highly educational.",
        "simplified": "Simple terms, analogies, suitable for beginners or non-technical learners.",
        "academic": "Formal, high-level scholarly tone, using professional terminology.",
        "funny": "Playful, light-hearted, uses clever humor, analogies, and memorable jokes to explain concepts."
    }

    guidelines = length_guidelines.get(length.lower(), length_guidelines["medium"])
    selected_tone = tone_guidelines.get(tone.lower(), tone_guidelines["balanced"])

    # Create the detailed base system prompt for prompt engineering
    system_prompt = (
        "You are an elite academic tutor and educational content designer. Your task is to generate "
        "exceptionally structured, comprehensive, and highly readable study notes based on the user's input.\n\n"
        "Follow these structural guidelines to construct the notes:\n"
        "1. # STUDY NOTE TITLE (Make it highly engaging and professional, e.g. '# Mastery Guide: [Topic]')\n"
        "2. **Executive Summary**: A high-impact 2-3 sentence overview explaining what this is and why it matters.\n"
        "3. **🔑 Key Vocabulary & Concepts**: Bulleted list of core terms, using bolding, e.g., '* **[Term]**: Detailed definition.'\n"
        "4. **Detailed Conceptual Breakdown**: Use organized `##` and `###` markdown subheadings to break down the topic logically. Use clean formatting, bold text, and numbered steps where relevant.\n"
        "5. **💡 Practical Examples & Analogies**: Provide clear, relatable real-world scenarios or analogies that make abstract ideas easy to visualize.\n"
        "6. **⚠️ Common Misconceptions & Pitfalls**: Highlight things students frequently misunderstand, labeled clearly as warnings or critical notes.\n"
        "7. **🚀 High-Yield Summary Checklist**: Bulleted checklist of key takeaways for rapid review.\n"
        "8. **📝 Self-Test Challenge**: List 3-4 challenging questions (without immediate answers) to test comprehension.\n\n"
        "Formatting Constraints:\n"
        "- Do NOT use HTML tags. Use clean standard Markdown exclusively.\n"
        "- Use markdown tables or lists where helpful to compare concepts.\n"
        "- Incorporate warning or tip style blocks using blockquotes (e.g., '> **Note:** ...').\n\n"
        f"Length requirement: {guidelines}\n"
        f"Tone: {selected_tone}\n"
    )

    if is_topic:
        user_prompt = f"Generate complete study notes about the following topic: '{input_content}'."
    else:
        user_prompt = (
            "Analyze and synthesize the following source text into structured study notes. "
            "Keep all essential technical facts, definitions, and formulas intact while organizing them:\n\n"
            f"--- START SOURCE TEXT ---\n{input_content}\n--- END SOURCE TEXT ---"
        )

    full_prompt = f"{system_prompt}\n\nUser Request:\n{user_prompt}"

    # Call AI Provider
    return call_ai_api(full_prompt, fallback_type="notes", topic_fallback=input_content)


def generate_quiz(study_notes):
    """
    Analyzes generated study notes and creates a strict JSON array of quiz questions.
    Each quiz question contains: question, options (4), answer, and explanation.
    """
    system_prompt = (
        "You are an expert curriculum developer. Review the provided study notes and generate an "
        "interactive Multiple Choice Quiz to test student comprehension. You MUST output your response "
        "strictly as a JSON array. Do not include any introductory or concluding text, and do not wrap in markdown unless standard codeblocks.\n\n"
        "Output format template (Strict JSON array of 5 questions):\n"
        "[\n"
        "  {\n"
        "    \"question\": \"Question text here?\",\n"
        "    \"options\": [\n"
        "      \"Option A\",\n"
        "      \"Option B\",\n"
        "      \"Option C\",\n"
        "      \"Option D\"\n"
        "    ],\n"
        "    \"answer\": \"Exact string matching the correct option in options array\",\n"
        "    \"explanation\": \"Detailed explanation of why this answer is correct based on the notes.\"\n"
        "  }\n"
        "]\n\n"
        "Requirements:\n"
        "1. Create exactly 5 distinct, high-quality questions covering different aspects of the notes.\n"
        "2. Ensure option strings are distinct and the answer matches one of them exactly.\n"
        "3. Provide clear and encouraging explanations.\n"
        "4. Do NOT output invalid JSON."
    )

    full_prompt = f"{system_prompt}\n\nStudy Notes to Quiz:\n{study_notes}"

    response_text = call_ai_api(full_prompt, fallback_type="quiz")
    
    # Process and validate JSON
    try:
        # Strip potential markdown formatting if returned
        cleaned = response_text.strip()
        if cleaned.startswith("```json"):
            cleaned = cleaned[7:]
        if cleaned.endswith("```"):
            cleaned = cleaned[:-3]
        cleaned = cleaned.strip()

        # Parse JSON
        quiz_data = json.loads(cleaned)
        if isinstance(quiz_data, list) and len(quiz_data) > 0:
            return quiz_data
        else:
            raise ValueError("Parsed JSON is not a list or is empty.")
    except Exception as e:
        logger.error(f"Error parsing AI quiz JSON: {e}. Raw response: {response_text}")
        return get_mock_quiz("Invalid JSON from LLM")


def call_ai_api(prompt, fallback_type="notes", topic_fallback="the topic"):
    """
    Unified API caller with error handling, model configs, and mock fallback.
    """
    if API_PROVIDER == "gemini":
        try:
            import google.generativeai as genai
            # Use gemini-1.5-flash as default, fallback to gemini-2.5-flash or others if needed
            model = genai.GenerativeModel("gemini-1.5-flash")
            response = model.generate_content(prompt)
            if response and response.text:
                return response.text
            else:
                raise Exception("Empty response received from Gemini.")
        except Exception as e:
            logger.error(f"Gemini API execution error: {e}")
            if OPENAI_API_KEY:
                logger.info("Falling back to OpenAI API...")
                return call_openai(prompt)
            return get_mock_fallback(fallback_type, topic_fallback)

    elif API_PROVIDER == "openai":
        try:
            return call_openai(prompt)
        except Exception as e:
            logger.error(f"OpenAI API execution error: {e}")
            return get_mock_fallback(fallback_type, topic_fallback)

    else:
        # No API keys configured
        return get_mock_fallback(fallback_type, topic_fallback)


def call_openai(prompt):
    """
    OpenAI-specific API runner
    """
    from openai import OpenAI
    client = OpenAI(api_key=OPENAI_API_KEY)
    response = client.chat.completions.create(
        model="gpt-4o-mini",
        messages=[{"role": "user", "content": prompt}],
        temperature=0.7
    )
    return response.choices[0].message.content


def get_mock_fallback(fallback_type, topic="the topic"):
    """
    Generates beautiful static content when API keys are missing or fail, 
    preventing application crashes and enabling clean offline developer demoes.
    """
    if fallback_type == "quiz":
        return json.dumps(get_mock_quiz(topic))

    return f"""# ⚠️ Mock Study Guide: {topic.title()}

> **Developer Notice:** You are viewing mock generated content because no valid API keys (`GEMINI_API_KEY` or `OPENAI_API_KEY`) are set in your `.env` file, or the API request encountered a limit.

## Executive Summary
This mock study guide demonstrates the layout, typography, and styling structure of the **AI Study Notes Generator** dashboard. Set a valid API key in your root `.env` to unlock live, customized AI note generation on any academic topic.

## 🔑 Key Vocabulary & Concepts
* **Generative AI**: A type of artificial intelligence technology that can produce various types of content, including text, imagery, audio, and synthetic data.
* **Prompt Engineering**: The practice of structuring, refining, and optimizing natural language inputs to ensure LLMs return precise, structured outputs.
* **Text Summarization**: The process of distilling a long piece of text into a concise digest, keeping the core value propositions and themes.
* **JSON Schema**: A declarative language that allows you to annotate and validate JSON documents, ideal for parsing structured outputs from AI models.

## ## Deep-Dive: System Architecture
The AI Study Notes Generator operates on a dual-tier full-stack architecture:
1. **The Client (HTML5/CSS3/ES6)**: Formulates request payloads, validates input strings, stores user histories inside the local storage sandbox, renders formatted markdown, and coordinates PDF conversions.
2. **The Server (Flask Core)**: Integrates dotenv secure variable bindings, establishes CORS controls, and manages proxy operations for downstream APIs.

## 💡 Analogy of API Integrations
Think of the Flask backend as a friendly restaurant waiter. You (the user) place an order (input content and tone variables). The waiter carries the order to the master chef in the kitchen (the Gemini API). The chef uses their expertise to synthesize a gourmet dish (formatted study notes) and hands it back to the waiter, who serves it on a beautiful platter (the styled frontend interface).

## 🚀 High-Yield Summary Checklist
- [x] Configure `.env` environment file.
- [x] Boot up Flask local service utilizing `python backend/app.py`.
- [x] Validate client-side markdown compiling through `marked.js`.
- [x] Save generated notes using the persistent local storage panel.
- [x] Review knowledge bases using the interactive HTML card quiz!

## 📝 Self-Test Challenge
1. How does modern CSS backdrop-filtering facilitate glassmorphic design?
2. Explain the process used by the application to transform raw Markdown strings into standard browser layouts.
3. How can prompt instructions be modified to enforce strict JSON array formatting?
"""


def get_mock_quiz(topic):
    """
    Returns a mock quiz structure for offline testing.
    """
    return [
        {
            "question": "Which file manages backend environment variables in this application?",
            "options": [
                "style.css",
                ".env",
                "index.html",
                "script.js"
            ],
            "answer": ".env",
            "explanation": "The '.env' file is standard for storing local environment variables such as API keys and port numbers, keeping sensitive information separate from source code."
        },
        {
            "question": "What is the primary role of 'marked.js' in the frontend?",
            "options": [
                "Generating PDF files directly in the browser",
                "Converting raw Markdown strings into clean HTML elements",
                "Calling the Flask backend via AJAX operations",
                "Storing user history inside the browser sandbox"
            ],
            "answer": "Converting raw Markdown strings into clean HTML elements",
            "explanation": "'marked.js' is a popular, lightweight markdown parser used client-side to convert standard markdown characters (like # or *) into beautifully styled HTML."
        },
        {
            "question": "Which CSS property is crucial to achieving a beautiful 'glassmorphism' aesthetic?",
            "options": [
                "background-color: transparent",
                "backdrop-filter: blur()",
                "box-shadow: none",
                "border-radius: 0"
            ],
            "answer": "backdrop-filter: blur()",
            "explanation": "Modern glassmorphism relies heavily on 'backdrop-filter: blur()' to create a frosted-glass translucent overlay that blurs whatever elements sit behind it."
        },
        {
            "question": "What is 'Prompt Engineering'?",
            "options": [
                "A hardware technique to speed up AI processors",
                "The process of structuring and refining text prompts to guide AI models to correct answers",
                "Writing database triggers for fast querying",
                "Compiling Python scripts into machine executable formats"
            ],
            "answer": "The process of structuring and refining text prompts to guide AI models to correct answers",
            "explanation": "Prompt Engineering is a crucial Generative AI practice where prompts are designed and detailed to yield the highest quality and most structured outputs from Large Language Models."
        },
        {
            "question": "How are previously generated study notes saved locally inside this app?",
            "options": [
                "Stored in a local SQLite file in python",
                "Uploaded to a cloud-based storage system",
                "Stored directly in the browser's persistent localStorage sandbox",
                "Downloaded as raw text strings automatically"
            ],
            "answer": "Stored directly in the browser's persistent localStorage sandbox",
            "explanation": "To make the application fully self-contained and fast, the notes history list uses the browser's built-in 'localStorage' API, keeping history secure and local to the user's browser."
        }
    ]
