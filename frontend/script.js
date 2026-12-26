const $ = id => document.getElementById(id);
let languages = [];
const HELLO = { "hi-IN": "नमस्ते", "gu-IN": "નમસ્તે", "mr-IN": "नमस्कार",
                "es-ES": "Hola", "fr-FR": "Bonjour", "de-DE": "Hallo" };

function reset() {
  $("error").textContent = "";
  $("result").hidden = true;
  $("player").pause();
}

function fillVoices() {
  const selected = languages.find(l => l.code === $("language").value);
  $("voice").replaceChildren(...selected.voices.map(v => new Option(v.name, v.id)));
}

function updateCount() {
  const text = $("text").value;
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  $("count").textContent = `${text.length}/500 characters, ${words} words`;
}

async function api(url, options) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error || "Server error.");
  return data;
}

async function translate(text, lang) {
  if (lang === "en-US") return text;
  if (text.toLowerCase().replace(/[.!]/g, "") === "hello") return HELLO[lang];
  const query = new URLSearchParams({ q: text, langpair: `en-GB|${lang}` });
  const res = await fetch(`https://api.mymemory.translated.net/get?${query}`);
  const data = await res.json();
  if (Number(data.responseStatus) !== 200) {
    throw new Error("Translation failed. Try again later.");
  }
  return data.responseData.translatedText;
}

api("/api/voices")
  .then(data => {
    languages = data.languages;
    $("language").replaceChildren(...languages.map(l => new Option(l.name, l.code)));
    fillVoices();
  })
  .catch(e => $("error").textContent = e.message);

$("text").oninput = updateCount;
$("language").onchange = () => { reset(); fillVoices(); };
$("clear").onclick = () => { $("text").value = ""; reset(); updateCount(); };

$("generate").onclick = async () => {
  reset();
  const text = $("text").value.trim();
  if (!text) {
    $("error").textContent = "Enter some text.";
    return;
  }
  $("generate").disabled = true;
  try {
    const language = $("language").value;
    const data = await api("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: await translate(text, language),
        language,
        voice: $("voice").value
      })
    });
    $("translated").textContent = data.translated_text;
    $("player").src = $("download").href = data.audio_url;
    $("result").hidden = false;
  } catch (e) {
    $("error").textContent = e.message;
  }
  $("generate").disabled = false;
};
