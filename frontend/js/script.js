/* ==========================================================================
   LUMINA STUDY AI: Core Application Logic (Modern ES6 Implementation)
   ========================================================================== */

document.addEventListener("DOMContentLoaded", () => {
    // API Server Config
    const API_BASE = window.location.origin; // Same origin since Flask serves it, or fallback to port 5000 if opened locally
    const BACKEND_URL = API_BASE.includes("localhost") || API_BASE.includes("127.0.0.1") ? API_BASE : "http://127.0.0.1:5000";

    // Application State Variables
    let currentInputType = "topic"; // 'topic' or 'text'
    let generatedMarkdown = "";     // Raw notes storage
    let activeQuizData = [];        // Parsed JSON quiz array
    let currentQuestionIdx = 0;     // Quiz state counters
    let quizScore = 0;
    let quizSelectedAnswer = null;  // User choice tracker
    let synthUtterance = null;      // TTS instance
    let loadingInterval = null;     // Loader text rotator

    // --- DOM Elements Cache ---
    const studyInput = document.getElementById("study-input");
    const inputLabel = document.getElementById("input-label");
    const charCounter = document.getElementById("char-counter");
    const clearInputBtn = document.getElementById("clear-input-btn");
    const inputError = document.getElementById("input-error");
    const generateBtn = document.getElementById("generate-btn");
    const apiStatus = document.getElementById("api-status");
    
    // Suggestion chips
    const chipSuggestions = document.querySelectorAll(".chip-suggestion");
    const tabButtons = document.querySelectorAll(".tab-btn");

    // Output views
    const outputEmpty = document.getElementById("output-empty");
    const outputLoader = document.getElementById("output-loader");
    const loaderStatusMsg = document.getElementById("loader-status-msg");
    const outputContent = document.getElementById("output-content-container");
    const notesOutput = document.getElementById("study-notes-output");
    const notesMetaTag = document.getElementById("notes-meta-tag");

    // Action Toolbar buttons
    const copyBtn = document.getElementById("copy-btn");
    const pdfBtn = document.getElementById("pdf-btn");
    const speakBtn = document.getElementById("speak-btn");
    const quizBtn = document.getElementById("quiz-btn");

    // History Sidebar
    const toggleHistoryBtn = document.getElementById("toggle-history-btn");
    const historySidebar = document.getElementById("history-sidebar");
    const historyOverlay = document.getElementById("history-overlay");
    const closeHistoryBtn = document.getElementById("close-history-btn");
    const historySearch = document.getElementById("history-search");
    const historyListContainer = document.getElementById("history-list-container");
    const clearHistoryBtn = document.getElementById("clear-history-btn");

    // Quiz Elements
    const quizContainer = document.getElementById("quiz-container");
    const closeQuizBtn = document.getElementById("close-quiz-btn");
    const quizBody = document.getElementById("quiz-body");
    const currentQNum = document.getElementById("current-q-num");
    const totalQNum = document.getElementById("total-q-num");
    const quizProgressFill = document.getElementById("quiz-progress-fill");
    const quizQuestionText = document.getElementById("quiz-question-text");
    const quizOptionsContainer = document.getElementById("quiz-options-container");
    const quizExplanationContainer = document.getElementById("quiz-explanation-container");
    const quizResultHeader = document.getElementById("quiz-result-header");
    const quizExplanationText = document.getElementById("quiz-explanation-text");
    const nextQuestionBtn = document.getElementById("next-question-btn");
    
    // Quiz Results screen
    const quizResultsContainer = document.getElementById("quiz-results-screen"); // Wait, in HTML it is 'quiz-results-container' or class 'quiz-results-screen'
    const resultsContainerId = document.getElementById("quiz-results-container");
    const quizScoreDisplay = document.getElementById("quiz-score-display");
    const quizPctDisplay = document.getElementById("quiz-pct-display");
    const quizFeedbackMsg = document.getElementById("quiz-feedback-msg");
    const restartQuizBtn = document.getElementById("restart-quiz-btn");
    const exitQuizBtn = document.getElementById("exit-quiz-btn");

    // Initialize Application
    checkBackendHealth();
    renderHistoryList();
    setupSpeechSynthesis();

    // --------------------------------------------------------------------------
    // Backend Health Service Status Check
    // --------------------------------------------------------------------------
    async function checkBackendHealth() {
        try {
            const res = await fetch(`${BACKEND_URL}/api/health`);
            const data = await res.json();
            if (res.ok && data.status === "healthy") {
                apiStatus.className = "api-status-badge online";
                apiStatus.querySelector(".status-text").textContent = `Online - ${data.provider.toUpperCase()}`;
            } else {
                setApiOffline();
            }
        } catch (err) {
            console.error("Health check error:", err);
            setApiOffline();
        }
    }

    function setApiOffline() {
        apiStatus.className = "api-status-badge offline";
        apiStatus.querySelector(".status-text").textContent = "Local Server Offline";
    }

    // --------------------------------------------------------------------------
    // Form Input Validation & Counters
    // --------------------------------------------------------------------------
    studyInput.addEventListener("input", () => {
        const length = studyInput.value.length;
        charCounter.textContent = `${length} / 10000`;
        
        // Hide error message if user begins typing
        if (length > 0) {
            inputError.style.display = "none";
            studyInput.style.borderColor = "";
        }
    });

    clearInputBtn.addEventListener("click", () => {
        studyInput.value = "";
        charCounter.textContent = "0 / 10000";
        inputError.style.display = "none";
        studyInput.style.borderColor = "";
        studyInput.focus();
    });

    // Handling Input Type Tabs
    tabButtons.forEach(btn => {
        btn.addEventListener("click", () => {
            tabButtons.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            
            currentInputType = btn.getAttribute("data-type");
            
            // Adjust layouts dynamically based on mode
            if (currentInputType === "topic") {
                inputLabel.textContent = "Enter Topic to Learn";
                studyInput.placeholder = "e.g. Quantum Computing superposition, photosynthesis reactions, or deep learning neural networks...";
                studyInput.value = "";
                charCounter.textContent = "0 / 10000";
            } else {
                inputLabel.textContent = "Paste Text to Summarize";
                studyInput.placeholder = "Paste full book paragraphs, research document notes, or study articles here...";
                studyInput.value = "";
                charCounter.textContent = "0 / 10000";
            }
            inputError.style.display = "none";
        });
    });

    // Autofill Suggestion chips
    chipSuggestions.forEach(chip => {
        chip.addEventListener("click", () => {
            // Activate topic tab if not already active
            tabButtons[0].click();
            studyInput.value = chip.textContent;
            studyInput.dispatchEvent(new Event("input"));
            studyInput.focus();
        });
    });

    // --------------------------------------------------------------------------
    // Notes Request Handler & Loading Sequence
    // --------------------------------------------------------------------------
    generateBtn.addEventListener("click", async () => {
        const inputVal = studyInput.value.trim();
        
        // 1. Client Validation
        if (!inputVal) {
            inputError.style.display = "block";
            studyInput.style.borderColor = "var(--color-danger)";
            return;
        }

        // 2. Prepare visual transitions
        outputEmpty.classList.add("hide");
        outputContent.classList.add("hide");
        outputLoader.classList.remove("hide");
        
        // Disable trigger inputs during generation
        toggleInputState(true);
        startLoadingTextRotation();
        stopSpeech(); // Stop speech synthesis if playing

        // 3. Assemble parameters
        const depthVal = document.querySelector('input[name="length"]:checked').value;
        const toneVal = document.getElementById("tone-select").value;

        // 4. API Request Execution
        try {
            const response = await fetch(`${BACKEND_URL}/api/generate-notes`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    input_content: inputVal,
                    is_topic: currentInputType === "topic",
                    length: depthVal,
                    tone: toneVal
                })
            });

            const data = await response.json();
            
            if (response.ok && data.success) {
                generatedMarkdown = data.notes;
                renderGeneratedNotes(depthVal, toneVal);
                saveNotesToHistory(inputVal, generatedMarkdown, depthVal, toneVal);
            } else {
                showErrorState(data.error || "A remote server error occurred.");
            }
        } catch (err) {
            console.error("Generation error:", err);
            showErrorState("Unable to connect to Flask local server. Please ensure the backend is running with 'python backend/app.py'.");
        } finally {
            // Restore visual input state
            toggleInputState(false);
            stopLoadingTextRotation();
            outputLoader.classList.add("hide");
        }
    });

    function toggleInputState(disabled) {
        studyInput.disabled = disabled;
        generateBtn.disabled = disabled;
        clearInputBtn.disabled = disabled;
        tabButtons.forEach(b => b.disabled = disabled);
        document.querySelectorAll('input[name="length"]').forEach(r => r.disabled = disabled);
        document.getElementById("tone-select").disabled = disabled;

        if (disabled) {
            generateBtn.querySelector(".btn-content").classList.add("hide");
            generateBtn.querySelector(".btn-loader-content").classList.remove("hide");
        } else {
            generateBtn.querySelector(".btn-content").classList.remove("hide");
            generateBtn.querySelector(".btn-loader-content").classList.add("hide");
        }
    }

    // Dynamic rotation of humorous and informative loading statuses to wow the user
    function startLoadingTextRotation() {
        const loadingStatusMessages = [
            "Activating educational neural agents...",
            "Analyzing concept taxonomy and keywords...",
            "Synthesizing detailed semantic guides...",
            "Refining bullet points for high retention...",
            "Structuring common student misconceptions...",
            "Organizing self-testing recall challenges...",
            "Translating scientific concepts into analogies...",
            "Polishing typography and markdown matrices..."
        ];
        
        let index = 0;
        loaderStatusMsg.textContent = loadingStatusMessages[0];
        
        loadingInterval = setInterval(() => {
            index = (index + 1) % loadingStatusMessages.length;
            loaderStatusMsg.textContent = loadingStatusMessages[index];
        }, 3200);
    }

    function stopLoadingTextRotation() {
        if (loadingInterval) {
            clearInterval(loadingInterval);
            loadingInterval = null;
        }
    }

    function renderGeneratedNotes(length, tone) {
        // Compile markdown dynamically using marked.js
        try {
            const parser = typeof marked.parse === 'function' ? marked.parse : marked;
            notesOutput.innerHTML = parser(generatedMarkdown);
        } catch (err) {
            console.error("Markdown rendering error:", err);
            // Quick fallback parser if CDN fails
            notesOutput.innerHTML = generatedMarkdown
                .replace(/^# (.*$)/gim, '<h1>$1</h1>')
                .replace(/^## (.*$)/gim, '<h2>$1</h2>')
                .replace(/^### (.*$)/gim, '<h3>$1</h3>')
                .replace(/^\* (.*$)/gim, '<li>$1</li>')
                .replace(/\*\*(.*)\*\*/gim, '<strong>$1</strong>')
                .replace(/\*(.*)\*/gim, '<em>$1</em>');
        }

        // Set metadata label card
        notesMetaTag.innerHTML = `<i class="fa-solid fa-file-lines"></i> ${length.toUpperCase()} Guide (${tone.toUpperCase()})`;
        
        // Make sure checkboxes generated inside markdown are interactive
        const checkboxes = notesOutput.querySelectorAll('input[type="checkbox"]');
        checkboxes.forEach(cb => {
            cb.removeAttribute("disabled"); // Enable interaction
        });

        // Show layout
        outputContent.classList.remove("hide");
        outputEmpty.classList.add("hide");
        
        // Scroll beautifully to output
        if (window.innerWidth <= 1100) {
            notesOutput.scrollIntoView({ behavior: "smooth" });
        }
    }

    function showErrorState(errorMsg) {
        outputEmpty.classList.remove("hide");
        outputContent.classList.add("hide");
        
        // Custom styled error message block injection
        outputEmpty.querySelector("h3").textContent = "Generation Blocked";
        outputEmpty.querySelector("p").innerHTML = `<span style="color:var(--color-danger);font-weight:600;"><i class="fa-solid fa-triangle-exclamation"></i> ${errorMsg}</span>`;
    }

    // --------------------------------------------------------------------------
    // Toolbar Button Logic (Copy, PDF, TTS, Quiz Trigger)
    // --------------------------------------------------------------------------

    // 1. Copy Raw Markdown notes
    copyBtn.addEventListener("click", () => {
        if (!generatedMarkdown) return;
        
        navigator.clipboard.writeText(generatedMarkdown)
            .then(() => {
                const originalHtml = copyBtn.innerHTML;
                copyBtn.innerHTML = `<i class="fa-solid fa-check" style="color:var(--color-success);"></i> Copied!`;
                copyBtn.style.borderColor = "var(--color-success)";
                
                setTimeout(() => {
                    copyBtn.innerHTML = originalHtml;
                    copyBtn.style.borderColor = "";
                }, 2000);
            })
            .catch(err => {
                console.error("Clipboard copy error:", err);
                alert("Failed to copy to clipboard.");
            });
    });

    // 2. Export styled output to high-fidelity PDF
    pdfBtn.addEventListener("click", () => {
        if (!generatedMarkdown) return;

        // Configure html2pdf package options
        const titleMatch = generatedMarkdown.match(/^# (.*$)/m);
        const fileName = titleMatch ? titleMatch[1].trim().toLowerCase().replace(/[^a-z0-9]/g, "-") : "study-notes";
        
        // Set loading state
        const originalHtml = pdfBtn.innerHTML;
        pdfBtn.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> Rendering...`;
        
        // Clone notes to apply pristine black-on-white high contrast print styles
        const element = document.createElement("div");
        element.className = "markdown-body";
        element.style.padding = "20px";
        element.style.fontFamily = "'Outfit', sans-serif";
        element.style.color = "#000";
        element.style.backgroundColor = "#fff";
        
        // Re-compile markdown inside this element to ensure dark gradients aren't printed
        const parser = typeof marked.parse === 'function' ? marked.parse : marked;
        element.innerHTML = parser(generatedMarkdown);
        
        // Apply immediate inline resets for table borders
        element.querySelectorAll("table").forEach(t => {
            t.style.border = "1px solid #ddd";
            t.style.color = "#000";
        });
        element.querySelectorAll("th").forEach(th => {
            th.style.backgroundColor = "#f1f5f9";
            th.style.color = "#000";
        });
        element.querySelectorAll("blockquote").forEach(bq => {
            bq.style.backgroundColor = "#f8fafc";
            bq.style.borderLeft = "4px solid #4f46e5";
            bq.style.color = "#334155";
        });

        const opt = {
            margin:       [15, 15, 15, 15],
            filename:     `${fileName}-study-notes.pdf`,
            image:        { type: 'jpeg', quality: 0.98 },
            html2canvas:  { scale: 2, useCORS: true },
            jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };

        html2pdf().set(opt).from(element).save().then(() => {
            pdfBtn.innerHTML = originalHtml;
        }).catch(err => {
            console.error("PDF compiling error:", err);
            pdfBtn.innerHTML = originalHtml;
            alert("Error compiling PDF. Check browser configurations.");
        });
    });

    // 3. Text to Speech TTS
    function setupSpeechSynthesis() {
        if (!('speechSynthesis' in window)) {
            speakBtn.style.display = "none"; // Hide TTS button if browser unsupported
        }
    }

    speakBtn.addEventListener("click", () => {
        if (!generatedMarkdown) return;
        
        if (window.speechSynthesis.speaking) {
            stopSpeech();
        } else {
            startSpeech();
        }
    });

    function startSpeech() {
        // Extract clean spoken words (exclude markdown symbols)
        const element = document.createElement("div");
        const parser = typeof marked.parse === 'function' ? marked.parse : marked;
        element.innerHTML = parser(generatedMarkdown);
        
        // Speak only the title and the first few subtopics for summary brevity
        const textToSpeak = element.innerText || element.textContent;
        const shortSpeech = textToSpeak.split("\n\n").slice(0, 5).join("\n\n"); // Read first few paragraphs

        synthUtterance = new SpeechSynthesisUtterance(shortSpeech);
        
        // Optional voice customization
        const voices = window.speechSynthesis.getVoices();
        const preferredVoice = voices.find(v => v.lang.startsWith("en-US") && v.name.includes("Natural")) || voices[0];
        if (preferredVoice) synthUtterance.voice = preferredVoice;

        synthUtterance.rate = 1.05; // Slightly faster for quick retention reading
        
        synthUtterance.onstart = () => {
            speakBtn.innerHTML = `<i class="fa-solid fa-square-stop" style="color:var(--color-danger);"></i> Stop`;
            speakBtn.classList.add("active-reading");
        };

        synthUtterance.onend = () => {
            speakBtn.innerHTML = `<i class="fa-solid fa-volume-high"></i> Listen`;
            speakBtn.classList.remove("active-reading");
        };

        synthUtterance.onerror = () => {
            speakBtn.innerHTML = `<i class="fa-solid fa-volume-high"></i> Listen`;
            speakBtn.classList.remove("active-reading");
        };

        window.speechSynthesis.speak(synthUtterance);
    }

    function stopSpeech() {
        window.speechSynthesis.cancel();
        speakBtn.innerHTML = `<i class="fa-solid fa-volume-high"></i> Listen`;
        speakBtn.classList.remove("active-reading");
    }

    // --------------------------------------------------------------------------
    // Recall MCQ Game Engine & Modal
    // --------------------------------------------------------------------------
    quizBtn.addEventListener("click", async () => {
        if (!generatedMarkdown) return;
        
        // Set loading states
        const originalHtml = quizBtn.innerHTML;
        quizBtn.innerHTML = `<i class="fa-solid fa-circle-notch fa-spin"></i> Analyzing...`;
        quizBtn.disabled = true;

        try {
            const response = await fetch(`${BACKEND_URL}/api/generate-quiz`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    study_notes: generatedMarkdown
                })
            });

            const data = await response.json();
            
            if (response.ok && data.success) {
                activeQuizData = data.quiz;
                startQuizMode();
            } else {
                alert(`Quiz Generation Failure: ${data.error || "Invalid response format"}`);
            }
        } catch (err) {
            console.error("Quiz endpoint error:", err);
            alert("Error reaching Quiz API backend. Mock quiz will be populated for offline trial.");
            // Offline fallback load
            activeQuizData = getMockOfflineQuiz();
            startQuizMode();
        } finally {
            quizBtn.innerHTML = originalHtml;
            quizBtn.disabled = false;
        }
    });

    function startQuizMode() {
        currentQuestionIdx = 0;
        quizScore = 0;
        
        // Open fullscreen modal
        quizContainer.classList.add("open");
        
        // Display screens
        quizBody.classList.remove("hide");
        resultsContainerId.classList.add("hide");

        renderQuizQuestion();
    }

    function renderQuizQuestion() {
        // Clear old answer choices
        quizExplanationContainer.classList.add("hide");
        quizOptionsContainer.innerHTML = "";
        quizSelectedAnswer = null;

        const currentQ = activeQuizData[currentQuestionIdx];
        
        // Set counters
        currentQNum.textContent = currentQuestionIdx + 1;
        totalQNum.textContent = activeQuizData.length;
        const percentage = ((currentQuestionIdx + 1) / activeQuizData.length) * 100;
        quizProgressFill.style.width = `${percentage}%`;

        // Render question title
        quizQuestionText.textContent = currentQ.question;

        // Render options grid
        currentQ.options.forEach((optText) => {
            const btn = document.createElement("button");
            btn.className = "quiz-option-btn";
            btn.innerHTML = `<span class="option-marker"></span> ${optText}`;
            btn.addEventListener("click", () => handleOptionSelection(btn, optText));
            quizOptionsContainer.appendChild(btn);
        });
    }

    function handleOptionSelection(selectedBtn, selectedText) {
        if (quizSelectedAnswer !== null) return; // Prevent double selecting
        
        const currentQ = activeQuizData[currentQuestionIdx];
        quizSelectedAnswer = selectedText;
        
        const optionButtons = quizOptionsContainer.querySelectorAll(".quiz-option-btn");
        
        // Lock all options
        optionButtons.forEach(btn => btn.disabled = true);
        
        const isCorrect = (selectedText === currentQ.answer);
        
        if (isCorrect) {
            quizScore++;
            selectedBtn.classList.add("correct");
            
            // Format dynamic explanation card
            quizExplanationContainer.className = "quiz-explanation-box correct-wrap";
            quizResultHeader.innerHTML = `<i class="fa-solid fa-circle-check"></i> Correct Response!`;
        } else {
            selectedBtn.classList.add("incorrect");
            
            // Highlight correct one as green
            optionButtons.forEach(btn => {
                if (btn.textContent.trim() === currentQ.answer.trim()) {
                    btn.classList.add("correct");
                }
            });

            quizExplanationContainer.className = "quiz-explanation-box incorrect-wrap";
            quizResultHeader.innerHTML = `<i class="fa-solid fa-circle-xmark"></i> Incorrect Selection`;
        }
        
        // Show explanation
        quizExplanationText.textContent = currentQ.explanation;
        quizExplanationContainer.classList.remove("hide");

        // Format next button label
        if (currentQuestionIdx === activeQuizData.length - 1) {
            nextQuestionBtn.innerHTML = `Finish Recall <i class="fa-solid fa-flag-checkered"></i>`;
        } else {
            nextQuestionBtn.innerHTML = `Next Question <i class="fa-solid fa-arrow-right"></i>`;
        }
    }

    nextQuestionBtn.addEventListener("click", () => {
        if (currentQuestionIdx === activeQuizData.length - 1) {
            showQuizResults();
        } else {
            currentQuestionIdx++;
            renderQuizQuestion();
        }
    });

    function showQuizResults() {
        quizBody.classList.add("hide");
        resultsContainerId.classList.remove("hide");

        quizScoreDisplay.textContent = `${quizScore} / ${activeQuizData.length}`;
        const pct = Math.round((quizScore / activeQuizData.length) * 100);
        quizPctDisplay.textContent = `${pct}%`;

        // Detailed motivational feedback
        if (pct === 100) {
            quizFeedbackMsg.textContent = "Spectacular! Perfect recall execution. You have fully synthesized this knowledge base.";
        } else if (pct >= 80) {
            quizFeedbackMsg.textContent = "Excellent work! Strong semantic mapping and concept definitions. Ready for testing.";
        } else if (pct >= 50) {
            quizFeedbackMsg.textContent = "Decent effort. Consider reviewing the 'Vocabulary' and 'Misconceptions' blocks before another run.";
        } else {
            quizFeedbackMsg.textContent = "Recall limits detected. Re-read the synthesized Detailed study notes and challenge yourself again!";
        }
    }

    // Modal Exit & restart logic
    closeQuizBtn.addEventListener("click", () => {
        quizContainer.classList.remove("open");
    });

    restartQuizBtn.addEventListener("click", () => {
        startQuizMode();
    });

    exitQuizBtn.addEventListener("click", () => {
        quizContainer.classList.remove("open");
    });

    // --------------------------------------------------------------------------
    // Local History Study Logs Sandbox Storage
    // --------------------------------------------------------------------------
    function saveNotesToHistory(inputVal, markdown, length, tone) {
        const titleMatch = markdown.match(/^# (.*$)/m);
        const notesTitle = titleMatch ? titleMatch[1].trim() : (currentInputType === "topic" ? inputVal : "Raw Summary Study Note");
        
        const historyItem = {
            id: Date.now().toString(),
            title: notesTitle,
            prompt: inputVal,
            markdown: markdown,
            length: length,
            tone: tone,
            type: currentInputType,
            timestamp: new Date().toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            })
        };

        let currentLogs = [];
        try {
            currentLogs = JSON.parse(localStorage.getItem("lumina_study_logs")) || [];
        } catch (e) {
            currentLogs = [];
        }

        // Avoid exact duplicate titles, shift to top if title matches
        currentLogs = currentLogs.filter(item => item.title.toLowerCase() !== notesTitle.toLowerCase());
        currentLogs.unshift(historyItem);

        // Keep maximum 30 guides stored in local sandbox to respect memory limits
        if (currentLogs.length > 30) {
            currentLogs.pop();
        }

        localStorage.setItem("lumina_study_logs", JSON.stringify(currentLogs));
        renderHistoryList();
    }

    function renderHistoryList() {
        let currentLogs = [];
        try {
            currentLogs = JSON.parse(localStorage.getItem("lumina_study_logs")) || [];
        } catch (e) {
            currentLogs = [];
        }

        // Filter based on search query if applicable
        const searchQuery = historySearch.value.trim().toLowerCase();
        if (searchQuery) {
            currentLogs = currentLogs.filter(log => 
                log.title.toLowerCase().includes(searchQuery) || 
                log.prompt.toLowerCase().includes(searchQuery)
            );
        }

        if (currentLogs.length === 0) {
            historyListContainer.innerHTML = `
                <div class="history-empty">
                    <i class="fa-regular fa-folder-open"></i>
                    <p>${searchQuery ? 'No search matches found.' : 'No study logs recorded yet. Generated notes will automatically save here.'}</p>
                </div>
            `;
            return;
        }

        historyListContainer.innerHTML = "";
        
        currentLogs.forEach(log => {
            const card = document.createElement("div");
            card.className = "history-item";
            card.innerHTML = `
                <div class="history-item-header">
                    <span class="history-item-title" title="${log.title}">${log.title}</span>
                    <button class="history-item-del" data-id="${log.id}" title="Delete Item"><i class="fa-solid fa-trash-can"></i></button>
                </div>
                <div class="history-item-footer">
                    <span class="history-item-type">${log.length} Guide</span>
                    <span class="history-item-date">${log.timestamp}</span>
                </div>
            `;

            // Reload item on click (skip if click was on delete button)
            card.addEventListener("click", (e) => {
                if (e.target.closest(".history-item-del")) return;
                
                generatedMarkdown = log.markdown;
                
                // Populate input panels with history choices
                if (log.type === "text") {
                    tabButtons[1].click();
                } else {
                    tabButtons[0].click();
                }
                studyInput.value = log.prompt;
                studyInput.dispatchEvent(new Event("input"));
                
                // Enforce select UI inputs matches reloaded items
                document.getElementById(`len-${log.length}`).checked = true;
                document.getElementById("tone-select").value = log.tone;
                
                renderGeneratedNotes(log.length, log.tone);
                closeHistoryDrawer();
            });

            // Handle delete items click
            const delBtn = card.querySelector(".history-item-del");
            delBtn.addEventListener("click", () => deleteHistoryItem(log.id));

            historyListContainer.appendChild(card);
        });
    }

    function deleteHistoryItem(id) {
        let currentLogs = [];
        try {
            currentLogs = JSON.parse(localStorage.getItem("lumina_study_logs")) || [];
        } catch (e) {
            currentLogs = [];
        }

        currentLogs = currentLogs.filter(log => log.id !== id);
        localStorage.setItem("lumina_study_logs", JSON.stringify(currentLogs));
        renderHistoryList();
    }

    clearHistoryBtn.addEventListener("click", () => {
        if (confirm("Are you sure you want to permanently delete all saved study logs from your browser history?")) {
            localStorage.removeItem("lumina_study_logs");
            renderHistoryList();
        }
    });

    historySearch.addEventListener("input", renderHistoryList);

    // History Sidebar drawer toggle hooks
    toggleHistoryBtn.addEventListener("click", openHistoryDrawer);
    closeHistoryBtn.addEventListener("click", closeHistoryDrawer);
    historyOverlay.addEventListener("click", closeHistoryDrawer);

    function openHistoryDrawer() {
        historySidebar.classList.add("open");
        historyOverlay.classList.add("open");
        historySearch.focus();
        renderHistoryList(); // Re-render in case local keys changed
    }

    function closeHistoryDrawer() {
        historySidebar.classList.remove("open");
        historyOverlay.classList.remove("open");
    }

    // Static fallback mock array if backend quiz fetch errors offline
    function getMockOfflineQuiz() {
        return [
            {
                "question": "Which of these variables is fundamental in compiling custom client-side study PDF formats?",
                "options": [
                    "marked.js parser references",
                    "html2pdf.js element templates",
                    "CSS variables configurations",
                    "Local storage JSON schemas"
                ],
                "answer": "html2pdf.js element templates",
                "explanation": "To compile clean PDFs client-side, the system utilizes standard html2pdf.js configurations to print styled elements directly from the HTML sandbox."
            },
            {
                "question": "What is the key advantage of structured Generative AI summarizations?",
                "options": [
                    "Faster system compile steps",
                    "Higher learning density, organized logical subdivisions, and clearer definition breakdowns",
                    "Reducing backend networking overhead",
                    "Replacing traditional databases completely"
                ],
                "answer": "Higher learning density, organized logical subdivisions, and clearer definition breakdowns",
                "explanation": "Structured GenAI excels at educational synthesis because it formats dry reference text into easily reviewable sections like Vocabulary Guides and Common Pitfalls."
            }
        ];
    }
});
