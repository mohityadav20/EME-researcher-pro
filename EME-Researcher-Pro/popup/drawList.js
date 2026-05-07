let psshs = [];
let requests = [];
let mpds = [];
var userInputs={};

function syncStateFromWindow() {
    const state = window.extensionState || {};
    psshs = state.psshs || [];
    requests = state.requests || [];
    mpds = state.mpds || [];
}

document.getElementById('psshButton').addEventListener("click", () => {
    syncStateFromWindow();
    drawList(psshs, 'pssh');
});
document.getElementById('licenseButton').addEventListener("click", () => {
    syncStateFromWindow();
    drawList(requests.map(r => r['url']), 'license');
});
document.getElementById('mpdButton').addEventListener("click", () => {
    syncStateFromWindow();
    drawList(mpds, 'mpd');
});

document.getElementById('chooserBack').addEventListener("click", () => {
    document.getElementById('chooserContainer').style.display='none';
    document.getElementById('home').style.display='grid';
    document.getElementById('toggleHistory').style.display='grid';
});

function writeListElement(items, outputVar, searchStr) {
    document.getElementById("items").innerHTML = '';

    items.forEach((item, index) => {
        if (!searchStr || item.includes(searchStr)) {
            const li = document.createElement('li');
            li.textContent = item;
            li.addEventListener('click', () => itemSelected(index, item, outputVar));
            document.getElementById("items").appendChild(li);
        }
    });
}

function drawList(items, outputVar) {
    document.getElementById('home').style.display='none';
    document.getElementById('chooserContainer').style.display='grid';
    document.getElementById('toggleHistory').style.display='none';

    writeListElement(items, outputVar, null)
    document.getElementById("chooserSearch").addEventListener('input', event => {
        const searchStr = event.target.value.toLowerCase();
        writeListElement(items, outputVar, searchStr)
    });
}

function itemSelected(index, item, outputVar){
    userInputs[outputVar]=index;
    const el = document.getElementById(outputVar);
    el.value=item;
    el.dispatchEvent(new Event('change'));
    document.getElementById('chooserContainer').style.display='none';
    document.getElementById('home').style.display='grid';
    document.getElementById('toggleHistory').style.display='grid';
    document.getElementById("chooserSearch").value=""
}