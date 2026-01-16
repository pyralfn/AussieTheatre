const container = document.getElementById('stream-container');
const input = document.getElementById('channelInput');
const streamList = document.getElementById('stream-list');
const exportBtn = document.getElementById('export-toggle-btn');
const settingsBtn = document.getElementById('settings-toggle-btn');
const shareTextarea = document.getElementById('shareTextarea');
const copyBtn = document.getElementById('copyBtn');

let streams = []; 
let copyTimeout;
let globalSettings = { defaultAudio: 'muted', defaultQuality: 'auto' };

input.addEventListener("keydown", (e) => { if (e.key === "Enter") addStream(); });

document.addEventListener('fullscreenchange', () => {
    const fsElement = document.fullscreenElement;
    if (fsElement) {
        const stream = streams.find(s => s.element === fsElement || s.element.contains(fsElement));
        if (stream) {
            try { stream.player.getPlayer().setQuality('chunked'); } catch (e) {}
        }
    }
});

function addStream(name = null, atIndex = null) {
    const channelName = name || input.value.trim().toLowerCase();
    if (!channelName) return;
    
    if (atIndex === null && streams.some(s => s.name === channelName)) return;

    const streamId = `player-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const streamDiv = document.createElement('div');
    streamDiv.id = streamId;
    streamDiv.className = 'stream-wrapper';
    container.appendChild(streamDiv);

    const twitchPlayer = new Twitch.Embed(streamId, {
        width: "100%", height: "100%",
        channel: channelName,
        layout: "video",
        autoplay: true, 
        muted: globalSettings.defaultAudio === 'muted',
        parent: ["localhost", "127.0.0.1", window.location.hostname]
    });

    twitchPlayer.addEventListener(Twitch.Embed.VIDEO_READY, () => {
        const player = twitchPlayer.getPlayer();
        if (globalSettings.defaultQuality !== 'auto') player.setQuality(globalSettings.defaultQuality);
        player.play();
    });

    const streamObj = { id: streamId, name: channelName, element: streamDiv, player: twitchPlayer, visible: true };

    if (atIndex !== null) {
        streams.splice(atIndex, 0, streamObj);
    } else {
        streams.push(streamObj);
    }
    
    renderStreamList();
    updateLayout();
    input.value = "";
}

function reloadStream(index) {
    const oldStream = streams[index];
    const savedName = oldStream.name;
    oldStream.element.remove();
    streams.splice(index, 1);
    addStream(savedName, index);
}

function updateLayout() {
    const visibleStreams = streams.filter(s => s.visible);
    const total = visibleStreams.length;
    streams.forEach(s => s.visible ? s.element.classList.remove('hidden-stream') : s.element.classList.add('hidden-stream'));
    if (total === 0) return;

    const cols = Math.ceil(Math.sqrt(total));
    const rows = Math.ceil(total / cols);
    const heightPercent = 100 / rows;

    visibleStreams.forEach((s, index) => {
        const rowIndex = Math.floor(index / cols);
        const colIndex = index % cols;
        let currentRowCols = (rowIndex === rows - 1) ? (total % cols || cols) : cols;
        const widthPercent = 100 / currentRowCols;
        s.element.style.width = `${widthPercent}%`;
        s.element.style.height = `${heightPercent}%`;
        s.element.style.left = `${colIndex * widthPercent}%`;
        s.element.style.top = `${rowIndex * heightPercent}%`;
    });
}

function renderStreamList() {
    streamList.innerHTML = "";
    streams.forEach((s, index) => {
        const item = document.createElement('div');
        item.className = 'stream-item';
        item.draggable = true;
        item.dataset.index = index;
        item.innerHTML = `
            <div class="drag-handle">⋮⋮</div>
            <span>${s.name}</span>
            <button class="btn-icon" title="Reload" onclick="reloadStream(${index})">🔄</button>
            <button class="btn-icon" onclick="toggleVisibility(${index})">${s.visible ? '👁️' : '🚫'}</button>
            <button class="btn-icon" onclick="removeStream(${index})">❌</button>`;
        
        item.addEventListener('dragstart', handleDragStart);
        item.addEventListener('dragover', e => e.preventDefault());
        item.addEventListener('drop', handleDrop);
        item.addEventListener('dragend', e => e.target.classList.remove('dragging'));
        streamList.appendChild(item);
    });
}

let draggedItemIndex = null;
function handleDragStart(e) { draggedItemIndex = this.dataset.index; this.classList.add('dragging'); }
function handleDrop(e) {
    const targetIndex = this.dataset.index;
    if (targetIndex === draggedItemIndex) return;
    const movedItem = streams.splice(draggedItemIndex, 1)[0];
    streams.splice(targetIndex, 0, movedItem);
    renderStreamList();
    updateLayout();
}

function switchTab(tabName) {
    document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
    document.getElementById(tabName + 'Tab').classList.add('active');
    if (tabName === 'share') shareTextarea.value = streams.map(s => s.name).join(',');
}

function toggleVisibility(index) { streams[index].visible = !streams[index].visible; renderStreamList(); updateLayout(); }
function removeStream(index) { streams[index].element.remove(); streams.splice(index, 1); renderStreamList(); updateLayout(); }
function togglePanel() {
    const panel = document.getElementById('controls');
    panel.classList.toggle('hidden');
    const isHidden = panel.classList.contains('hidden');
    exportBtn.style.display = settingsBtn.style.display = isHidden ? 'none' : 'flex';
    if (!isHidden) switchTab('manage');
}

function updateDefaultAudio(v) { globalSettings.defaultAudio = v; }
function applyQualityToAll(v) { streams.forEach(s => { try { s.player.getPlayer().setQuality(v); } catch (e){} }); }

function copyToClipboard() {
    shareTextarea.select();
    document.execCommand('copy');
    if (copyTimeout) clearTimeout(copyTimeout);
    copyBtn.innerText = "✅ Copied Successfully!";
    copyBtn.classList.add('success');
    copyTimeout = setTimeout(() => {
        copyBtn.innerText = "📋 Copy to Clipboard";
        copyBtn.classList.remove('success');
    }, 2000);
}

async function performImport() {
    const data = shareTextarea.value;
    if (!data) return;
    switchTab('manage');
    for (const n of data.split(',')) {
        const name = n.trim().toLowerCase();
        if (name && !streams.some(s => s.name === name)) {
            addStream(name);
            await new Promise(r => setTimeout(r, 400));
        }
    }
}

function muteAll() {
    streams.forEach(s => { try { s.player.getPlayer().setMuted(true); } catch (e) {} });
}

window.onload = () => { addStream("aussieantics"); };