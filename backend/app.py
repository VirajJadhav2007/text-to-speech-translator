from flask import Flask, request, jsonify, send_file, send_from_directory
from flask_cors import CORS
from gtts import gTTS
import requests
import os
from io import BytesIO

app = Flask(__name__)
CORS(app)

# Show the website homepage
@app.route("/")
def home():
    return send_from_directory(
        os.path.join(app.root_path, "..", "frontend"),
        "index.html"
    )

# Load CSS and JavaScript files
@app.route("/<path:filename>")
def frontend_files(filename):
    return send_from_directory(
        os.path.join(app.root_path, "..", "frontend"),
        filename
    )

# Translate text and convert it into speech
@app.route("/speak", methods=["POST"])
def speak():
    data = request.get_json()

    text = data.get("text", "").strip()
    language = data.get("language", "en")

    if not text:
        return jsonify({"error": "Please enter text"}), 400

    try:
        if language == "en":
            translated_text = text
        else:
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

            result.raise_for_status()
            translated_text = result.json()["responseData"]["translatedText"]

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
            as_attachment=False,
            download_name="speech.mp3"
        )

    except Exception as e:
        print("ERROR:", e)
        return jsonify({"error": str(e)}), 500

if __name__ == "__main__":
    app.run(debug=True, port=5000)
