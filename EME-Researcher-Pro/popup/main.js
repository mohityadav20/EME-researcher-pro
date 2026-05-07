let psshs = [];
let requests = [];
let pageURL = "";
let targetIds = [];
let clearkey = "";

function getExtensionState() {
    return new Promise((resolve) => {
        chrome.runtime.sendMessage({ type: "GET_STATE" }, (res) => {
            resolve(res || {});
        });
    });
}

async function refreshState() {
    const state = await getExtensionState();
    window.extensionState = state;
    psshs = state.psshs || [];
    requests = state.requests || [];
    pageURL = state.pageURL || "";
    targetIds = state.targetIds || [];
    clearkey = state.clearkey || "";
}

async function guess(){
    //Be patient!
    document.body.style.cursor = "wait";
    document.getElementById("guess").disabled=true

    //Init Pyodide
    let pyodide = await loadPyodide();
    await pyodide.loadPackage(["certifi-2024.2.2-py3-none-any.whl","charset_normalizer-3.3.2-py3-none-any.whl","construct-2.8.8-py2.py3-none-any.whl","idna-3.6-py3-none-any.whl","packaging-23.2-py3-none-any.whl","protobuf-4.24.4-cp312-cp312-emscripten_3_1_52_wasm32.whl","pycryptodome-3.20.0-cp35-abi3-emscripten_3_1_52_wasm32.whl","pymp4-1.4.0-py3-none-any.whl","pyodide_http-0.2.1-py3-none-any.whl","pywidevine-1.8.0-py3-none-any.whl","requests-2.31.0-py3-none-any.whl","urllib3-2.2.1-py3-none-any.whl"].map(e=>"/libs/wheels/"+e))

    //Configure Guesser
    await refreshState();
    pyodide.globals.set("pssh", document.getElementById('pssh').value);
    pyodide.globals.set("licUrl", requests[userInputs['license']]['url']);
    pyodide.globals.set("licHeaders", requests[userInputs['license']]['headers']);
    pyodide.globals.set("licBody", requests[userInputs['license']]['body']);
    let pre = await fetch('/python/pre.py').then(res=>res.text())
    let after = await fetch('/python/after.py').then(res=>res.text())
    let scheme = document.getElementById("schemeCode").value

    //Get result
    let result = await pyodide.runPythonAsync([pre, scheme, after].join("\n"));
    document.getElementById('result').value=result;

    //Save history
    let historyData={
        PSSH: document.getElementById('pssh').value,
        KEYS: result.split("\n").slice(0,-1)
    }
    chrome.storage.local.set({[pageURL]: historyData}, null);

    //All Done!
    document.body.style.cursor = "auto";
    document.getElementById("guess").disabled=false
    
    // Generate the download command automatically after guessing keys
    generateDownloadCommand();
}

function generateDownloadCommand() {
    const binary = document.getElementById('binaryPath').value || "N_m3u8DL-RE.exe";
    const mpdUrl = document.getElementById('mpd').value;
    const resultText = document.getElementById('result').value;
    
    if (!mpdUrl) {
        document.getElementById('downloadCommand').value = "Please select an MPD URL first.";
        return;
    }

    // Start with binary and URL (wrapped in quotes for safety)
    let command = `& "${binary}" "${mpdUrl}"`;

    // Add headers if we have a license request to pull from (for auth)
    if (userInputs['license'] !== undefined && requests[userInputs['license']]) {
        const headers = requests[userInputs['license']].headers;
        const ua = headers['User-Agent'] || headers['user-agent'];
        const cookie = headers['Cookie'] || headers['cookie'];
        const referer = headers['Referer'] || headers['referer'];

        if (ua) command += ` -H 'User-Agent: ${ua}'`;
        if (cookie) command += ` -H 'Cookie: ${cookie}'`;
        if (referer) command += ` -H 'Referer: ${referer}'`;
    }

    // Add keys from result box (format: KID:KEY)
    const keys = resultText.split('\n').filter(line => line.includes(':'));
    keys.forEach(key => {
        // Clean the key line in case of extra text
        const match = key.match(/([a-f0-9]{32}:[a-f0-9]{32})/i);
        if (match) {
            command += ` --key ${match[1]}`;
        }
    });

    // Add common flags
    command += ` -M format=mkv --save-name "DownloadedMovie"`;

    document.getElementById('downloadCommand').value = command;
}

async function loadSettings() {
    const settings = await chrome.storage.local.get(['binaryPath']);
    if (settings.binaryPath) {
        document.getElementById('binaryPath').value = settings.binaryPath;
    }
}

function saveSettings() {
    const binaryPath = document.getElementById('binaryPath').value;
    chrome.storage.local.set({ binaryPath });
    generateDownloadCommand();
}

function copyResult(){
    this.select();
    navigator.clipboard.writeText(this.value);
}

window.corsFetch = (u, m, h, b) => {
    return new Promise((resolve, reject) => {
        if (!targetIds.length || targetIds[0] === undefined || targetIds[1] === undefined) {
            reject(new Error("No target tab/frame available for fetch."));
            return;
        }
        chrome.tabs.sendMessage(targetIds[0], {type:"FETCH", u:u, m:m, h:h, b:b}, {frameId:targetIds[1]}, res => {
            resolve(res)
        })
    })
}

async function autoSelect(){
    await refreshState();
    if (!requests.length || !psshs.length) {
        return;
    }
    userInputs["license"]=0;
    document.getElementById("license").value=requests[0]['url'];
    document.getElementById('pssh').value=psshs[0];
    
    let selectRules = await fetch("/selectRules.conf").then((r)=>r.text());
    //Remove blank lines, comment-outs, and trailing spaces at the end of lines
    selectRules = selectRules.replace(/\n^\s*$|\s*\/\/.*|\s*$/gm, "");
    selectRules = selectRules.split("\n").map(row => row.split("$$"));
    for(var item of selectRules){
        let search = requests.map(r => r['url']).findIndex(e => e.includes(item[0]));
        if(search>=0){
            if(item[1]) document.getElementById("schemeSelect").value = item[1];
            userInputs["license"]=search;
            document.getElementById("license").value=requests[search]['url'];
            break;
        }
    }

    document.getElementById("schemeSelect").dispatchEvent(new Event("input"))
}

async function initMain() {
    await refreshState();
    if (clearkey) {
        document.getElementById('noEME').style.display = 'none';
        document.getElementById('ckHome').style.display = 'grid';
        document.getElementById('ckResult').value = clearkey;
        document.getElementById('ckResult').addEventListener("click", copyResult);
        return;
    }
    // Show home screen if we have ANY useful data
    if (psshs.length || requests.length || mpds.length) {
        document.getElementById('noEME').style.display = 'none';
        document.getElementById('home').style.display = 'grid';
        document.getElementById('guess').addEventListener("click", guess);
        document.getElementById('result').addEventListener("click", copyResult);
        
        // Command Generator Listeners
        await loadSettings();
        document.getElementById('binaryPath').addEventListener("input", saveSettings);
        document.getElementById('copyCommand').addEventListener("click", function() {
            const cmd = document.getElementById('downloadCommand');
            cmd.select();
            navigator.clipboard.writeText(cmd.value);
            this.value = "Copied!";
            setTimeout(() => { this.value = "Copy Command"; }, 2000);
        });

        // Regenerate command if inputs change
        document.getElementById('mpd').addEventListener("change", generateDownloadCommand);
        document.getElementById('license').addEventListener("change", generateDownloadCommand);

        document.getElementById('clearAll').addEventListener("click", () => {
            chrome.runtime.sendMessage({ type: "RESET" }, () => {
                location.reload();
            });
        });

        document.getElementById('refreshPage').addEventListener("click", () => {
            chrome.runtime.sendMessage({ type: "RESET" }, async () => {
                // Find the tab that isn't the popup itself
                const tabs = await chrome.tabs.query({ active: true });
                const videoTab = tabs.find(t => t.url && !t.url.includes('popup/main.html'));
                
                if (videoTab) {
                    chrome.tabs.reload(videoTab.id);
                    // Give it a moment then refresh the popup UI
                    setTimeout(() => location.reload(), 1500);
                } else {
                    alert("Please click inside your video tab first, then come back and click Refresh Page.");
                }
            });
        });

        // Auto-refresh the UI data every 2 seconds
        setInterval(async () => {
            const prevState = JSON.stringify(window.extensionState);
            await refreshState();
            const currState = JSON.stringify(window.extensionState);
            
            if (prevState !== currState) {
                // Force UI reveal if data just arrived
                if (document.getElementById('home').style.display === 'none' && (psshs.length || requests.length || mpds.length)) {
                    location.reload(); 
                    return;
                }

                if (document.getElementById('chooserContainer').style.display !== 'grid') {
                    if (psshs.length && !document.getElementById('pssh').value) {
                         document.getElementById('pssh').value = psshs[0];
                    }
                    if (requests.length && !document.getElementById('license').value) {
                         document.getElementById('license').value = requests[0].url;
                         userInputs['license'] = 0;
                    }
                    if (mpds.length && !document.getElementById('mpd').value) {
                         document.getElementById('mpd').value = mpds[0];
                         userInputs['mpd'] = 0;
                    }
                    generateDownloadCommand();
                }
            }
        }, 2000);

        await autoSelect();
        generateDownloadCommand();
    }
}

initMain();
