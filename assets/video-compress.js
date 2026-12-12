const byId = (id) => document.getElementById(id);
const input = byId("file-input");
const dropZone = byId("drop-zone");
const settings = byId("settings");
const convertSettings = byId("convert-settings");
const modeSwitch = byId("mode-switch");
const convertMethod = byId("convert-method");
const quality = byId("quality");
const resolution = byId("resolution");
const start = byId("start");
const cancel = byId("cancel");
const remove = byId("remove");
const sourceVideo = byId("source-video");
const sourceNote = byId("source-note");
const outputVideo = byId("output-video");
const outputNote = byId("output-note");
const download = byId("download");
const progress = byId("progress");
const percent = byId("percent");
const status = byId("status");
const error = byId("error");

const MAX_BYTES = 500_000_000;
const EXTENSIONS = /\.(mp4|m4v|mov|webm|mkv|avi|mpeg|mpg|wmv|flv|mts|m2ts|3gp|ogv)$/i;
const QUALITY_HINTS = {
  high: "尽可能保留原始画质，适度压缩。",
  standard: "在文件大小和画质之间取得平衡。",
  small: "尽可能减小文件体积，允许一定程度的画质损失。"
};
const STAGES = {
  worker: "正在启动视频处理程序…",
  core: "正在加载压缩引擎脚本…",
  wasm: "正在下载压缩引擎文件…",
  unpack: "正在解包压缩引擎文件…",
  init: "正在初始化压缩引擎…",
  read: "正在读取视频和音轨信息…",
  remux: "正在直接封装原始音视频流…",
  encode: "正在编码视频…",
  finish: "正在生成可下载的视频…"
};
const STARTUP_TIMEOUTS = {
  worker: [15_000, "视频处理程序启动超时。请刷新页面后重试。"],
  core: [25_000, "压缩引擎脚本加载超时。请检查网络连接后重试。"],
  wasm: [60_000, "压缩引擎文件下载超时。请检查网络连接后重试。"],
  unpack: [20_000, "压缩引擎文件解包超时。请关闭其他标签页后重试。"],
  init: [30_000, "压缩引擎初始化超时。请关闭其他标签页，或换用性能更好的设备。"]
};
const WORKER_LOAD_ERROR = "无法加载视频处理程序。请确认正在通过网站地址访问，并刷新后重试。";
const supported = typeof Worker === "function" && typeof WebAssembly === "object"
  && location.protocol !== "file:";

let file = null;
let sourceURL = null;
let outputURL = null;
let metadata = {};
let worker = null;
let loadTimer;
let mode = "compress";

function formatBytes(bytes) {
  if (bytes < 1_000) return bytes + " B";
  if (bytes < 1_000_000) return (bytes / 1_000).toFixed(1) + " KB";
  return (bytes / 1_000_000).toFixed(2) + " MB";
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "时长未知";
  const total = Math.max(1, Math.round(seconds));
  const minutes = Math.floor(total / 60);
  return minutes + ":" + String(total % 60).padStart(2, "0");
}

function showMetadata(next) {
  for (const [key, value] of Object.entries(next)) {
    if (Number.isFinite(value) && value > 0) metadata[key] = value;
  }
  const dimensions = metadata.width && metadata.height
    ? metadata.width + " × " + metadata.height
    : "分辨率未知";
  byId("metadata").textContent = [formatBytes(file.size), dimensions, formatDuration(metadata.duration)].join(" · ");
}

function syncControls() {
  const busy = worker !== null;
  input.disabled = !supported || busy;
  settings.disabled = !supported || !file || busy;
  convertSettings.disabled = settings.disabled;
  modeSwitch.disabled = !supported || busy;
  start.disabled = settings.disabled;
  remove.disabled = busy;
  cancel.hidden = !busy;
}

function syncMode() {
  const converting = mode === "convert";
  settings.hidden = converting;
  convertSettings.hidden = !converting;
  start.textContent = converting ? "开始转换" : "开始压缩";
  const preserve = convertMethod.value === "remux";
  byId("convert-compression").hidden = preserve;
  byId("convert-hint").hidden = !preserve;
}

function unloadVideo(video) {
  video.pause();
  video.removeAttribute("src");
  video.load();
}

function clearResult() {
  byId("result").hidden = true;
  download.removeAttribute("href");
  if (!outputURL) return;
  unloadVideo(outputVideo);
  URL.revokeObjectURL(outputURL);
  outputURL = null;
}

function clearFile() {
  file = null;
  metadata = {};
  input.value = "";
  error.textContent = "";
  status.textContent = "";
  byId("file-details").hidden = true;
  sourceVideo.hidden = true;
  sourceNote.hidden = false;
  sourceNote.textContent = "选择视频后可在这里预览";
  if (sourceURL) {
    unloadVideo(sourceVideo);
    URL.revokeObjectURL(sourceURL);
    sourceURL = null;
  }
  clearResult();
  syncControls();
}

function selectFile(selected) {
  if (!supported || worker || !selected) return;
  input.value = "";
  if (!checkFileSize(selected)) return;
  if (!selected.type.startsWith("video/") && !EXTENSIONS.test(selected.name)) {
    error.textContent = "请选择一个有效的视频文件，例如 MP4、MOV 或 WebM。";
    return;
  }
  clearFile();
  file = selected;
  byId("file-name").textContent = file.name;
  byId("file-details").hidden = false;
  byId("metadata").textContent = formatBytes(file.size) + " · 正在读取视频信息…";
  byId("metadata").title = file.size.toLocaleString("zh-CN") + " 字节";
  sourceNote.textContent = "正在读取视频预览…";
  sourceURL = URL.createObjectURL(file);
  sourceVideo.src = sourceURL;
  syncControls();
}

function checkFileSize(selected) {
  if (!selected.size) {
    error.textContent = "该文件为 0 字节，无法读取视频内容。请选择一个非空视频。";
    return false;
  }
  if (selected.size > MAX_BYTES) {
    error.textContent = "该文件为 " + formatBytes(selected.size) + "（"
      + selected.size.toLocaleString("zh-CN") + " 字节），超过 500 MB 上限。";
    return false;
  }
  return true;
}

function stopWorker() {
  window.clearTimeout(loadTimer);
  worker?.terminate();
  worker = null;
  byId("processing").hidden = true;
  syncControls();
}

function showResult(result, jobSettings) {
  const { blob, sourceFormat, outputFormat, width, height, videoCopied, audioEncoded } = result;
  const converting = jobSettings.mode === "convert";
  const change = file.size - blob.size;
  const ratio = Math.abs(change / file.size * 100);
  const ratioText = ratio < 0.1 && change !== 0 ? "小于 0.1%" : ratio.toFixed(1) + "%";
  const direction = change > 0 ? "减少" : "增加";
  byId("before").textContent = formatBytes(file.size);
  byId("after").textContent = formatBytes(blob.size);
  byId("difference").textContent = change === 0 ? "无变化" : direction + " " + formatBytes(Math.abs(change));
  byId("ratio").textContent = change === 0 ? "0%" : direction + " " + ratioText;
  byId("result-title").textContent = converting ? "转换结果" : "压缩结果";
  byId("source-format").textContent = sourceFormat;
  byId("result-format").textContent = outputFormat;
  byId("result-resolution").textContent = width + " × " + height;
  byId("result-method").textContent = videoCopied
    ? (audioEncoded ? "视频直接封装，音频重新编码" : "直接封装")
    : "视频已重新编码";
  const resultNote = byId("result-note");
  resultNote.hidden = change >= 0;
  resultNote.textContent = change < 0 ? "输出文件比原文件更大。可选择压缩设置或较低的输出分辨率。" : "";

  outputURL = URL.createObjectURL(blob);
  outputVideo.hidden = false;
  outputNote.hidden = true;
  outputVideo.src = outputURL;
  download.href = outputURL;
  const suffix = converting ? "-转换." : "-压缩.";
  download.download = (file.name.replace(/\.[^.]+$/, "") || "视频") + suffix + jobSettings.format;
  download.textContent = "下载 " + outputFormat;
  byId("result").hidden = false;
}

function fail(message) {
  stopWorker();
  status.textContent = "";
  error.textContent = message;
}

function runJob(jobSettings) {
  if (worker || !file || !checkFileSize(file)) return;
  error.textContent = "";
  status.textContent = STAGES.worker;
  progress.removeAttribute("value");
  percent.textContent = "";
  byId("processing").hidden = false;

  try {
    const job = new Worker(new URL("./video-compress-worker.js?v=4", import.meta.url));
    worker = job;
    syncControls();

    let currentStage = "worker";
    function setStage(stage) {
      currentStage = stage;
      status.textContent = STAGES[stage];
      window.clearTimeout(loadTimer);
      const timeout = STARTUP_TIMEOUTS[stage];
      if (timeout) {
        const [duration, message] = timeout;
        loadTimer = window.setTimeout(() => {
          if (worker === job) fail(message);
        }, duration);
      }
    }
    setStage("worker");

    job.onerror = (event) => {
      event.preventDefault();
      if (worker !== job) return;
      if (currentStage === "worker") {
        fail(WORKER_LOAD_ERROR);
      } else if (currentStage === "init") {
        fail("压缩引擎初始化时意外中断。请关闭其他标签页，或换用较新的浏览器。");
      } else {
        fail("视频处理意外中断，可能已达到浏览器内存或设备性能限制。请关闭其他标签页后重试，或选择较小的视频。");
      }
    };
    job.onmessageerror = () => {
      if (worker === job) fail("浏览器无法读取处理结果，请重试或换用较小的视频。");
    };
    job.onmessage = ({ data }) => {
      if (worker !== job) return;
      switch (data.type) {
        case "stage":
          setStage(data.stage);
          if (["remux", "encode", "finish"].includes(data.stage)) {
            progress.removeAttribute("value");
            percent.textContent = "";
          }
          break;
        case "metadata":
          showMetadata(data);
          break;
        case "progress":
          progress.value = data.percent;
          percent.textContent = data.percent + "%";
          break;
        case "inspected":
          stopWorker();
          status.textContent = "视频信息已读取，可以开始处理。";
          break;
        case "result":
          stopWorker();
          try {
            showResult(data, jobSettings);
            status.textContent = "处理完成，可以预览并下载 " + data.outputFormat + "。";
          } catch {
            clearResult();
            fail("浏览器无法生成下载文件，请尝试较小的视频。");
          }
          break;
        case "failure":
          fail(data.message);
          break;
      }
    };
    job.postMessage({ file, settings: jobSettings });
  } catch {
    fail(WORKER_LOAD_ERROR);
  }
}

quality.addEventListener("change", () => {
  byId("quality-hint").textContent = QUALITY_HINTS[quality.value];
});
modeSwitch.addEventListener("change", (event) => {
  mode = event.target.value;
  clearResult();
  status.textContent = "";
  error.textContent = "";
  syncMode();
});
convertMethod.addEventListener("change", syncMode);
input.addEventListener("change", () => selectFile(input.files[0]));
remove.addEventListener("click", () => {
  clearFile();
  input.focus();
});
sourceVideo.addEventListener("loadedmetadata", () => {
  if (!file) return;
  showMetadata({
    width: sourceVideo.videoWidth,
    height: sourceVideo.videoHeight,
    duration: sourceVideo.duration
  });
  sourceVideo.hidden = false;
  sourceNote.hidden = true;
});
sourceVideo.addEventListener("error", () => {
  if (!file) return;
  sourceVideo.hidden = true;
  sourceNote.hidden = false;
  sourceNote.textContent = "当前浏览器无法预览原视频。处理完成后可尝试预览输出文件。";
  showMetadata({});
  if (!metadata.width) runJob(null);
});
outputVideo.addEventListener("error", () => {
  if (!outputURL) return;
  outputVideo.hidden = true;
  outputNote.hidden = false;
});

dropZone.addEventListener("dragover", (event) => {
  if (!event.dataTransfer.types.includes("Files")) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = input.disabled ? "none" : "copy";
  dropZone.classList.toggle("is-dragover", !input.disabled);
});
dropZone.addEventListener("dragleave", (event) => {
  if (!dropZone.contains(event.relatedTarget)) dropZone.classList.remove("is-dragover");
});
dropZone.addEventListener("drop", (event) => {
  event.preventDefault();
  dropZone.classList.remove("is-dragover");
  if (input.disabled) return;
  if (event.dataTransfer.files.length > 1) {
    error.textContent = "请一次拖入一个视频文件。";
    return;
  }
  selectFile(event.dataTransfer.files[0]);
});

start.addEventListener("click", () => {
  if (start.disabled) return;
  sourceVideo.pause();
  clearResult();
  if (mode === "compress") {
    runJob({ mode, format: "mp4", quality: quality.value, resolution: Number(resolution.value) });
  } else {
    const preserve = convertMethod.value === "remux";
    runJob({
      mode, format: byId("output-format").value,
      quality: preserve ? "preserve" : byId("convert-quality").value,
      resolution: preserve ? 0 : Number(byId("convert-resolution").value)
    });
  }
});
cancel.addEventListener("click", () => {
  stopWorker();
  status.textContent = "已取消处理。";
  start.focus();
});
window.addEventListener("pagehide", (event) => {
  if (worker) {
    stopWorker();
    status.textContent = "已取消处理。";
  }
  if (!event.persisted) clearFile();
});

syncControls();
syncMode();
if (!supported) {
  error.textContent = location.protocol === "file:"
    ? "请通过网站地址打开此页面，以加载本地压缩引擎。"
    : "此浏览器不支持本地视频处理，请换用较新的浏览器。";
}
