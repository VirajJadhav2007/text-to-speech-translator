import asyncio
import time
import uuid
from pathlib import Path

import edge_tts
from deep_translator import MyMemoryTranslator
from flask import Flask, jsonify, request, send_from_directory
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address

app = Flask(__name__, static_folder="../frontend", static_url_path="")
limiter = Limiter(get_remote_address, app=app)

AUDIO = Path(__file__).parent.resolve() / "audio"
AUDIO.mkdir(exist_ok=True)
MAX_LENGTH = 500

# code: (name, female voice, male voice)
LANGUAGES = {
    "en-US": ("English", "Jenny", "Guy"),
    "hi-IN": ("Hindi", "Swara", "Madhur"),
    "gu-IN": ("Gujarati", "Dhwani", "Niranjan"),
    "mr-IN": ("Marathi", "Aarohi", "Manohar"),
    "es-ES": ("Spanish", "Elvira", "Alvaro"),
    "fr-FR": ("French", "Denise", "Henri"),
    "de-DE": ("German", "Katja", "Conrad"),
}

# fixed translations for "hello"
HELLO = {
    "hi-IN": "नमस्ते",
    "gu-IN": "નમસ્તે",
    "mr-IN": "नमस्कार",
    "es-ES": "Hola",
    "fr-FR": "Bonjour",
    "de-DE": "Hallo",
}


def voices_for(code):
    _, female, male = LANGUAGES[code]
    return [
        {"id": f"{code}-{female}Neural", "name": f"{female} (female)"},
        {"id": f"{code}-{male}Neural", "name": f"{male} (male)"},
    ]


def fail(message, status=400):
    return jsonify(success=False, error=message), status


def translate(text, language):
    """Translate English text into the selected language."""
    if language == "en-US":
        return text
    if text.lower().strip(" .!") == "hello":
        return HELLO[language]
    return MyMemoryTranslator(source="en-GB", target=language).translate(text)


@app.errorhandler(429)
def too_many(e):
    return fail("Too many requests. Wait a minute.", 429)


@app.get("/")
def home():
    return app.send_static_file("index.html")


@app.get("/api/health")
def health():
    return jsonify(status="ok")


@app.get("/api/voices")
def voices():
    return jsonify(languages=[
        {"code": code, "name": info[0], "voices": voices_for(code)}
        for code, info in LANGUAGES.items()
    ])


@app.post("/api/tts")
@limiter.limit("10 per minute")
def tts():
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return fail("Send valid JSON.")

    text = data.get("text")
    language = data.get("language")
    voice = data.get("voice")

    if not isinstance(text, str) or not text.strip():
        return fail("Enter some text.")
    if len(text) > MAX_LENGTH:
        return fail(f"Maximum {MAX_LENGTH} characters.")
    if not isinstance(language, str) or language not in LANGUAGES:
        return fail("Unsupported language.")
    if voice not in [v["id"] for v in voices_for(language)]:
        return fail("Invalid voice.")

    # delete audio files older than 1 hour
    for old in AUDIO.glob("*.mp3"):
        if time.time() - old.stat().st_mtime > 3600:
            old.unlink(missing_ok=True)

    try:
        translated = translate(text.strip(), language)
    except Exception:
        app.logger.exception("Translation failed")
        return fail("Translation failed. Wait a little and try again.", 503)

    name = f"{uuid.uuid4().hex}.mp3"
    try:
        speech = edge_tts.Communicate(translated, voice)
        asyncio.run(asyncio.wait_for(speech.save(str(AUDIO / name)), 30))
    except Exception:
        app.logger.exception("Speech failed")
        (AUDIO / name).unlink(missing_ok=True)
        return fail("Speech service failed. Try again.", 503)

    return jsonify(success=True, audio_url=f"/audio/{name}", translated_text=translated)


@app.get("/audio/<path:name>")
def audio(name):
    return send_from_directory(AUDIO, name)


if __name__ == "__main__":
    app.run(port=5000)