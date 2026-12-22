from flask import Flask, request, jsonify, send_file, send_from_directory
from flask_cors import CORS
from gtts import gTTS, lang
import requests
import os
import time
from io import BytesIO

app = Flask(__name__)
CORS(app)

FRONTEND = os.path.join(app.root_path, "..", "frontend")

@app.route("/")
def home():
    return send_from_directory(FRONTEND, "index.html")


@app.route("/<path:filename>")
def frontend_files(filename):
    return send_from_directory(FRONTEND, filename)


@app.route("/speak", methods=["POST"])
def speak():

    data = request.get_json(silent=True) or {}

    text = data.get("text", "").strip()
    language = data.get("language", "en")

    if not text:
        return jsonify({"error": "Please enter text."}), 400

    if language not in lang.tts_langs():
        return jsonify({"error": "Unsupported language."}), 400

    try:
        translated_text = text

        # Translate English text
        if language != "en":

            url = "https://api.mymemory.translated.net/get"

            params = {
                "q": text,
                "langpair": f"en|{language}"
            }

            result = requests.get(
                url,
                params=params,
                timeout=15
            )

            if result.status_code == 429:
                return jsonify({
                    "error": "Translation service is busy. Please try again later."
                }), 429

            result.raise_for_status()

            translated_text = result.json()["responseData"]["translatedText"]

        # Generate speech
        audio = BytesIO()

        speech = gTTS(
            text=translated_text,
            lang=language
        )

        speech.write_to_fp(audio)
        audio.seek(0)

        return send_file(
            audio,
            mimetype="audio/mpeg",
            download_name="speech.mp3"
        )

    except Exception as e:

        print("ERROR:", e)

        return jsonify({
            "error": "Speech generation failed. Please try again later."
        }), 500


if __name__ == "__main__":
    app.run(debug=True, port=5000)