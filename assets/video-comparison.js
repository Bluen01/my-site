import { installVideoViewport } from "./video-viewport.js?v=9";

const get = (id) => document.getElementById(id);
const frame = get("comparison");
const original = get("source-video");
const output = get("output-video");
const note = get("source-note");
const split = get("comparison-split");
const play = get("comparison-play");
const time = get("comparison-time");
const clock = get("comparison-clock");
const playIcon = get("play-icon");
const pauseIcon = get("pause-icon");

let active = false;
let sourceMuted;
let startTime = 0;
let outputSpeed = 1;
let processing = false;
const viewport = installVideoViewport(frame, [original, output], get("preview-reset"));

function updateSplit() {
  frame.style.setProperty("--split", split.value + "%");
}

function updateAvailability() {
  const hasSource = original.readyState >= 1 && !original.error;
  const hasOutput = active && output.readyState >= 1 && !output.error;
  const comparable = hasSource && hasOutput;
  frame.classList.toggle("is-comparing", comparable);
  original.hidden = !hasSource;
  output.hidden = !hasOutput;
  note.hidden = hasSource || hasOutput;
  note.textContent = original.error
    ? (output.error ? "当前浏览器无法预览这些视频，可以下载输出文件查看。" : "当前浏览器无法预览原视频，处理后可以尝试预览输出。")
    : original.hasAttribute("src") ? "正在读取视频预览…" : "选择视频后可在这里预览";
  get("source-title").textContent = comparable ? "原视频与输出对比" : hasOutput ? "输出视频" : "原始视频";
  for (const id of ["comparison-labels", "comparison-divider", "comparison-split"]) get(id).hidden = !comparable;
  split.disabled = processing || !comparable;
  play.disabled = processing || (!hasSource && !hasOutput);
  if (comparable && sourceMuted === undefined) {
    sourceMuted = original.muted;
    original.muted = true;
    original.playbackRate = outputSpeed;
  } else if (!comparable && sourceMuted !== undefined) {
    original.muted = sourceMuted;
    original.playbackRate = 1;
    sourceMuted = undefined;
  }
  viewport.refresh();
  updatePlay();
  updateTimeline();
}

function alignOriginal(force = false) {
  if (split.disabled) return;
  const target = Math.min(output.currentTime * outputSpeed, original.duration || Infinity);
  if (force || Math.abs(original.currentTime - target) > 0.12) original.currentTime = target;
}

function playbackVideo() {
  return output.hidden ? original : output;
}

function playOriginal() {
  if (split.disabled || output.paused || output.ended) return;
  alignOriginal();
  if (original.paused && !original.ended) original.play().catch(() => {});
}

function updatePlay() {
  const video = playbackVideo();
  const paused = video.paused || video.ended;
  playIcon.hidden = !paused;
  pauseIcon.hidden = paused;
  const label = paused ? "播放" : "暂停";
  play.setAttribute("aria-label", label);
  play.title = label;
}

function timestamp(value) {
  const seconds = Math.floor(Math.max(value, 0));
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

function updateTimeline() {
  const video = playbackVideo();
  const duration = Number.isFinite(video.duration) ? video.duration : 0;
  const elapsed = duration > 0 ? Math.min(video.currentTime, duration) : 0;
  time.disabled = play.disabled || duration <= 0;
  time.max = duration || 1;
  time.value = elapsed;
  time.style.setProperty("--range-pct", (duration ? elapsed / duration * 100 : 0) + "%");
  const label = timestamp(elapsed) + " / " + timestamp(duration);
  time.setAttribute("aria-valuetext", label);
  clock.textContent = label;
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
  updateAvailability();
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

export function setComparisonProcessing(busy) {
  processing = busy;
  frame.classList.toggle("is-processing", busy);
  if (busy) {
    original.pause();
    output.pause();
  }
  updateAvailability();
}

export function showComparison(outputURL, speed) {
  original.pause();
  outputSpeed = speed;
  startTime = original.currentTime / speed;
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
  if (time.disabled) return;
  playbackVideo().currentTime = Number(time.value);
  alignOriginal(true);
  updateTimeline();
});
original.addEventListener("loadedmetadata", () => {
  updateAvailability();
  alignOriginal(true);
  playOriginal();
});
original.addEventListener("error", updateAvailability);
for (const event of ["play", "pause", "ended"]) {
  original.addEventListener(event, () => {
    if (output.hidden) updatePlay();
  });
}
for (const event of ["timeupdate", "durationchange", "seeked"]) {
  original.addEventListener(event, () => {
    if (output.hidden) updateTimeline();
  });
}
output.addEventListener("loadedmetadata", () => {
  if (!active) return;
  original.pause();
  if (Number.isFinite(output.duration) && startTime > 0) output.currentTime = Math.min(startTime, output.duration);
  updateAvailability();
  alignOriginal(true);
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
  updateTimeline();
});
output.addEventListener("timeupdate", () => {
  alignOriginal();
  updateTimeline();
});
output.addEventListener("durationchange", updateTimeline);
output.addEventListener("error", () => {
  if (!active) return;
  original.pause();
  updateAvailability();
  if (!original.hidden) {
    const alert = get("preview-alert");
    alert.textContent = "当前浏览器无法预览输出视频，可以下载后查看。";
    alert.hidden = false;
  }
});
