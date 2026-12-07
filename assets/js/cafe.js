"use strict";

const defaultCafeTitle = "喫茶店";
const defaultCafeTitleChance = 0.5;
const cafeVisitKey = "cafe.hasVisited";
const cafeTitles = [
  "喫茶店です。",
  "喫茶店？",
  "喫茶店です、ここは。",
  "喫茶店ですね。",
  "喫茶店ですが。",
  "喫茶店でしょうか。",
  "喫茶店ということで。",
  "喫茶店でした。",
  "喫茶店ですか？",
  "喫茶店でございます。",
  "喫茶店かと。",
  "喫茶店ではあります。",
  "喫茶店でございますか？",
  "喫茶店、でしょうか。",
  "喫茶店かもしれません。",
  "喫茶店といいますか。",
  "喫茶店では？",
  "もしかして：喫茶店",
  "喫茶店（仮）",
  "喫茶店とみられます。",
  "喫茶店である可能性",
  "喫茶店と考えられる。",
  "喫茶店と推定される。",
  "喫茶店と仮定する。",
  "喫茶店の可能性があります。",
  "判決：被告人を喫茶店に処す",
  "喫茶店[要出典]",
  "喫茶店[出典不明]",
  "喫茶店でないとは言えない",
  "喫茶店であることの証明は省略する。",
  "しかし警部、ここが喫茶店でしょうか？",
  "今ここに、喫茶店が来なかったか！？",
  "バカモン！そいつが喫茶店だ！"
];
function chooseCafeTitle() {
  try {
    if (localStorage.getItem(cafeVisitKey) === null) {
      localStorage.setItem(cafeVisitKey, "1");
      return defaultCafeTitle;
    }
  } catch {
    return defaultCafeTitle;
  }

  if (!cafeTitles.length || Math.random() < defaultCafeTitleChance) {
    return defaultCafeTitle;
  }

  return cafeTitles[Math.floor(Math.random() * cafeTitles.length)];
}

const cafeTitle = chooseCafeTitle();
document.title = cafeTitle;
document.querySelector(".cafe-header h1").textContent = cafeTitle;

const workVideo = "2YCfFgpx43U";
// The supplied "24-hour BGM" playlist, indexed by local hour (00:00 to 23:00).
const breakVideos = [
  "iwEPMsqEnJw", "7RieCeQiB3o", "wdHX42vZDS0", "rcgBIG_tVkU",
  "hBlVSNs2Cn0", "PWCMGNyffy8", "WVEAjhuypMo", "pr1Gd1Ch5tk",
  "F7z23HSRtoc", "uEVhGWYZkfw", "OZOGd7rwUPQ", "DU530lz8po4",
  "epA7aCljMKo", "Z74lb2DHpi8", "CHB_JqJV-cA", "vGdrvgS6FQE",
  "vQ2IdMd6tHc", "K2w9qvj5IJM", "GuthElLoyd0", "5fTHsFvMHpc",
  "EdmNMbOKG7U", "Eg1HiljZtLM", "hVxheu2sZbo", "72rL7zn7TMQ",
];
const volumeKey = "cafe.youtube.volume";
const defaultVolume = 10;
const minute = 60_000;
const byId = (id) => document.getElementById(id);
const form = byId("timer");
const durationFields = byId("durations");
const workInput = byId("work-minutes");
const breakInput = byId("break-minutes");
const toggle = byId("toggle");
const phaseLabel = byId("phase");
const remaining = byId("remaining");
const volumeInput = byId("volume");
const volumeValue = byId("volume-value");
const trackLink = byId("youtube-link");
const playerStatus = byId("player-status");

let session = null;
let timerId = null;
let player = null;
let ready = false;
let activeVideo = workVideo;
let volume = defaultVolume;
let muted = false;
let volumeReadAfter = 0;

try {
  const saved = localStorage.getItem(volumeKey);
  if (saved !== null) {
    const preference = JSON.parse(saved);
    if (Number.isInteger(preference?.volume) && preference.volume >= 0 && preference.volume <= 100) {
      volume = normalizeWorkVolume(preference.volume);
      muted = preference.muted === true;
    }
  }
} catch {
  // Storage may be unavailable; retain the setting for this page visit.
}

function displayVolume() {
  volumeInput.value = muted ? 0 : volume;
  volumeValue.value = `${volumeInput.value}%`;
}

function saveVolume() {
  displayVolume();
  try {
    localStorage.setItem(volumeKey, JSON.stringify({ volume, muted }));
  } catch {
    // Playback does not require persistent storage.
  }
}

// YouTube uses integer percentages, so the work volume must be even.
function normalizeWorkVolume(value) {
  return Math.min(100, Math.round(value / 2) * 2);
}

function volumeScale() {
  return session?.phase === "break" ? 0.5 : 1;
}

function applyVolume() {
  if (!ready) return;
  volumeReadAfter = Date.now() + 1000;
  player.setVolume(volume * volumeScale());
  if (muted) player.mute();
  else player.unMute();
}

function capturePlayerVolume() {
  if (!ready || Date.now() < volumeReadAfter) return;
  const current = player.getVolume();
  if (!Number.isFinite(current) || current < 0 || current > 100) return;
  const nextMuted = player.isMuted();
  const scale = volumeScale();
  const changed = current !== volume * scale;
  if (changed || nextMuted !== muted) {
    if (changed) volume = normalizeWorkVolume(current / scale);
    muted = nextMuted;
    saveVolume();
    if (current !== volume * scale) applyVolume();
  }
}

function selectTrack(video) {
  activeVideo = video;
  trackLink.href = `https://www.youtube.com/watch?v=${video}`;
  if (ready) {
    playerStatus.textContent = "";
    applyVolume();
    player.loadVideoById(video);
  }
}

function renderPhase(phase) {
  phaseLabel.textContent = phase === "work" ? "作業" : "休憩";
  form.closest(".session").dataset.phase = phase;
}

function renderTime(milliseconds) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
  const rest = String(seconds % 60).padStart(2, "0");
  const time = `${minutes}:${rest}`;
  if (remaining.textContent !== time) remaining.textContent = time;
}

function tick() {
  if (!session) return false;
  const now = Date.now();
  const changedPhase = now >= session.deadline;
  if (changedPhase) {
    capturePlayerVolume();
    // Keep the timer on schedule even after the tab or device was suspended.
    const cycle = session.work + session.break;
    session.deadline += Math.floor((now - session.deadline) / cycle) * cycle;
    while (now >= session.deadline) {
      session.phase = session.phase === "work" ? "break" : "work";
      session.deadline += session[session.phase];
    }
    renderPhase(session.phase);
    selectTrack(session.phase === "break" ? breakVideos[new Date(now).getHours()] : workVideo);
  }
  renderTime(session.deadline - now);
  return changedPhase;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (session) {
    clearInterval(timerId);
    capturePlayerVolume();
    session = null;
    if (ready) {
      player.pauseVideo();
      applyVolume();
    }
    playerStatus.textContent = "";
    durationFields.disabled = false;
    toggle.textContent = "開始";
    renderPhase("work");
    renderTime(workInput.valueAsNumber * minute);
    return;
  }

  capturePlayerVolume();
  const work = workInput.valueAsNumber * minute;
  session = { phase: "work", work, break: breakInput.valueAsNumber * minute, deadline: Date.now() + work };
  durationFields.disabled = true;
  toggle.textContent = "停止";
  renderPhase("work");
  tick();
  selectTrack(workVideo);
  timerId = setInterval(tick, 250);
});

workInput.addEventListener("input", () => {
  if (workInput.validity.valid) renderTime(workInput.valueAsNumber * minute);
});

volumeInput.addEventListener("input", () => {
  volume = normalizeWorkVolume(volumeInput.valueAsNumber);
  muted = false;
  saveVolume();
  applyVolume();
});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) tick();
});
window.addEventListener("pagehide", capturePlayerVolume);
setInterval(capturePlayerVolume, 500);
displayVolume();

window.onYouTubeIframeAPIReady = () => {
  const mount = byId("youtube");
  if (!mount) return;
  const params = new URLSearchParams({ enablejsapi: "1", playsinline: "1", rel: "0" });
  if (location.origin !== "null") params.set("origin", location.origin);
  const iframe = document.createElement("iframe");
  iframe.src = `https://www.youtube.com/embed/${workVideo}?${params}`;
  iframe.title = "YouTube BGM";
  iframe.allow = "autoplay; encrypted-media; picture-in-picture";
  iframe.allowFullscreen = true;
  mount.replaceWith(iframe);

  player = new YT.Player(iframe, {
    events: {
      onReady(event) {
        player = event.target;
        ready = true;
        applyVolume();
        if (session) player.loadVideoById(activeVideo);
      },
      onStateChange(event) {
        if (event.data === YT.PlayerState.PLAYING) {
          playerStatus.textContent = "";
        } else if (event.data === YT.PlayerState.ENDED && session) {
          if (!tick()) player.loadVideoById(activeVideo);
        }
      },
      onAutoplayBlocked() {
        if (session) playerStatus.textContent = "自動再生が止められました。動画の再生ボタンを押してください。";
      },
      onError() {
        playerStatus.textContent = "動画を再生できません。「YouTubeで開く」から確認できます。";
      },
    },
  });
};

const api = document.createElement("script");
api.src = "https://www.youtube.com/iframe_api";
api.addEventListener("error", () => {
  playerStatus.textContent = "YouTubeを読み込めませんでした。タイマーは利用できます。";
});
document.head.append(api);
