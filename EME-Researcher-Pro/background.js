const DEFAULT_STATE = {
  psshs: [],
  requests: [],
  bodys: [],
  mpds: [],
  targetIds: [],
  pageURL: "",
  clearkey: ""
};

let stateCache = { ...DEFAULT_STATE };
let isBlock = false;
let blockRules = [];

const NOISE_KEYWORDS = [
  "sentry", "analytics", "matomo", "posthog", "heartbeat", "collect", 
  "telemetry", "tracking", "metrics", "error-report", "logs", 
  "facebook.com", "google-analytics", "doubleclick", "hotjar", "mixpanel"
];
// Note: removed "bunny.net" as it might interfere with some manifest requests

function isNoise(url) {
  const lowerUrl = url.toLowerCase();
  if (NOISE_KEYWORDS.some(kw => lowerUrl.includes(kw))) return true;
  if (lowerUrl.split('?')[0].match(/\.(js|css|png|jpg|jpeg|gif|svg|woff|woff2|ttf|otf)$/i)) return true;
  return false;
}

function checkAndSaveManifest(url, force = false) {
  const lowerUrl = url.toLowerCase();
  const isManifest = force || 
                     lowerUrl.includes(".mpd") || 
                     lowerUrl.includes(".m3u8") || 
                     lowerUrl.includes(".ism/manifest") ||
                     lowerUrl.includes("playlist");
  
  if (isManifest && !stateCache.mpds.includes(url)) {
    console.log("[Manifest Found]:", url);
    saveState({ mpds: stateCache.mpds.concat(url) });
    return true;
  }
  return false;
}

function convertHeaders(obj) {
  return JSON.stringify(Object.fromEntries((obj || []).map((header) => [header.name, header.value])));
}

function toB64(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

function parseRules(rawText) {
  return rawText.replace(/\n^\s*$|\s*\/\/.*|\s*$/gm, "").split("\n").filter(Boolean);
}

function testBlock(url) {
  return isBlock && blockRules.some((rule) => url.includes(rule));
}

async function loadState() {
  const loaded = await chrome.storage.session.get(DEFAULT_STATE);
  stateCache = { ...DEFAULT_STATE, ...loaded };
}

async function saveState(partial) {
  Object.assign(stateCache, partial);
  await chrome.storage.session.set(partial);
}

async function init() {
  await loadState();
  const local = await chrome.storage.local.get({ isBlock: false });
  isBlock = !!local.isBlock;
  const text = await fetch("blockRules.conf").then((r) => r.text());
  blockRules = parseRules(text);
}

init();

chrome.webRequest.onBeforeSendHeaders.addListener(
  (details) => {
    checkAndSaveManifest(details.url);

    if (details.method !== "POST" && details.method !== "PUT") {
      return undefined;
    }
    // Filter out noise like analytics and tracking
    if (isNoise(details.url)) {
      return undefined;
    }
    const bodyEntry = stateCache.bodys.find((b) => b.id === details.requestId);
    const nextRequests = stateCache.requests.concat({
      url: details.url,
      headers: convertHeaders(details.requestHeaders),
      body: bodyEntry ? bodyEntry.body : ""
    }).slice(-50);
    saveState({ requests: nextRequests });
    if (testBlock(details.url)) {
      return { cancel: true };
    }
    return undefined;
  },
  { urls: ["<all_urls>"] },
  ["requestHeaders"]
);

chrome.webRequest.onBeforeRequest.addListener(
  (details) => {
    checkAndSaveManifest(details.url);

    if (details.method === "POST" || details.method === "PUT") {
      if (isNoise(details.url)) {
        return;
      }
      const body = details.requestBody?.raw?.[0]?.bytes ? toB64(details.requestBody.raw[0].bytes) : "";
      saveState({
        bodys: stateCache.bodys.concat({
          body,
          id: details.requestId
        }).slice(-50)
      });
    }
  },
  { urls: ["<all_urls>"] },
  ["requestBody"]
);

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  switch (request.type) {
    case "RESET":
      saveState({
        psshs: [],
        requests: [],
        bodys: [],
        mpds: [],
        targetIds: [],
        pageURL: "",
        clearkey: ""
      });
      break;
    case "PSSH":
      saveState({
        psshs: stateCache.psshs.concat(request.text),
        pageURL: sender.tab?.url || "",
        targetIds: [sender.tab?.id, sender.frameId]
      });
      break;
    case "MANIFEST":
      if (!stateCache.mpds.includes(request.text)) {
        saveState({ mpds: stateCache.mpds.concat(request.text) });
      }
      break;
    case "CLEARKEY":
      saveState({ clearkey: request.text });
      break;
    case "GET_STATE":
      sendResponse(stateCache);
      break;
    default:
      break;
  }
  return request.type === "GET_STATE";
});

// Added 3rd listener for Response Started (catches redirects)
chrome.webRequest.onResponseStarted.addListener(
  (details) => {
    checkAndSaveManifest(details.url);
  },
  { urls: ["<all_urls>"] }
);

// Added 4th listener (Header-based detection)
// This catches manifests that don't have .m3u8 in the URL
chrome.webRequest.onHeadersReceived.addListener(
  (details) => {
    if (!details.responseHeaders) return;
    const ct = details.responseHeaders.find(h => h.name.toLowerCase() === 'content-type')?.value?.toLowerCase();
    if (ct && (ct.includes('mpegurl') || ct.includes('dash+xml') || ct.includes('apple.mpegurl'))) {
       checkAndSaveManifest(details.url, true);
    }
  },
  { urls: ["<all_urls>"] },
  ["responseHeaders"]
);

chrome.action.onClicked.addListener(() => {
  chrome.windows.create({
    url: "popup/main.html",
    type: "popup",
    width: 820,
    height: 600
  });
});

async function createMenu() {
  await chrome.storage.local.set({ isBlock: false });
  isBlock = false;
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "toggleBlocking",
      title: "Enable License Blocking",
      contexts: ["all"]
    });
  });
}

chrome.runtime.onInstalled.addListener(createMenu);
chrome.runtime.onStartup.addListener(createMenu);

chrome.contextMenus.onClicked.addListener(async (item) => {
  if (item.menuItemId !== "toggleBlocking") {
    return;
  }
  const value = await chrome.storage.local.get({ isBlock: false });
  const nextValue = !value.isBlock;
  isBlock = nextValue;
  await chrome.storage.local.set({ isBlock: nextValue });
  chrome.contextMenus.update("toggleBlocking", {
    title: nextValue ? "Disable License Blocking" : "Enable License Blocking"
  });
});
