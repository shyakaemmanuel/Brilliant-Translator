// DOM Elements
const sourceLangSelect = document.getElementById('sourceLang');
const targetLangSelect = document.getElementById('targetLang');
const sourceLangLabel = document.getElementById('sourceLangLabel');
const targetLangLabel = document.getElementById('targetLangLabel');
const sourceText = document.getElementById('sourceText');
const outputText = document.getElementById('outputText');
const charCount = document.getElementById('charCount');
const swapBtn = document.getElementById('swapBtn');
const copyBtn = document.getElementById('copyBtn');
const clearSource = document.getElementById('clearSource');
const loadingIndicator = document.getElementById('loadingIndicator');
const errorMessage = document.getElementById('errorMessage');
const errorText = document.getElementById('errorText');
const closeError = document.getElementById('closeError');

// Speaker buttons
const speakSourceBtn = document.getElementById('speakSourceBtn');
const speakTargetBtn = document.getElementById('speakTargetBtn');

// Language names mapping - will be loaded dynamically
let languageNames = {};

// Auto-translation state
let autoTranslateTimeout;
let isAutoTranslating = false;
let lastAutoTranslationRequest = null;

// Load languages from API
async function loadLanguages() {
    try {
        const response = await fetch('/languages');
        if (response.ok) {
            languageNames = await response.json();
        }
    } catch (error) {
        console.error('Failed to load languages:', error);
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', async () => {
    await loadLanguages();
    updateLanguageLabels();
    updateCharCount();
});

// Auto-translation function with 500ms debouncing
function debouncedAutoTranslate(text, sourceLang, targetLang, delay = 500) {
    clearTimeout(autoTranslateTimeout);
    
    if (!text || !text.trim()) {
        outputText.textContent = '';
        return;
    }
    
    if (sourceLang === targetLang) {
        outputText.textContent = text;
        return;
    }
    
    autoTranslateTimeout = setTimeout(async () => {
        await performAutoTranslation(text, sourceLang, targetLang);
    }, delay);
}

// Auto-translation function
async function performAutoTranslation(text, source_lang, target_lang) {
    if (isAutoTranslating) return;
    
    const currentRequest = { text, source_lang, target_lang };
    lastAutoTranslationRequest = currentRequest;
    isAutoTranslating = true;
    
    try {
        let detectedSource = source_lang;
        
        if (source_lang === 'auto') {
            const detectResponse = await fetch('/detect-language', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ text: text }),
            });
            
            if (detectResponse.ok) {
                const detectData = await detectResponse.json();
                detectedSource = detectData.language;
                sourceLangLabel.textContent = languageNames[detectedSource] || detectedSource;
            }
        }
        
        const response = await fetch('/translate', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                text: text,
                source: detectedSource,
                target: target_lang,
            }),
        });
        
        if (lastAutoTranslationRequest !== currentRequest) {
            return;
        }
        
        const data = await response.json();
        
        if (response.ok) {
            outputText.textContent = data.translatedText;
        } else {
            showError(data.error || 'Translation failed');
        }
    } catch (error) {
        console.error('Auto-translation error:', error);
        if (lastAutoTranslationRequest === currentRequest) {
            showError('Translation service unavailable');
        }
    } finally {
        isAutoTranslating = false;
    }
}

// Event Listeners with auto-translation
sourceText.addEventListener('input', (e) => {
    updateCharCount();
    hideError();
    const sourceLang = sourceLangSelect.value;
    const targetLang = targetLangSelect.value;
    debouncedAutoTranslate(e.target.value, sourceLang, targetLang);
});

sourceLangSelect.addEventListener('change', () => {
    updateLanguageLabels();
    hideError();
    const text = sourceText.value;
    const targetLang = targetLangSelect.value;
    debouncedAutoTranslate(text, sourceLangSelect.value, targetLang);
});

targetLangSelect.addEventListener('change', () => {
    updateLanguageLabels();
    hideError();
    const text = sourceText.value;
    const sourceLang = sourceLangSelect.value;
    debouncedAutoTranslate(text, sourceLang, targetLangSelect.value);
});

swapBtn.addEventListener('click', swapLanguages);

clearSource.addEventListener('click', () => {
    sourceText.value = '';
    outputText.textContent = '';
    updateCharCount();
    hideError();
    sourceText.focus();
});

copyBtn.addEventListener('click', copyToClipboard);
speakSourceBtn.addEventListener('click', () => speakText(sourceText.value, sourceLangSelect.value));
speakTargetBtn.addEventListener('click', () => speakText(outputText.textContent, targetLangSelect.value));

closeError.addEventListener('click', hideError);

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        hideError();
    }
});

function updateCharCount() {
    const count = sourceText.value.length;
    charCount.textContent = count;
}

function updateLanguageLabels() {
    const sourceValue = sourceLangSelect.value;
    const targetValue = targetLangSelect.value;
    
    if (sourceValue === 'auto') {
        sourceLangLabel.textContent = 'Auto-detect';
    } else {
        sourceLangLabel.textContent = languageNames[sourceValue] || sourceValue;
    }
    
    targetLangLabel.textContent = languageNames[targetValue] || targetValue;
}

// Swap languages function
function swapLanguages() {
    const sourceValue = sourceLangSelect.value;
    const targetValue = targetLangSelect.value;
    
    if (sourceValue === 'auto') {
        showError('Please select a source language before swapping');
        return;
    }
    
    sourceLangSelect.value = targetValue;
    targetLangSelect.value = sourceValue;
    
    const tempText = sourceText.value;
    sourceText.value = outputText.textContent;
    outputText.textContent = tempText;
    
    updateLanguageLabels();
    updateCharCount();
    hideError();
    
    // Trigger auto-translation with swapped text
    debouncedAutoTranslate(sourceText.value, sourceLangSelect.value, targetLangSelect.value);
}

async function copyToClipboard() {
    const text = outputText.textContent;
    
    if (!text) {
        return;
    }
    
    try {
        await navigator.clipboard.writeText(text);
        
        copyBtn.classList.add('copied');
        copyBtn.querySelector('.copy-text').textContent = 'Copied!';
        
        setTimeout(() => {
            copyBtn.classList.remove('copied');
            copyBtn.querySelector('.copy-text').textContent = 'Copy';
        }, 2000);
        
    } catch (error) {
        console.error('Copy failed:', error);
        showError('Failed to copy to clipboard');
    }
}

function showError(message) {
    errorText.textContent = message;
    errorMessage.classList.add('active');
    
    setTimeout(() => {
        hideError();
    }, 5000);
}

function hideError() {
    errorMessage.classList.remove('active');
}

// Text-to-speech functionality
function speakText(text, lang) {
    if (!text || !text.trim()) {
        showError('No text to speak');
        return;
    }

    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);

    const speechLangMap = {
        'en': 'en-US', 'fr': 'fr-FR', 'es': 'es-ES', 'de': 'de-DE',
        'it': 'it-IT', 'pt': 'pt-BR', 'ru': 'ru-RU', 'zh': 'zh-CN',
        'ja': 'ja-JP', 'ko': 'ko-KR', 'ar': 'ar-SA', 'hi': 'hi-IN',
        'tr': 'tr-TR', 'nl': 'nl-NL', 'pl': 'pl-PL', 'uk': 'uk-UA',
        'cs': 'cs-CZ', 'sv': 'sv-SE', 'fi': 'fi-FI', 'el': 'el-GR',
        'he': 'he-IL', 'th': 'th-TH', 'vi': 'vi-VN', 'id': 'id-ID',
        'ms': 'ms-MY', 'fa': 'fa-IR', 'ur': 'ur-PK', 'bn': 'bn-IN',
        'ta': 'ta-IN', 'te': 'te-IN', 'ml': 'ml-IN', 'kn': 'kn-IN',
        'gu': 'gu-IN', 'mr': 'mr-IN', 'pa': 'pa-IN', 'ro': 'ro-RO',
        'hu': 'hu-HU', 'sk': 'sk-SK', 'bg': 'bg-BG', 'ca': 'ca-ES',
        'hr': 'hr-HR', 'sr': 'sr-RS', 'sl': 'sl-SI', 'lt': 'lt-LT',
        'lv': 'lv-LV', 'et': 'et-EE', 'rw': 'en-US'
    };

    utterance.lang = speechLangMap[lang] || 'en-US';
    utterance.rate = 0.9;
    utterance.pitch = 1;
    utterance.volume = 1;

    const isSource = lang === sourceLangSelect.value;
    const button = isSource ? speakSourceBtn : speakTargetBtn;

    button.classList.add('speaking');

    utterance.onstart = () => { button.classList.add('speaking'); };
    utterance.onend = () => { button.classList.remove('speaking'); };
    utterance.onerror = (event) => {
        button.classList.remove('speaking');
        console.error('Speech synthesis error:', event);
        showError('Text-to-speech not available for this language');
    };

    try {
        window.speechSynthesis.speak(utterance);
    } catch (error) {
        button.classList.remove('speaking');
        console.error('Speech synthesis error:', error);
        showError('Text-to-speech not available');
    }
}

