import { installVideoViewport } from "./video-viewport.js?v=8";

const get = (id) => document.getElementById(id);
const frame = get("comparison");
const original = get("source-video");
const output = get("output-video");
const note = get("source-note");
const controls = get("comparison-controls");
const split = get("comparison-split");
const play = get("comparison-play");
const time = get("comparison-time");
const clock = get("comparison-clock");

let active = false;
let sourceMuted;
let startTime = 0;
const viewport = installVideoViewport(frame, [original, output], get("preview-reset"), updateAvailability);

function timestamp(value) {
  const seconds = Math.max(0, Math.floor(value || 0));
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

function updateSplit() {
  frame.style.setProperty("--split", split.value + "%");
}

function updateAvailability() {
  const hasSource = original.readyState >= 1 && !original.error;
  const hasOutput = active && output.readyState >= 1 && !output.error;
  const comparable = hasSource && hasOutput;
  const showControls = hasOutput || (hasSource && viewport.isZoomed());
  frame.classList.toggle("is-comparing", comparable);
  original.controls = !showControls;
  original.hidden = !hasSource;
  output.hidden = !hasOutput;
  note.hidden = hasSource || hasOutput;
  note.textContent = original.error
    ? (output.error ? "当前浏览器无法预览这些视频，可以下载输出文件查看。" : "当前浏览器无法预览原视频，处理后可以尝试预览输出。")
    : original.hasAttribute("src") ? "正在读取视频预览…" : "选择视频后可在这里预览";
  get("source-title").textContent = comparable ? "原视频与输出对比" : hasOutput ? "输出视频" : "原始视频";
  for (const id of ["comparison-labels", "comparison-divider", "comparison-split"]) get(id).hidden = !comparable;
  controls.setAttribute("aria-hidden", String(!showControls));
  split.disabled = !comparable;
  play.disabled = !showControls;
  time.disabled = !showControls || !Number.isFinite(playbackVideo().duration);
  if (comparable && sourceMuted === undefined) {
    sourceMuted = original.muted;
    original.muted = true;
  } else if (!comparable && sourceMuted !== undefined) {
    original.muted = sourceMuted;
    sourceMuted = undefined;
  }
  viewport.refresh();
  updatePlay();
  refreshTime();
}

function alignOriginal(force = false) {
  if (split.disabled) return;
  const target = Math.min(output.currentTime, original.duration || output.currentTime);
  if (force || Math.abs(original.currentTime - target) > 0.12) original.currentTime = target;
}

function playbackVideo() {
  return output.hidden ? original : output;
}

function refreshTime() {
  const video = playbackVideo();
  const duration = Number.isFinite(video.duration) ? video.duration : 0;
  time.max = duration || 1;
  time.value = video.currentTime;
  const percentage = duration ? Math.min(100, video.currentTime / duration * 100) : 0;
  time.style.setProperty("--range-pct", percentage + "%");
  clock.textContent = timestamp(video.currentTime) + " / " + timestamp(duration);
}

function playOriginal() {
  if (split.disabled || output.paused || output.ended) return;
  alignOriginal();
  if (original.paused && !original.ended) original.play().catch(() => {});
}

function updatePlay() {
  const video = playbackVideo();
  play.textContent = video.paused || video.ended ? "播放" : "暂停";
}

export function setSourcePreview(url) {
  original.pause();
  if (url) {
    original.src = url;
  } else if (original.hasAttribute("src")) {
    original.removeAttribute("src");
    original.load();
  }
  viewport.reset();
}

export function resetComparison() {
  active = false;
  if (output.hasAttribute("src")) {
    original.pause();
    output.pause();
    output.removeAttribute("src");
    output.load();
  }
  split.value = 50;
  updateSplit();
  updateAvailability();
}

export function showComparison(outputURL) {
  original.pause();
  startTime = original.currentTime;
  active = true;
  output.src = outputURL;
}

split.addEventListener("input", updateSplit);
play.addEventListener("click", () => {
  const video = playbackVideo();
  if (video.paused || video.ended) {
    video.play().catch(updatePlay);
  } else {
    video.pause();
  }
});
time.addEventListener("input", () => {
  playbackVideo().currentTime = Number(time.value);
  alignOriginal(true);
  refreshTime();
});
original.addEventListener("loadedmetadata", () => {
  updateAvailability();
  alignOriginal(true);
  playOriginal();
});
original.addEventListener("error", updateAvailability);
for (const event of ["playing", "pause", "ended", "timeupdate"]) {
  original.addEventListener(event, () => {
    if (!output.hidden) return;
    updatePlay();
    refreshTime();
  });
}
output.addEventListener("loadedmetadata", () => {
  if (!active) return;
  original.pause();
  if (Number.isFinite(output.duration) && startTime > 0) output.currentTime = Math.min(startTime, output.duration);
  updateAvailability();
  alignOriginal(true);
  refreshTime();
});
output.addEventListener("playing", () => {
  playOriginal();
  updatePlay();
});
for (const event of ["pause", "waiting", "seeking", "ended"]) {
  output.addEventListener(event, () => {
    if (!split.disabled) original.pause();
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
  if (!original.hidden) {
    get("result-note").textContent += " 当前浏览器无法预览输出视频，可以下载后查看。";
  }
});
