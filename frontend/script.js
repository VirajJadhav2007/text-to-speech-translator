
const speakBtn = document.getElementById("speakBtn");
const textInput = document.getElementById("textInput");
const audioPlayer = document.getElementById("audioPlayer");
const message = document.getElementById("message");
const languageSelect = document.getElementById("languageSelect");

speakBtn.addEventListener("click", async function () {
    const text = textInput.value.trim();

    if (text === "") {
        message.textContent = "Please enter some text!";
        return;
    }

    speakBtn.disabled = true;
    message.textContent = "Converting text to speech...";

    try {
        const response = await fetch("/speak", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                text: text,
                language: languageSelect.value
            })
        });

        if (!response.ok) {
            const errorData = await response.json();
            throw new Error(errorData.error || "Speech conversion failed");
        }

        const audioBlob = await response.blob();
        const audioURL = URL.createObjectURL(audioBlob);

        audioPlayer.src = audioURL;
        audioPlayer.play();

        message.textContent = "Speech created successfully!";

    } catch (error) {
        message.textContent = "Error: " + error.message;
    } finally {
        speakBtn.disabled = false;
    }
});
