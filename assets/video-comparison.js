const get = (id) => document.getElementById(id);
const frame = get("comparison");
const original = get("compare-source");
const output = get("output-video");
const note = get("output-note");
const split = get("comparison-split");
const play = get("comparison-play");
const time = get("comparison-time");
const clock = get("comparison-clock");
let active = false;
let originalFailed = false;

function timestamp(value) {
  const seconds = Math.max(0, Math.floor(value || 0));
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

function updateSplit() {
  frame.style.setProperty("--split", split.value + "%");
}

function updateAvailability() {
  const hasOutput = active && output.readyState >= 1 && !output.error;
  const comparable = hasOutput && original.readyState >= 1 && !originalFailed;
  output.hidden = !hasOutput;
  original.hidden = !comparable;
  for (const id of ["comparison-labels", "comparison-divider", "comparison-split"]) get(id).hidden = !comparable;
  split.disabled = !comparable;
  play.disabled = !hasOutput;
  time.disabled = !hasOutput || !Number.isFinite(output.duration);
  note.hidden = hasOutput;
}

function alignOriginal(force = false) {
  if (original.hidden) return;
  const target = Math.min(output.currentTime, original.duration || output.currentTime);
  if (force || Math.abs(original.currentTime - target) > 0.12) original.currentTime = target;
}

function refreshTime() {
  const duration = Number.isFinite(output.duration) ? output.duration : 0;
  time.max = duration || 1;
  time.value = output.currentTime;
  const percentage = duration ? Math.min(100, output.currentTime / duration * 100) : 0;
  time.style.setProperty("--range-pct", percentage + "%");
  clock.textContent = timestamp(output.currentTime) + " / " + timestamp(duration);
}

function playOriginal() {
  if (original.hidden || output.paused || output.ended) return;
  alignOriginal();
  if (original.paused && !original.ended) original.play().catch(() => {});
}

function updatePlay() {
  play.textContent = output.paused || output.ended ? "播放" : "暂停";
}

export function resetComparison() {
  active = false;
  originalFailed = false;
  for (const video of [original, output]) {
    video.pause();
    if (!video.hasAttribute("src")) continue;
    video.removeAttribute("src");
    video.load();
  }
  split.value = 50;
  updateSplit();
  updateAvailability();
  updatePlay();
  refreshTime();
  note.textContent = "处理完成后可拖动竖线对比画面";
}

export function showComparison(sourceURL, outputURL) {
  active = true;
  note.textContent = "正在加载视频预览…";
  original.src = sourceURL;
  output.src = outputURL;
}

split.addEventListener("input", updateSplit);
play.addEventListener("click", () => {
  if (output.paused || output.ended) {
    get("source-video").pause();
    output.play().catch(() => updatePlay());
  } else {
    output.pause();
  }
});
get("source-video").addEventListener("play", () => output.pause());
time.addEventListener("input", () => {
  output.currentTime = Number(time.value);
  alignOriginal(true);
  refreshTime();
});
original.addEventListener("loadedmetadata", () => {
  updateAvailability();
  if (active) alignOriginal(true);
  playOriginal();
});
original.addEventListener("error", () => {
  if (!active) return;
  originalFailed = true;
  updateAvailability();
});
output.addEventListener("loadedmetadata", () => {
  updateAvailability();
  refreshTime();
});
output.addEventListener("playing", () => {
  playOriginal();
  updatePlay();
});
for (const event of ["pause", "waiting", "seeking", "ended"]) {
  output.addEventListener(event, () => {
    original.pause();
    if (event === "pause" || event === "ended") alignOriginal();
    updatePlay();
  });
}
output.addEventListener("seeked", () => {
  alignOriginal(true);
  playOriginal();
});
output.addEventListener("timeupdate", () => {
  alignOriginal();
  refreshTime();
});
output.addEventListener("error", () => {
  if (!active) return;
  original.pause();
  updateAvailability();
  note.textContent = "当前浏览器无法预览输出视频，可以下载后查看。";
});
