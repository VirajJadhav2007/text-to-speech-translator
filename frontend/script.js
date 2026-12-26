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
  let res;
  try {
    res = await fetch(url, options);
  } catch {
    throw new Error("Network error. Is the backend running?");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error || "Server error.");
  return data;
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

$("clear").onclick = () => {
  $("text").value = "";
  reset();
  updateCount();
};

$("generate").onclick = async () => {
  reset();
  if (!$("text").value.trim()) {
    $("error").textContent = "Enter some text.";
    return;
  }
  $("generate").disabled = true;
  $("generate").textContent = "Working…";
  try {
    const data = await api("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: $("text").value,
        language: $("language").value,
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
  $("generate").textContent = "Translate and speak";
};