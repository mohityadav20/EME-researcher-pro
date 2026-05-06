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
    if (details.method !== "POST" && details.method !== "PUT") {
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
    if (details.url.includes(".mpd") && !stateCache.mpds.includes(details.url)) {
      saveState({ mpds: stateCache.mpds.concat(details.url) });
    }

    if (details.method === "POST" || details.method === "PUT") {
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
