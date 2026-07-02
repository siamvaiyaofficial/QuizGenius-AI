/**
 * QuizGenius AI - Application JavaScript
 * Orchestrates views, handles Gemini API integration, and manages quiz states.
 */

// Application Constants
const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent";

// Application State
const state = {
    apiKey: '',
    quizData: null, 
    currentQuestionIndex: 0,
    userAnswers: [], 
    score: 0,
    isFeedbackShown: false,
    timerInterval: null, 
    timeLeft: 30,        
    config: {
        topic: '',
        difficulty: 'Intermediate',
        count: 5,
        instantFeedback: true
    }
};

// DOM Elements
const elements = {
    viewApiKey: document.getElementById('view-api-key'),
    viewDashboard: document.getElementById('view-dashboard'),
    viewLoading: document.getElementById('view-loading'),
    viewQuiz: document.getElementById('view-quiz'),
    viewResults: document.getElementById('view-results'),
    btnChangeKey: document.getElementById('btn-change-key'),
    inputApiKey: document.getElementById('input-api-key'),
    btnToggleKeyVisibility: document.getElementById('btn-toggle-key-visibility'),
    iconEyeOpen: document.getElementById('icon-eye-open'),
    iconEyeClosed: document.getElementById('icon-eye-closed'),
    apiKeyError: document.getElementById('api-key-error'),
    errorMessage: document.getElementById('error-message'),
    btnSaveKey: document.getElementById('btn-save-key'),
    formQuizConfig: document.getElementById('form-quiz-config'),
    inputTopic: document.getElementById('input-topic'),
    selectDifficulty: document.getElementById('select-difficulty'),
    selectQuestionsCount: document.getElementById('select-questions-count'),
    toggleInstantFeedback: document.getElementById('toggle-instant-feedback'),
    btnGenerateQuiz: document.getElementById('btn-generate-quiz'),
    suggestionChips: document.querySelectorAll('.suggestion-chips .chip'),
    loadingStatusText: document.getElementById('loading-status-text'),
    textCurrentNum: document.getElementById('text-current-num'),
    textTotalNum: document.getElementById('text-total-num'),
    quizProgressFill: document.getElementById('quiz-progress-fill'),
    textQuestion: document.getElementById('text-question'),
    optionsList: document.getElementById('options-list'),
    instantFeedbackBox: document.getElementById('instant-feedback-box'),
    textExplanation: document.getElementById('text-explanation'),
    btnQuizNext: document.getElementById('btn-quiz-next'),
    textBtnNext: document.getElementById('text-btn-next'),
    quizTimerWrap: document.getElementById('quiz-timer-wrap'), 
    textTimer: document.getElementById('text-timer'),           
    resultsCircleFill: document.getElementById('results-circle-fill'),
    textScorePercentage: document.getElementById('text-score-percentage'),
    textScoreCorrect: document.getElementById('text-score-correct'),
    textScoreTotal: document.getElementById('text-score-total'),
    resultsBadge: document.getElementById('results-badge'),
    resultsBadgeDesc: document.getElementById('results-badge-desc'),
    btnRestartQuiz: document.getElementById('btn-restart-quiz'),
    btnNewQuiz: document.getElementById('btn-new-quiz'),
    reviewList: document.getElementById('review-list'),
    modalKeyConfig: document.getElementById('modal-key-config'),
    btnCloseModal: document.getElementById('btn-close-modal'),
    inputModalApiKey: document.getElementById('input-modal-api-key'),
    modalKeyError: document.getElementById('modal-key-error'),
    modalErrorMessage: document.getElementById('modal-error-message'),
    btnDeleteKey: document.getElementById('btn-delete-key'),
    btnUpdateKey: document.getElementById('btn-update-key')
};

const loadingMessages = [
    "Analyzing subject requirements...",
    "Consulting the Gemini knowledge vault...",
    "Formulating engaging quiz questions...",
    "Structuring options and trick choices...",
    "Double-checking answers and explanations...",
    "Synthesizing the perfect learning challenge..."
];
let loadingMessageInterval = null;

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
    loadCachedApiKey();
    setupEventListeners();
});

function loadCachedApiKey() {
    const cachedKey = localStorage.getItem('gemini_api_key');
    if (cachedKey) {
        state.apiKey = cachedKey;
        elements.inputApiKey.value = cachedKey;
        elements.inputModalApiKey.value = cachedKey;
        showView(elements.viewDashboard);
        elements.btnChangeKey.classList.remove('hidden');
    } else {
        showView(elements.viewApiKey);
        elements.btnChangeKey.classList.add('hidden');
    }
}

function showView(targetView) {
    const views = [elements.viewApiKey, elements.viewDashboard, elements.viewLoading, elements.viewQuiz, elements.viewResults];
    views.forEach(view => {
        view.classList.toggle('hidden', view !== targetView);
    });
}

function setupEventListeners() {
    elements.btnToggleKeyVisibility.addEventListener('click', () => {
        const isPassword = elements.inputApiKey.type === 'password';
        elements.inputApiKey.type = isPassword ? 'text' : 'password';
        elements.iconEyeOpen.classList.toggle('hidden', isPassword);
        elements.iconEyeClosed.classList.toggle('hidden', !isPassword);
    });

    elements.btnSaveKey.addEventListener('click', handleSaveApiKey);
    
    elements.inputApiKey.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleSaveApiKey();
    });

    elements.suggestionChips.forEach(chip => {
        chip.addEventListener('click', () => {
            elements.inputTopic.value = chip.getAttribute('data-topic');
            elements.inputTopic.focus();
        });
    });

    elements.btnGenerateQuiz.addEventListener('click', handleGenerateQuiz);

    elements.btnChangeKey.addEventListener('click', () => {
        elements.inputModalApiKey.value = state.apiKey;
        elements.modalKeyError.classList.add('hidden');
        elements.modalKeyConfig.classList.remove('hidden');
    });

    elements.btnCloseModal.addEventListener('click', () => {
        elements.modalKeyConfig.classList.add('hidden');
    });

    elements.btnDeleteKey.addEventListener('click', () => {
        localStorage.removeItem('gemini_api_key');
        state.apiKey = '';
        elements.modalKeyConfig.classList.add('hidden');
        elements.btnChangeKey.classList.add('hidden');
        showView(elements.viewApiKey);
    });

    elements.btnUpdateKey.addEventListener('click', handleUpdateApiKey);
    elements.btnQuizNext.addEventListener('click', handleNextQuestionClick);
    elements.btnRestartQuiz.addEventListener('click', handleRestartQuiz);
    elements.btnNewQuiz.addEventListener('click', () => showView(elements.viewDashboard));
}

async function validateApiKey(key) {
    if (!key) throw new Error("API Key cannot be empty.");
    const testUrl = `${GEMINI_API_URL}?key=${encodeURIComponent(key)}`;
    const response = await fetch(testUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            contents: [{ parts: [{ text: "Hi" }] }],
            generationConfig: { maxOutputTokens: 5 }
        })
    });
    if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error?.message || `HTTP ${response.status} Error`);
    }
    return true;
}

async function handleSaveApiKey() {
    const key = elements.inputApiKey.value.trim();
    setButtonLoading(elements.btnSaveKey, true, "Verifying...");
    elements.apiKeyError.classList.add('hidden');
    try {
        await validateApiKey(key);
        state.apiKey = key;
        localStorage.setItem('gemini_api_key', key);
        elements.btnChangeKey.classList.remove('hidden');
        showView(elements.viewDashboard);
    } catch (error) {
        elements.errorMessage.textContent = error.message;
        elements.apiKeyError.classList.remove('hidden');
    } finally {
        setButtonLoading(elements.btnSaveKey, false, "Verify & Continue");
    }
}

async function handleUpdateApiKey() {
    const key = elements.inputModalApiKey.value.trim();
    setButtonLoading(elements.btnUpdateKey, true, "Saving...");
    elements.modalKeyError.classList.add('hidden');
    try {
        await validateApiKey(key);
        state.apiKey = key;
        localStorage.setItem('gemini_api_key', key);
        elements.modalKeyConfig.classList.add('hidden');
    } catch (error) {
        elements.modalErrorMessage.textContent = error.message;
        elements.modalKeyError.classList.remove('hidden');
    } finally {
        setButtonLoading(elements.btnUpdateKey, false, "Save Changes");
    }
}

function setButtonLoading(buttonEl, isLoading, text) {
    buttonEl.disabled = isLoading;
    buttonEl.querySelector('span').textContent = text;
}

async function handleGenerateQuiz() {
    const topic = elements.inputTopic.value.trim();
    if (!topic) { elements.inputTopic.reportValidity(); return; }

    state.config.topic = topic;
    state.config.difficulty = elements.selectDifficulty.value;
    state.config.count = parseInt(elements.selectQuestionsCount.value, 10);
    state.config.instantFeedback = elements.toggleInstantFeedback.checked;

    showView(elements.viewLoading);
    startLoadingMessages();

    try {
        const quiz = await callGeminiToGenerateQuiz(state.config);
        if (!quiz || !quiz.questions) throw new Error("Invalid AI output.");
        state.quizData = quiz;
        startQuizPlayback();
    } catch (err) {
        alert(`Failed: ${err.message}`);
        showView(elements.viewDashboard);
    } finally {
        stopLoadingMessages();
    }
}

async function callGeminiToGenerateQuiz(config) {
    const apiEndpoint = `${GEMINI_API_URL}?key=${encodeURIComponent(state.apiKey)}`;
    const responseSchema = {
        type: "OBJECT",
        properties: {
            quizTitle: { type: "STRING" },
            description: { type: "STRING" },
            questions: {
                type: "ARRAY",
                items: {
                    type: "OBJECT",
                    properties: {
                        questionText: { type: "STRING" },
                        options: { type: "ARRAY", items: { type: "STRING" } },
                        correctOptionIndex: { type: "INTEGER" },
                        explanation: { type: "STRING" }
                    },
                    required: ["questionText", "options", "correctOptionIndex", "explanation"]
                }
            }
        },
        required: ["quizTitle", "description", "questions"]
    };

    const promptText = `Generate a ${config.difficulty} level quiz on ${config.topic} with ${config.count} questions. JSON ONLY.`;

    const requestBody = {
        contents: [{ parts: [{ text: promptText }] }],
        generationConfig: { responseMimeType: "application/json", responseSchema: responseSchema, temperature: 0.7 }
    };

    const response = await fetch(apiEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody)
    });

    const data = await response.json();
    return JSON.parse(data.candidates[0].content.parts[0].text);
}

function startLoadingMessages() {
    let index = 0;
    loadingMessageInterval = setInterval(() => {
        elements.loadingStatusText.textContent = loadingMessages[index++ % loadingMessages.length];
    }, 2500);
}

function stopLoadingMessages() {
    clearInterval(loadingMessageInterval);
}

function startTimer() {
    stopTimer();
    state.timeLeft = 30;
    elements.quizTimerWrap.classList.remove('hidden');
    updateTimerDisplay();

    state.timerInterval = setInterval(() => {
        state.timeLeft--;
        updateTimerDisplay();
        if (state.timeLeft <= 0) {
            stopTimer();
            handleTimeOut();
        }
    }, 1000);
}

function stopTimer() {
    if (state.timerInterval) clearInterval(state.timerInterval);
}

function updateTimerDisplay() {
    const sec = state.timeLeft < 10 ? `0${state.timeLeft}` : state.timeLeft;
    elements.textTimer.textContent = `00:${sec}`;
    elements.textTimer.style.color = state.timeLeft <= 5 ? "#ef4444" : "var(--secondary)";
}

function handleTimeOut() {
    if (state.userAnswers[state.currentQuestionIndex] === undefined) {
        state.userAnswers[state.currentQuestionIndex] = null;
    }
    handleNextQuestionClick();
}

function startQuizPlayback() {
    state.currentQuestionIndex = 0;
    state.userAnswers = [];
    state.score = 0;
    elements.textTotalNum.textContent = state.quizData.questions.length;
    renderCurrentQuestion();
    showView(elements.viewQuiz);
}

function renderCurrentQuestion() {
    const question = state.quizData.questions[state.currentQuestionIndex];
    elements.textCurrentNum.textContent = state.currentQuestionIndex + 1;
    elements.quizProgressFill.style.width = `${(state.currentQuestionIndex / state.quizData.questions.length) * 100}%`;
    elements.textQuestion.textContent = question.questionText;
    elements.optionsList.innerHTML = '';
    elements.instantFeedbackBox.classList.add('hidden');
    elements.btnQuizNext.classList.add('hidden');
    state.isFeedbackShown = false;

    const labels = ['A', 'B', 'C', 'D'];
    question.options.forEach((opt, idx) => {
        const btn = document.createElement('button');
        btn.className = 'option-btn ripple';
        btn.innerHTML = `<span class="option-badge">${labels[idx]}</span><span class="option-content">${escapeHTML(opt)}</span>`;
        btn.onclick = () => handleOptionSelection(idx);
        elements.optionsList.appendChild(btn);
    });

    startTimer(); 
}

/**
 * FIXED: উত্তর ভুল হলে লাল এবং "Incorrect!" দেখানোর লজিক
 */
function handleOptionSelection(idx) {
    if (state.config.instantFeedback && state.isFeedbackShown) return;
    
    stopTimer(); 

    state.userAnswers[state.currentQuestionIndex] = idx;
    
    if (!state.config.instantFeedback) {
        elements.optionsList.querySelectorAll('.option-btn').forEach((b, i) => b.classList.toggle('selected', i === idx));
        elements.btnQuizNext.classList.remove('hidden');
        updateNextButtonText();
        return;
    }

    state.isFeedbackShown = true;
    const q = state.quizData.questions[state.currentQuestionIndex];
    const isCorrect = idx === q.correctOptionIndex;
    if (isCorrect) state.score++;

    // অপশন বাটনের রং পরিবর্তন
    elements.optionsList.querySelectorAll('.option-btn').forEach((btn, i) => {
        btn.classList.add('disabled');
        if (i === q.correctOptionIndex) btn.classList.add('correct');
        else if (i === idx) btn.classList.add('incorrect');
    });

    // ফিডব্যাক বক্সের টেক্সট এবং রং সেট করা
    const indicator = elements.instantFeedbackBox.querySelector('.feedback-indicator');
    const indicatorText = elements.instantFeedbackBox.querySelector('.indicator-text');

    if (isCorrect) {
        indicatorText.textContent = "Correct!";
        indicator.classList.remove('incorrect-mode');
        indicator.classList.add('correct-mode');
    } else {
        indicatorText.textContent = "Incorrect!";
        indicator.classList.remove('correct-mode');
        indicator.classList.add('incorrect-mode');
    }

    elements.instantFeedbackBox.classList.remove('hidden');
    elements.textExplanation.textContent = q.explanation;
    elements.btnQuizNext.classList.remove('hidden');
    updateNextButtonText();
}

function updateNextButtonText() {
    const isLast = state.currentQuestionIndex === state.quizData.questions.length - 1;
    elements.textBtnNext.textContent = isLast ? "View Quiz Results" : "Next Question";
}

function handleNextQuestionClick() {
    stopTimer();
    if (!state.config.instantFeedback) {
        const q = state.quizData.questions[state.currentQuestionIndex];
        if (state.userAnswers[state.currentQuestionIndex] === q.correctOptionIndex) state.score++;
    }

    if (state.currentQuestionIndex < state.quizData.questions.length - 1) {
        state.currentQuestionIndex++;
        renderCurrentQuestion();
    } else {
        renderResults();
    }
}

function renderResults() {
    stopTimer();
    showView(elements.viewResults);
    const total = state.quizData.questions.length;
    const percentage = Math.round((state.score / total) * 100);
    elements.textScorePercentage.textContent = `${percentage}%`;
    elements.textScoreCorrect.textContent = state.score;
    elements.textScoreTotal.textContent = total;

    const circumference = 314.16;
    elements.resultsCircleFill.style.strokeDashoffset = circumference - (percentage / 100) * circumference;

    let badge = percentage >= 80 ? "Quiz Titan" : percentage >= 50 ? "Savvy Achiever" : "Explorer";
    elements.resultsBadge.textContent = badge;
    renderReviewSection();
}

function renderReviewSection() {
    elements.reviewList.innerHTML = '';
    state.quizData.questions.forEach((q, i) => {
        const userIdx = state.userAnswers[i];
        const isCorrect = userIdx === q.correctOptionIndex;
        const div = document.createElement('div');
        div.className = 'review-item';
        div.innerHTML = `
            <div class="review-item-header">
                <span>${i + 1}. ${escapeHTML(q.questionText)}</span>
                <span class="review-badge ${isCorrect ? 'correct' : 'incorrect'}">${isCorrect ? 'Correct' : 'Wrong'}</span>
            </div>
            <div class="review-explanation-line"><strong>Explanation:</strong> ${escapeHTML(q.explanation)}</div>
        `;
        elements.reviewList.appendChild(div);
    });
}

function handleRestartQuiz() { startQuizPlayback(); }

function escapeHTML(str) {
    return str.replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}