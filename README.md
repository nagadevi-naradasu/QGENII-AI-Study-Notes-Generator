# 🚀 Lumina Study AI: Premium AI Study Notes Generator

Lumina Study AI is an elegant, full-stack web application designed to synthesize structured, high-retention study notes from raw textbook selections or topic prompts. Utilizing **Google Gemini AI** (or OpenAI as an optional fallback), the application transforms complex academic material into beautiful, structured formats complete with executive summaries, vocabulary indexes, analogies, pitfalls to avoid, and rapid-recall review checklists.

To reinforce active recall, Lumina Study AI includes an **Interactive Knowledge Quiz** generated on the fly from the notes, a native **Text-to-Speech (TTS) narrator** for auditory learners, and browser-based **Offline Study Logs (History)**.

---

## 🌟 Key Features

1. **Dual Input Methods**:
   * **Topic Prompt Mode**: Enter any topic (e.g., *Quantum Superposition*, *Mitosis Phases*) and the AI generates a complete conceptual guide from scratch.
   * **Paste Raw Text Mode**: Paste dense textbooks, PDF copy-pastes, or Wikipedia articles (up to 50,000 characters) to create refined, highly focused digests.

2. **Visual & Architectural Excellence**:
   * **Glassmorphic Cyber-Design**: Harmonies of HSL deep dark backdrops, glowing inputs, custom animated indicators, and smooth hover effects.
   * **Flexible Notes Depth**: Generate **Short** (~250 words), **Medium** (~550 words), or **Detailed** (~1000+ words) guides.
   * **Dynamic Explanatory Tones**: Choose between *Balanced*, *Simplified* (analogy-heavy, great for beginners), *Scholarly/Academic* (professional jargon), or *Humorous* (engaging analogies and funny remarks).

3. **Premium Study Toolbar Utilities**:
   * **Markdown Renderer**: Fluid compiled layout showing headings, bold parameters, blockquotes, lists, tables, and checkbox lists.
   * **One-Click Clipboard copy**: Saves formatted raw Markdown structures instantly.
   * **Browser PDF Compile**: Downloads clean, print-friendly, formatted PDFs directly in-browser.
   * **Audio Reader (TTS)**: Converts notes text into vocal audio natively in-browser.
   * **Active Recall Quiz Mode**: Synthesizes 5 custom multiple-choice questions from your notes to test memory retention, highlighting right/wrong choices with detailed explanations.

4. **Persistent History logs Drawer**:
   * Stored securely in your browser's persistent `localStorage`.
   * Search and filter past guides, reload them with one click, or delete logs to respect storage size.

---

## 📂 Project Architecture

The directory follows the structured full-stack conventions:

```
c:\GPP\QGENII\
│
├── frontend/
│   ├── index.html         # HTML5 responsive structure (marked.js, html2pdf.js, fontawesome)
│   ├── css/style.css      # Custom HSL variables theme, skeleton shimmers, atom loaders, print targets
│   └── js/script.js       # AJAX API connectors, local storage logs, TTS synth, MCQ engine
│
├── backend/
│   ├── app.py             # Flask Core backend server & static folder configurations
│   ├── routes.py          # API route blueprints & incoming payload validation filters
│   └── utils.py           # API configuration (Gemini/OpenAI) & Prompt Engineering templates
│
├── .env                   # Local environmental variable mappings
├── .env.example           # Shared environmental templates
├── requirements.txt       # Python environment dependencies
└── README.md              # Current guide documentation
```

---

## ⚙️ Setting Up & Running the Application

Follow these simple steps to configure and boot the full-stack system locally:

### 1. Install System Dependencies
Ensure you have Python 3.8+ installed. Open terminal in the workspace directory and run:
```bash
pip install -r requirements.txt
```

### 2. Configure Your API Key
The application defaults to the high-performance **Google Gemini API** (`gemini-1.5-flash`), which is free for standard developer trial requests.
1. Get a free Gemini API key from the [Google AI Studio](https://aistudio.google.com/).
2. Copy `.env.example` into a new `.env` file:
   ```bash
   copy .env.example .env
   ```
3. Open `.env` and paste your key inside the `GEMINI_API_KEY` slot:
   ```env
   GEMINI_API_KEY=AIzaSyD_YourGeminiKeyHere
   ```
   *(Note: You can optionally set `OPENAI_API_KEY` to run OpenAI `gpt-4o-mini` templates instead; the Flask backend automatically detects and connects to the active keys).*

### 3. Launch Flask Server
Launch the unified server in your terminal:
```bash
python backend/app.py
```
Upon startup, the console will print confirmation:
```text
==================================================
🚀 AI Study Notes Generator backend running locally!
👉 Open in browser: http://localhost:5000
==================================================
```

### 4. Load in Browser
Open **[http://localhost:5000](http://localhost:5000)** in your browser!
The Flask app serves the static frontend files dynamically, eliminating any CORS cross-origin conflicts.

*Offline Mode Trial: If no API keys are configured, the application functions in robust Mock-Fallback mode, populating dummy guides and quizzes so you can explore the visual layout and offline history states immediately.*

---

## 💡 Prompt Engineering & AI Synthesis

The core intelligence of Lumina Study AI lies in its specialized system instructions inside [backend/utils.py](file:///c:/GPP/QGENII/backend/utils.py):

### Notes Generation Prompt Engineering
The system sets the AI's role to an **Elite Academic Tutor**. It structures the notes in a strict Markdown layout:
```markdown
# [Title]
> **Executive Summary**: [Overview]
## 🔑 Key Vocabulary & Concepts
* **[Term]**: [Detailed Definition]
## [Logical Headings Breakdown]
...
## 💡 Practical Examples & Analogies
...
## ⚠️ Common Misconceptions & Pitfalls
...
## 🚀 High-Yield Summary Checklist
...
## 📝 Self-Test Challenge
...
```
Lengths are mathematically guided:
* **Short**: Concise (~250 words) bulleted vocab files.
* **Medium**: Main concepts, 1-2 examples, pitfalls (~550 words).
* **Detailed**: Rich paragraphs, deep subdivisions, multiple analogies, scholarly references (~1000+ words).

### Quiz Synthesis JSON Formatting
To generate interactive MCQ recall steps, the backend instructs the LLM to output a strict JSON list format:
```json
[
  {
    "question": "Question content?",
    "options": ["Opt A", "Opt B", "Opt C", "Opt D"],
    "answer": "Opt B",
    "explanation": "Detailed logic..."
  }
]
```
The Flask server intercepts potential Markdown wrapper blocks (` ```json ... `), cleans them, validates elements, and parses the list structure seamlessly to prevent client-side failures.

---

## 🧪 Testing Verification
We verify execution through the following flow:
1. **Health Check Endpoint**: Hitting `GET /api/health` returns status JSON containing active provider name (`gemini`, `openai`, or `mock`).
2. **Dynamic Error Bounds**: Sending empty values or characters exceeding 50k results in strict JSON 400 Bad Request triggers.
3. **Responsive CSS Media Queries**: UI scales gracefully on tablets and mobile screens, packing action buttons into easy-touch grid segments.
