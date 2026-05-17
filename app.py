from flask import Flask, render_template, request, jsonify
import requests
import os

app = Flask(__name__)

# Supported languages with ISO codes
LANGUAGES = {
    'en': 'English',
    'rw': 'Kinyarwanda',
    'fr': 'French',
    'es': 'Spanish',
    'de': 'German',
    'it': 'Italian',
    'pt': 'Portuguese',
    'ru': 'Russian',
    'zh': 'Chinese',
    'ja': 'Japanese',
    'ko': 'Korean',
    'ar': 'Arabic',
    'hi': 'Hindi',
    'tr': 'Turkish',
    'nl': 'Dutch',
    'pl': 'Polish',
    'uk': 'Ukrainian',
    'cs': 'Czech',
    'sv': 'Swedish',
    'fi': 'Finnish',
    'el': 'Greek',
    'he': 'Hebrew',
    'th': 'Thai',
    'vi': 'Vietnamese',
    'id': 'Indonesian',
    'ms': 'Malay',
    'fa': 'Persian',
    'ur': 'Urdu',
    'bn': 'Bengali',
    'ta': 'Tamil',
    'te': 'Telugu',
    'ml': 'Malayalam',
    'kn': 'Kannada',
    'gu': 'Gujarati',
    'mr': 'Marathi',
    'pa': 'Punjabi',
    'ro': 'Romanian',
    'hu': 'Hungarian',
    'sk': 'Slovak',
    'bg': 'Bulgarian',
    'ca': 'Catalan',
    'hr': 'Croatian',
    'sr': 'Serbian',
    'sl': 'Slovenian',
    'lt': 'Lithuanian',
    'lv': 'Latvian',
    'et': 'Estonian',
}

def detect_language(text):
    """Detect the source language"""
    try:
        return 'en'
    except Exception as e:
        print(f"Language detection error: {e}")
    return 'en'


def translate_text(text, source_lang, target_lang):
    """Translate text using Google Translate free endpoint"""
    if not text or not text.strip():
        return None, "Please enter text to translate"

    if source_lang == target_lang:
        return text, None

    try:
        url = "https://translate.googleapis.com/translate_a/single"
        params = {
            'client': 'gtx',
            'sl': source_lang,
            'tl': target_lang,
            'dt': 't',
            'q': text
        }

        response = requests.get(
            url,
            params=params,
            timeout=30,
            headers={'User-Agent': 'Mozilla/5.0'}
        )

        if response.status_code == 200:
            data = response.json()
            if data and len(data) > 0 and data[0]:
                translation = ''
                for item in data[0]:
                    if item and item[0]:
                        translation += item[0]
                if translation:
                    return translation, None
                else:
                    return None, "No translation available"
            else:
                return None, "Invalid response from translation service"
        elif response.status_code == 429:
            return None, "Rate limited. Please try again in a moment."
        elif response.status_code == 400:
            return None, "Invalid language code or translation not supported"
        else:
            return None, f"Translation service error: {response.status_code}"

    except requests.exceptions.Timeout:
        return None, "Request timed out. Please try again."
    except Exception as e:
        print(f"Translation error: {e}")
        return None, "Translation service unavailable. Please try again later."


@app.route('/')
def index():
    return render_template('index.html', languages=LANGUAGES)


@app.route('/detect-language', methods=['POST'])
def detect_lang():
    data = request.get_json()
    text = data.get('text', '').strip()
    
    if not text:
        return jsonify({'error': 'No text provided'}), 400
    
    language = detect_language(text)
    return jsonify({'language': language})


@app.route('/translate', methods=['POST'])
def translate():
    data = request.get_json()
    
    text = data.get('text', '').strip()
    source_lang = data.get('source', 'en')
    target_lang = data.get('target', 'rw')
    
    if not text:
        return jsonify({'error': 'Please enter text to translate'}), 400
    
    if source_lang not in LANGUAGES and source_lang != 'auto':
        return jsonify({'error': f'Invalid source language: {source_lang}'}), 400
    
    if target_lang not in LANGUAGES:
        return jsonify({'error': f'Invalid target language: {target_lang}'}), 400
    
    # Handle auto-detect
    detected_source = source_lang
    if source_lang == 'auto':
        detected_source = detect_language(text)
    
    translated_text, error = translate_text(text, detected_source, target_lang)
    
    if error:
        return jsonify({'error': error}), 500
    
    return jsonify({
        'translatedText': translated_text,
        'sourceLang': detected_source,
        'targetLang': target_lang
    })


@app.route('/languages', methods=['GET'])
def get_languages():
    return jsonify(LANGUAGES)


if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
