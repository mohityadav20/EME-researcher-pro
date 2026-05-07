const script = document.createElement('script');
script.type = 'text/javascript';
script.defer = false;
script.async = false;
script.src = chrome.runtime.getURL("inject.js");
(document.head || document.documentElement).appendChild(script);

//Reset variables at every page load in background.js
if (window === window.parent){
    chrome.runtime.sendMessage({type: "RESET"},null);
}

//Send PSSH into background.js
document.addEventListener('pssh', (e) => {
    chrome.runtime.sendMessage({
        type: "PSSH",
        text: e.detail
    },null);
});

//Send Manifest into background.js
document.addEventListener('manifest_found', (e) => {
    chrome.runtime.sendMessage({ type: "MANIFEST", text: e.detail });
});

//Send Clearkey into background.js
document.addEventListener('clearkey', (e) => {
    chrome.runtime.sendMessage({
        type: "CLEARKEY",
        text: e.detail
    },null);
});

// Capture Manifests (MPD/M3U8) using the Performance API
// This is much more reliable than background sniffing for some players
const observer = new PerformanceObserver((list) => {
    list.getEntries().forEach((entry) => {
        const url = entry.name.toLowerCase();
        if (url.includes('.m3u8') || url.includes('.mpd') || url.includes('playlist.m3u8')) {
            chrome.runtime.sendMessage({ type: "MANIFEST", text: entry.name });
        }
    });
});
observer.observe({ entryTypes: ["resource"] });

//Fetch from original origin
chrome.runtime.onMessage.addListener(
    function (request, sender, sendResponse) {
        if(request.type=="FETCH"){
            let res = fetch(request.u, {
                method: request.m,
                headers: JSON.parse(request.h),
                body: Uint8Array.from(atob(request.b), c => c.charCodeAt(0))
            }).then((r)=>r.arrayBuffer()).then((r)=>{
                sendResponse(
                    btoa(String.fromCharCode(...new Uint8Array(r)))
                );
            })
        }
        return true
    }
);
