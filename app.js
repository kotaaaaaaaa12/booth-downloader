const translations = {
  en: {
    pageTitle: "BOOTH Downloader",
    title: "Download links, without the clutter.",
    description: "Paste your BOOTH purchase history HTML and extract every available download link.",
    inputTitle: "Source HTML",
    inputPlaceholder: "Paste BOOTH purchase history HTML here...",
    hint: "Only links containing “download” are extracted.",
    extract: "Extract links",
    resultsTitle: "Download queue",
    downloadAll: "Download all",
    emptyTitle: "Nothing here yet",
    emptyText: "Extract links to build the download queue.",
    ready: "{count} download link{suffix} ready.",
    noLinks: "No download links were found in the pasted HTML.",
    batchRunning: "Batch download is running. Downloads start every 3 seconds.",
    batchComplete: "All download attempts have completed.",
    preparing: "Preparing downloads",
    processed: "{current} of {total} processed",
    download: "Download",
    downloaded: "Downloaded",
    fallbackName: "Download {index}"
  },
  ja: {
    pageTitle: "BOOTH Downloader",
    title: "BOOTHのダウンロードリンクを、すっきり抽出。",
    description: "BOOTHの購入履歴HTMLを貼り付けるだけで、利用可能なダウンロードリンクをまとめて抽出できます。",
    inputTitle: "購入履歴HTML",
    inputPlaceholder: "BOOTHの購入履歴HTMLをここに貼り付け...",
    hint: "URLに「download」を含むリンクだけを抽出します。",
    extract: "リンクを抽出",
    resultsTitle: "ダウンロード一覧",
    downloadAll: "すべてダウンロード",
    emptyTitle: "まだ何もありません",
    emptyText: "HTMLを貼り付けてリンクを抽出してください。",
    ready: "{count}件のダウンロードリンクが見つかりました。",
    noLinks: "ダウンロードリンクが見つかりませんでした。",
    batchRunning: "一括ダウンロード中です。3秒間隔で開始します。",
    batchComplete: "すべてのダウンロード処理が完了しました。",
    preparing: "ダウンロードを準備中",
    processed: "{total}件中 {current}件を処理",
    download: "ダウンロード",
    downloaded: "完了",
    fallbackName: "ダウンロード {index}"
  }
};

const languageStorageKey = "booth-downloader-language";
const themeStorageKey = "booth-downloader-theme";
const darkModeMedia = window.matchMedia("(prefers-color-scheme: dark)");

let links = [];
let downloadedIndexes = new Set();
let batchRunning = false;

let selectedLanguage = readSetting(languageStorageKey, "auto");
let activeLanguage = resolveLanguage(selectedLanguage);

let selectedTheme = readSetting(themeStorageKey, "auto");
let activeTheme = resolveTheme(selectedTheme);

const elements = {
  htmlInput: document.getElementById("htmlInput"),
  extractButton: document.getElementById("extractButton"),
  downloadAllButton: document.getElementById("downloadAllButton"),
  resultCount: document.getElementById("resultCount"),
  emptyState: document.getElementById("emptyState"),
  linkList: document.getElementById("linkList"),
  status: document.getElementById("status"),
  statusText: document.getElementById("statusText"),
  progress: document.getElementById("progress"),
  progressBar: document.getElementById("progressBar"),
  progressText: document.getElementById("progressText"),
  progressPercent: document.getElementById("progressPercent")
};

function readSetting(key, fallback) {
  try {
    return localStorage.getItem(key) || fallback;
  } catch {
    return fallback;
  }
}

function writeSetting(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The setting still applies for the current page even if storage is unavailable.
  }
}

function resolveLanguage(value) {
  if (value === "ja" || value === "en") {
    return value;
  }

  const browserLanguage = (navigator.language || "").toLowerCase();
  return browserLanguage.startsWith("ja") ? "ja" : "en";
}

function resolveTheme(value) {
  if (value === "dark" || value === "light") {
    return value;
  }

  return darkModeMedia.matches ? "dark" : "light";
}

function translate(key, replacements = {}) {
  const value = translations[activeLanguage][key] || translations.en[key] || key;

  return Object.entries(replacements).reduce(
    (text, [name, replacement]) => text.replaceAll(`{${name}}`, replacement),
    value
  );
}

function applyLanguage() {
  activeLanguage = selectedLanguage === "auto"
    ? resolveLanguage("auto")
    : selectedLanguage;

  document.documentElement.lang = activeLanguage;
  document.title = translate("pageTitle");

  document.querySelectorAll("[data-i18n]").forEach((element) => {
    const key = element.getAttribute("data-i18n");
    element.textContent = translate(key);
  });

  document.querySelectorAll("[data-i18n-placeholder]").forEach((element) => {
    const key = element.getAttribute("data-i18n-placeholder");
    element.setAttribute("placeholder", translate(key));
  });

  document.querySelectorAll(".lang-button").forEach((button) => {
    const isActive = button.getAttribute("data-lang") === selectedLanguage;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });

  renderLinks({ preserveStatus: true });
}

function setLanguage(language) {
  if (!["auto", "en", "ja"].includes(language)) {
    return;
  }

  selectedLanguage = language;
  writeSetting(languageStorageKey, selectedLanguage);
  applyLanguage();
}

function applyTheme() {
  activeTheme = resolveTheme(selectedTheme);
  document.documentElement.dataset.theme = activeTheme;

  const themeColor = activeTheme === "dark" ? "#0d0d10" : "#f7f7f8";
  document.querySelector('meta[name="theme-color"]').setAttribute("content", themeColor);

  document.querySelectorAll(".theme-button").forEach((button) => {
    const isActive = button.dataset.themeValue === selectedTheme;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
}

function setTheme(theme) {
  selectedTheme = theme;
  writeSetting(themeStorageKey, theme);
  applyTheme();
}

function extractLinks() {
  const html = elements.htmlInput.value;
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");

  links = [];
  downloadedIndexes = new Set();

  doc.querySelectorAll("a").forEach((anchor) => {
    if (anchor.href.includes("download")) {
      links.push(anchor.href);
    }
  });

  renderLinks();
}

function renderLinks({ preserveStatus = false } = {}) {
  elements.linkList.innerHTML = "";
  elements.resultCount.textContent = String(links.length);
  elements.emptyState.hidden = links.length > 0;
  elements.downloadAllButton.disabled = links.length === 0 || batchRunning;

  links.forEach((link, index) => {
    const item = document.createElement("li");
    item.className = "link-row";
    item.dataset.index = String(index);

    if (downloadedIndexes.has(index)) {
      item.classList.add("is-downloaded");
    }

    const indexElement = document.createElement("span");
    indexElement.className = "link-index";
    indexElement.textContent = String(index + 1).padStart(2, "0");

    const info = document.createElement("div");
    info.className = "link-info";

    const name = document.createElement("span");
    name.className = "link-name";
    name.textContent = getLinkName(link, index);

    const url = document.createElement("span");
    url.className = "link-url";
    url.textContent = link;
    url.title = link;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "download-button";
    button.disabled = downloadedIndexes.has(index);
    button.textContent = downloadedIndexes.has(index)
      ? translate("downloaded")
      : translate("download");

    button.addEventListener("click", () => downloadSingle(index));

    info.appendChild(name);
    info.appendChild(url);
    item.appendChild(indexElement);
    item.appendChild(info);
    item.appendChild(button);
    elements.linkList.appendChild(item);
  });

  if (preserveStatus) {
    return;
  }

  resetProgress();

  if (links.length > 0) {
    const suffix = links.length === 1 ? "" : "s";
    setStatus(
      translate("ready", { count: links.length, suffix }),
      "success"
    );
  } else if (elements.htmlInput.value.trim()) {
    setStatus(translate("noLinks"), "warning");
  } else {
    clearStatus();
  }
}

function getLinkName(link, index) {
  try {
    const url = new URL(link);
    const lastPart = url.pathname.split("/").filter(Boolean).pop();
    return decodeURIComponent(lastPart || translate("fallbackName", { index: index + 1 }));
  } catch {
    return translate("fallbackName", { index: index + 1 });
  }
}

function downloadSingle(index) {
  triggerDownload(links[index]);
  downloadedIndexes.add(index);
  renderLinks({ preserveStatus: true });
}

function triggerDownload(url) {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}

function downloadAll() {
  if (batchRunning || links.length === 0) {
    return;
  }

  batchRunning = true;
  elements.downloadAllButton.disabled = true;
  elements.progress.hidden = false;
  setStatus(translate("batchRunning"), "running");

  let current = 0;

  function downloadNext() {
    if (current >= links.length) {
      batchRunning = false;
      elements.downloadAllButton.disabled = false;
      updateProgress(links.length, links.length);
      setStatus(translate("batchComplete"), "success");
      return;
    }

    const index = current;

    try {
      triggerDownload(links[index]);
      downloadedIndexes.add(index);
    } catch (error) {
      console.warn("Download failed:", links[index], error);
    }

    current += 1;
    renderLinks({ preserveStatus: true });
    updateProgress(current, links.length);

    if (current < links.length) {
      setTimeout(downloadNext, 3000);
    } else {
      downloadNext();
    }
  }

  downloadNext();
}

function updateProgress(current, total) {
  const percent = total === 0 ? 0 : Math.round((current / total) * 100);

  elements.progressBar.style.width = `${percent}%`;
  elements.progressPercent.textContent = `${percent}%`;
  elements.progressText.textContent = current === 0
    ? translate("preparing")
    : translate("processed", { current, total });
}

function resetProgress() {
  batchRunning = false;
  elements.progress.hidden = true;
  elements.progressBar.style.width = "0%";
  elements.progressPercent.textContent = "0%";
  elements.progressText.textContent = translate("preparing");
}

function setStatus(message, type) {
  elements.status.hidden = false;
  elements.status.className = `status ${type}`;
  elements.statusText.textContent = message;
}

function clearStatus() {
  elements.status.hidden = true;
  elements.status.className = "status";
  elements.statusText.textContent = "";
}

document.querySelectorAll(".lang-button").forEach((button) => {
  button.addEventListener("click", () => {
    setLanguage(button.getAttribute("data-lang"));
  });
});

document.querySelectorAll(".theme-button").forEach((button) => {
  button.addEventListener("click", () => setTheme(button.dataset.themeValue));
});

function handleSystemThemeChange() {
  if (selectedTheme === "auto") {
    applyTheme();
  }
}

if (typeof darkModeMedia.addEventListener === "function") {
  darkModeMedia.addEventListener("change", handleSystemThemeChange);
} else if (typeof darkModeMedia.addListener === "function") {
  darkModeMedia.addListener(handleSystemThemeChange);
}

elements.extractButton.addEventListener("click", extractLinks);
elements.downloadAllButton.addEventListener("click", downloadAll);

applyTheme();
applyLanguage();
