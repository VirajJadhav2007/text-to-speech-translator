const $ = id => document.getElementById(id);
let languages = [];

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
  const q = new URLSearchParams({
    client: "gtx", sl: "en", tl: lang.split("-")[0], dt: "t", q: text
  });
  try {
    const res = await fetch(`https://translate.googleapis.com/translate_a/single?${q}`);
    const data = await res.json();
    return data[0].map(part => part[0]).join("");
  } catch {
    throw new Error("Translation failed. Wait a little and try again.");
  }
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
