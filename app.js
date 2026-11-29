// Инициализация Telegram WebApp
if (window.Telegram && window.Telegram.WebApp) {
    const tg = window.Telegram.WebApp;
    tg.ready();
    tg.expand();
}

const video = document.getElementById('tv-screen');
const crtOverlay = document.querySelector('.crt-overlay'); // Исправлено на querySelector, т.к. нет ID
const staticOverlay = document.getElementById('static-overlay');
const staticVideo = document.getElementById('static-video'); // Добавлено
const osd = document.getElementById('tv-osd');
const vhsDisplay = document.getElementById('vhsClock');

// --- WEB AUDIO API ---
let audioCtx;
function initAudioContext() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
    }
}
const clickAudio = new Audio('assets/audio/click.mp3');
clickAudio.preload = 'auto';
clickAudio.volume = 0.5;
function playSynthClick() { try { const soundClone = clickAudio.cloneNode(); soundClone.volume = 0.5; soundClone.play().catch(() => {}); } catch (e) {} }

function playTapeHissBurst() {
    if (!audioCtx) return;
    const bufferSize = audioCtx.sampleRate * 0.4;
    const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const source = audioCtx.createBufferSource(); source.buffer = buffer;
    const filter = audioCtx.createBiquadFilter(); filter.type = 'highpass'; filter.frequency.value = 3000;
    const gain = audioCtx.createGain(); gain.gain.setValueAtTime(0.03, audioCtx.currentTime); gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.4);
    source.connect(filter); filter.connect(gain); gain.connect(audioCtx.destination); source.start();
}

function playCRTPowerOffSound() {
    if (!audioCtx) return;
    const clickOsc = audioCtx.createOscillator(); const clickGain = audioCtx.createGain();
    clickOsc.type = 'square'; clickOsc.frequency.setValueAtTime(100, audioCtx.currentTime);
    clickGain.gain.setValueAtTime(0.2, audioCtx.currentTime); clickGain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.03);
    clickOsc.connect(clickGain); clickGain.connect(audioCtx.destination); clickOsc.start(); clickOsc.stop(audioCtx.currentTime + 0.03);
    const osc = audioCtx.createOscillator(); const gain = audioCtx.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(6000, audioCtx.currentTime + 0.05); osc.frequency.exponentialRampToValueAtTime(60, audioCtx.currentTime + 0.8);
    gain.gain.setValueAtTime(0.0, audioCtx.currentTime); gain.gain.linearRampToValueAtTime(0.1, audioCtx.currentTime + 0.1); gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.8);
    osc.connect(gain); gain.connect(audioCtx.destination); osc.start(audioCtx.currentTime + 0.05); osc.stop(audioCtx.currentTime + 0.8);
}

function playCRTPowerOnSound() {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator(); const gain = audioCtx.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(40, audioCtx.currentTime); osc.frequency.linearRampToValueAtTime(150, audioCtx.currentTime + 0.3);
    gain.gain.setValueAtTime(0.08, audioCtx.currentTime); gain.gain.linearRampToValueAtTime(0, audioCtx.currentTime + 0.5);
    osc.connect(gain); gain.connect(audioCtx.destination); osc.start(); osc.stop(audioCtx.currentTime + 0.5);
}

function fadeOutVideoVolume(duration = 800) {
    if (!video) return;
    const startVolume = video.volume; const steps = 20; const stepTime = duration / steps; let currentStep = 0;
    const fadeInterval = setInterval(() => {
        currentStep++; video.volume = Math.max(0, startVolume * (1 - currentStep / steps));
        if (currentStep >= steps) clearInterval(fadeInterval);
    }, stepTime);
}

// --- УПРАВЛЕНИЕ ---
const btnPower = document.getElementById('btn-power');
const btnVolDown = document.getElementById('btn-vol-down');
const btnVolUp = document.getElementById('btn-vol-up');
const btnChPrev = document.getElementById('btn-ch-prev');
const btnChNext = document.getElementById('btn-ch-next');
const btnAct1 = document.getElementById('btn-act1');
const btnAct2 = document.getElementById('btn-act2');

// ==========================================
// --- ПАРСЕР КОНФИГА И МЕДИАТЕКИ ---
// ==========================================
function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

const TOTAL_CHANNELS = 666;
const channels = [];
for (let i = 1; i <= TOTAL_CHANNELS; i++) {
    channels.push({ id: i, hasConfig: true }); 
}

let debugDay = null;
let currentChannel = 0;
let currentFileIndex = 0;
let osdTimer;
let currentMode = 'TV';
let isPoweringOff = false;
let isPoweringOn = false;
let bufferingTimeout = null;

let videoDurations = JSON.parse(localStorage.getItem('tv_durations') || '{}');
let savedPause = JSON.parse(localStorage.getItem('tv_saved_pause') || 'null');

let savedVolume = localStorage.getItem('tv_volume');
if (savedVolume === null || savedVolume === '0' || savedVolume === '0.0') savedVolume = 0.5;
if (video) video.volume = parseFloat(savedVolume);
if (staticVideo) staticVideo.volume = 0;

function formatChannelNumber(num) { return num.toString().padStart(2, '0'); }

function showOSD(text) {
    if (!osd || (video && video.classList.contains('tv-off')) || isPoweringOff || isPoweringOn) return;
    osd.textContent = text; osd.classList.add('show'); clearTimeout(osdTimer);
    osdTimer = setTimeout(() => osd.classList.remove('show'), 2000);
}

function updateVhsDisplay() {
    if (!vhsDisplay) return;
    if ((video && video.classList.contains('tv-off')) || isPoweringOff || isPoweringOn) { vhsDisplay.textContent = ''; return; }
    const now = new Date();
    vhsDisplay.textContent = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}:${now.getSeconds().toString().padStart(2, '0')}`;
}

setInterval(() => { if (video && !video.classList.contains('tv-off') && !isPoweringOff && !isPoweringOn) updateVhsDisplay(); }, 1000);

function advanceFromPos(flatPlaylist, fileIndex, videoTime, elapsed) {
    let remaining = elapsed;
    let idx = fileIndex;
    let time = videoTime;
    while (remaining > 0 && idx < flatPlaylist.length) {
        const dur = videoDurations[flatPlaylist[idx]];
        if (!dur) return { fileIndex: idx, videoTime: 0 };
        const left = dur - time;
        if (remaining < left) return { fileIndex: idx, videoTime: time + remaining };
        remaining -= left;
        idx++;
        time = 0;
    }
    return { fileIndex: 0, videoTime: 0 };
}

function getOrCreatePlaylist(channel) {
    let dayToUse = (debugDay !== null) ? debugDay : new Date().getDay();
    
    let schedule = null;
    if (typeof TV_SCHEDULE !== 'undefined' && TV_SCHEDULE[dayToUse] && TV_SCHEDULE[dayToUse][`channel${channel.id}`]) {
        schedule = TV_SCHEDULE[dayToUse][`channel${channel.id}`];
    }

    if (!schedule) return ['assets/video/no_signal.mp4'];

    const playlistKey = `channel_${channel.id}_playlist_day_${dayToUse}`;
    let savedPlaylist = JSON.parse(localStorage.getItem(playlistKey));
    
    if (savedPlaylist && savedPlaylist.length > 0) return savedPlaylist;

    const flatPlaylist = [];
    
    schedule.forEach(item => {
        if (item.type === 'group') {
            const group = MEDIA_DB.groups[item.key];
            if (group && group.length > 0) {
                const progressKey = `progress_${item.key}`;
                let startIdx = parseInt(localStorage.getItem(progressKey) || '0');
                const count = item.count || 1;
                
                for (let i = 0; i < count; i++) {
                    if (startIdx >= group.length) {
                        flatPlaylist.push(group[Math.floor(Math.random() * group.length)]);
                    } else {
                        flatPlaylist.push(group[startIdx]);
                        startIdx++;
                    }
                }
                localStorage.setItem(progressKey, startIdx);
            }
        } 
        else if (item.type === 'pool') {
            const pool = MEDIA_DB.pools[item.key];
            if (pool && pool.length > 0) {
                const count = item.count || 1;
                const shuffled = shuffleArray([...pool]);
                for (let i = 0; i < count; i++) {
                    flatPlaylist.push(shuffled[i % shuffled.length]);
                }
            }
        }
    });

    localStorage.setItem(playlistKey, JSON.stringify(flatPlaylist));
    return flatPlaylist;
}

function syncChannelBroadcast() {
    const channel = channels[currentChannel];
    if (!channel) return;
    const flatPlaylist = getOrCreatePlaylist(channel);

    const pageStateKey = 'tv_page_state';
    const pageState = JSON.parse(localStorage.getItem(pageStateKey));
    if (pageState && pageState.channelId === channel.id) {
        const elapsed = (Date.now() - pageState.time) / 1000;
        const newPos = advanceFromPos(flatPlaylist, pageState.fileIndex, pageState.videoTime, elapsed);
        currentFileIndex = newPos.fileIndex;
        video.src = flatPlaylist[currentFileIndex];
        video.currentTime = newPos.videoTime;
        video.style.opacity = '1';
        video.play().catch(() => {});
        localStorage.removeItem(pageStateKey);
        return;
    }

    const lastPosKey = `channel_${channel.id}_last_pos`;
    const lastPos = JSON.parse(localStorage.getItem(lastPosKey));
    if (lastPos && lastPos.time) {
        const elapsed = (Date.now() - lastPos.time) / 1000;
        if (elapsed > 0) {
            const newPos = advanceFromPos(flatPlaylist, lastPos.fileIndex, lastPos.videoTime, elapsed);
            currentFileIndex = newPos.fileIndex;
            video.src = flatPlaylist[currentFileIndex];
            video.currentTime = newPos.videoTime;
            video.style.opacity = '1';
            video.play().catch(() => {});
            localStorage.removeItem(lastPosKey);
            return;
        }
    }

    if (savedPause && savedPause.channelId === channel.id) {
        const elapsed = (Date.now() - savedPause.time) / 1000;
        const newPos = advanceFromPos(flatPlaylist, savedPause.fileIndex, savedPause.videoTime, elapsed);
        currentFileIndex = newPos.fileIndex;
        video.src = flatPlaylist[currentFileIndex];
        video.currentTime = newPos.videoTime;
        video.style.opacity = '1';
        video.play().catch(() => {});
        savedPause = null;
        localStorage.removeItem('tv_saved_pause');
        return;
    }

    let totalDuration = 0;
    let allKnown = true;
    for (const src of flatPlaylist) {
        if (videoDurations[src]) totalDuration += videoDurations[src];
        else { allKnown = false; break; }
    }
    if (!allKnown) {
        currentFileIndex = 0;
        video.src = flatPlaylist[0];
        video.style.opacity = '1';
        video.play().catch(() => {});
        return;
    }
    const now = Date.now() / 1000;
    let timeInPlaylist = now % totalDuration;
    let accumulated = 0;
    for (let i = 0; i < flatPlaylist.length; i++) {
        const src = flatPlaylist[i];
        const dur = videoDurations[src];
        if (timeInPlaylist >= accumulated && timeInPlaylist < accumulated + dur) {
            currentFileIndex = i;
            const offset = timeInPlaylist - accumulated;
            video.src = src;
            video.currentTime = offset;
            video.style.opacity = '1';
            video.play().catch(() => {});
            return;
        }
        accumulated += dur;
    }
}

// --- ВОСПРОИЗВЕДЕНИЕ С ПЛАВНЫМ ПЕРЕХОДОМ (FADE IN/OUT) ---
function playCurrentFile() {
    if (!video) return;
    const channel = channels[currentChannel];
    if (!channel) return;
    const flatPlaylist = getOrCreatePlaylist(channel);
    
    if (currentFileIndex >= flatPlaylist.length) {
        let dayToUse = (debugDay !== null) ? debugDay : new Date().getDay();
        localStorage.removeItem(`channel_${channel.id}_playlist_day_${dayToUse}`);
        currentFileIndex = 0;
        syncChannelBroadcast();
        return;
    }
    
    const src = flatPlaylist[currentFileIndex];
    
    // 1. Мгновенно гасим экран 
    video.style.opacity = '0'; 
    
    // 2. Ждем 300мс
    setTimeout(() => {
        video.src = src;
        video.muted = false;
        video.volume = 0; 
        
        video.play().then(() => {
            video.style.opacity = '1';
            
            const targetVol = parseFloat(localStorage.getItem('tv_volume')) || 0.5;
            let currentVol = 0;
            const volStep = targetVol / 10; 
            
            const volInterval = setInterval(() => {
                currentVol += volStep;
                if (currentVol >= targetVol) {
                    video.volume = targetVol;
                    clearInterval(volInterval);
                } else {
                    video.volume = currentVol;
                }
            }, 30);
            
        }).catch(() => {
            video.style.opacity = '1';
            video.volume = parseFloat(localStorage.getItem('tv_volume')) || 0.5;
        });
    }, 300);
}
// КОНЕЦ ФУНКЦИИ. (Убрал лишний мусор)

// --- ОБРАБОТЧИКИ ВИДЕО ---
if (video) {
    video.addEventListener('ended', () => {
        if (!isPoweringOff && !isPoweringOn && !video.classList.contains('tv-off')) {
            currentFileIndex++;
            localStorage.removeItem(`channel_${channels[currentChannel].id}_last_pos`);
            playCurrentFile();
        }
    });

    video.addEventListener('loadedmetadata', () => {
        const currentSrc = video.currentSrc;
        if (currentSrc && !videoDurations[currentSrc]) {
            const relativePath = currentSrc.substring(currentSrc.indexOf('assets/'));
            if (relativePath) {
                videoDurations[relativePath] = video.duration;
                localStorage.setItem('tv_durations', JSON.stringify(videoDurations));
            } else {
                videoDurations[currentSrc] = video.duration;
                localStorage.setItem('tv_durations', JSON.stringify(videoDurations));
            }
        }
        if (staticVideo) staticVideo.classList.remove('show');
    });

    video.addEventListener('error', () => {
        console.warn('Не удалось загрузить:', video.src);
        if (!isPoweringOff && !isPoweringOn) {
            currentFileIndex++;
            const flatPlaylist = getOrCreatePlaylist(channels[currentChannel]);
            if (currentFileIndex >= flatPlaylist.length) {
                currentFileIndex = 0;
            }
            setTimeout(() => playCurrentFile(), 500);
        }
    });

    video.addEventListener('waiting', () => {
        if (bufferingTimeout) clearTimeout(bufferingTimeout);
        bufferingTimeout = setTimeout(() => {
            if (staticVideo && !isPoweringOff && !isPoweringOn && !video.classList.contains('tv-off')) {
                staticVideo.classList.add('show');
            }
        }, 1500);
    });

    video.addEventListener('playing', () => {
        if (bufferingTimeout) { clearTimeout(bufferingTimeout); bufferingTimeout = null; }
        if (staticVideo) staticVideo.classList.remove('show');
    });

    video.addEventListener('canplay', () => {
        if (bufferingTimeout) { clearTimeout(bufferingTimeout); bufferingTimeout = null; }
        if (staticVideo) staticVideo.classList.remove('show');
    });
}

// --- ПЕРЕКЛЮЧЕНИЕ КАНАЛОВ ---
function switchChannel(index) {
    if (!video || isPoweringOff || isPoweringOn || video.classList.contains('tv-off')) return;
    if (index < 0) return;
    if (index >= channels.length) index = 0;
    if (currentMode === 'VCR') exitAvMode(false);   // с входа AV кнопки каналов возвращают на ТВ
    
    if (video && !video.paused) {
        const lastPosKey = `channel_${channels[currentChannel].id}_last_pos`;
        localStorage.setItem(lastPosKey, JSON.stringify({
            fileIndex: currentFileIndex,
            videoTime: video.currentTime,
            time: Date.now()
        }));
    }
    currentChannel = index;
    savedPause = null;
    localStorage.removeItem('tv_saved_pause');
    if (audioCtx) playTapeHissBurst();
    if (staticVideo) staticVideo.classList.add('show');
    video.style.opacity = '0';
    showOSD(`CH ${formatChannelNumber(channels[currentChannel].id)}`);
    setTimeout(() => {
        syncChannelBroadcast();
    }, 300);
}

// --- СКАНИРОВАНИЕ ---
let scanInterval; let scanTimeout;
function startScanning(direction) {
    if (!video) return; if(!audioCtx) initAudioContext(); playSynthClick();
    if (video.classList.contains('tv-off')) return;
    if (direction === -1 && currentChannel === 0) return;
    switchChannel(currentChannel + direction);
    scanTimeout = setTimeout(() => {
        scanInterval = setInterval(() => {
            if (!video || video.classList.contains('tv-off') || (direction === -1 && currentChannel === 0)) { stopScanning(); return; }
            switchChannel(currentChannel + direction); if (audioCtx) playSynthClick();
        }, 250);
    }, 400);
}
function stopScanning() { clearTimeout(scanTimeout); clearInterval(scanInterval); }

if (btnChNext) { btnChNext.addEventListener('pointerdown', (e) => { e.preventDefault(); startScanning(1); }); btnChNext.addEventListener('pointerup', stopScanning); btnChNext.addEventListener('pointerleave', stopScanning); }
if (btnChPrev) { btnChPrev.addEventListener('pointerdown', (e) => { e.preventDefault(); startScanning(-1); }); btnChPrev.addEventListener('pointerup', stopScanning); btnChPrev.addEventListener('pointerleave', stopScanning); }

// --- POWER ---
if (btnPower && video) {
    const tvSet = document.querySelector('.tv-set');
    const POWER_LOCK_MS = 500;    // после того как экран погас, кнопка питания не реагирует ещё полсекунды (в мс)
    let powerLockedUntil = 0;
    btnPower.addEventListener('click', () => {
        if (isPoweringOff || isPoweringOn) return;   // идёт анимация включения/выключения - кнопка молчит
        if (Date.now() < powerLockedUntil) return;   // экран погас недавно - телек молчит, пока не пройдёт таймер
        if (!audioCtx) initAudioContext(); playSynthClick();
        if ((video.paused && currentMode !== 'VCR') || video.classList.contains('tv-off')) {
            isPoweringOn = true; playCRTPowerOnSound();
            video.classList.remove('tv-off'); video.style.opacity = '1'; video.muted = false;
            if (staticVideo) staticVideo.classList.add('show');   // пока видео грузится - белый шум, а не чёрный экран
            video.volume = parseFloat(localStorage.getItem('tv_volume')) || 0.5;
            syncChannelBroadcast();
            if (crtOverlay) crtOverlay.style.opacity = '1';
            if (tvSet) tvSet.classList.add('crt-on-anim');
            setTimeout(() => { if (tvSet) tvSet.classList.remove('crt-on-anim'); isPoweringOn = false; showOSD(`CH ${formatChannelNumber(channels[currentChannel].id)}`); updateVhsDisplay(); }, 600);
        } else {
            isPoweringOff = true;
            if (bufferingTimeout) { clearTimeout(bufferingTimeout); bufferingTimeout = null; }   // отложенный шум после выключения не нужен
            savedPause = { channelId: channels[currentChannel].id, fileIndex: currentFileIndex, videoTime: video.currentTime, time: Date.now() };
            localStorage.setItem('tv_saved_pause', JSON.stringify(savedPause));
            if (vhsDisplay) vhsDisplay.textContent = '';
            playCRTPowerOffSound(); fadeOutVideoVolume(800);
            if (tvSet) tvSet.classList.add('crt-off-anim');
            setTimeout(() => { powerLockedUntil = Date.now() + POWER_LOCK_MS; currentMode = 'TV'; avSwitching = false; if (tvSet) tvSet.classList.remove('av-mode'); setAvLabel(false); if (staticVideo) delete staticVideo.dataset.hold; if (osd) { osd.style.transition = 'none'; osd.classList.remove('show'); clearTimeout(osdTimer); void osd.offsetWidth; osd.style.transition = ''; } if (staticVideo) staticVideo.classList.remove('show'); video.pause(); video.style.opacity = ''; video.classList.add('tv-off'); if (tvSet) tvSet.classList.remove('crt-off-anim'); isPoweringOff = false; video.volume = parseFloat(localStorage.getItem('tv_volume')) || 0.5; }, 950);
        }
    });
}

// --- ОСТАЛЬНЫЕ КНОПКИ ---
if (btnVolDown) btnVolDown.addEventListener('click', () => { if(!audioCtx) initAudioContext(); playSynthClick(); if(video.classList.contains('tv-off')) return; video.muted = false; video.volume = Math.max(0, video.volume - 0.1); localStorage.setItem('tv_volume', video.volume); showOSD(`VOL ${'I'.repeat(Math.round(video.volume * 10))}`); });
if (btnVolUp) btnVolUp.addEventListener('click', () => { if(!audioCtx) initAudioContext(); playSynthClick(); if(video.classList.contains('tv-off')) return; video.muted = false; video.volume = Math.min(1, video.volume + 0.1); localStorage.setItem('tv_volume', video.volume); showOSD(`VOL ${'I'.repeat(Math.round(video.volume * 10))}`); });

// --- ACTION ---
let currentEffectMode = 0;
const effectModes = ['normal', 'off', 'hard'];
const effectNames = ['CRT: NORMAL', 'CRT: OFF', 'CRT: HARD'];
if (btnAct1) {
    btnAct1.addEventListener('click', () => {
        if (!audioCtx) initAudioContext(); playSynthClick();
        if (video.classList.contains('tv-off')) return;
        currentEffectMode = (currentEffectMode + 1) % 3;
        const tvSet = document.querySelector('.tv-set');
        tvSet.classList.remove('effects-off', 'effects-hard');
        if (effectModes[currentEffectMode] === 'off') tvSet.classList.add('effects-off');
        else if (effectModes[currentEffectMode] === 'hard') tvSet.classList.add('effects-hard');
        showOSD(effectNames[currentEffectMode]);
    });
}

// --- TV/VIDEO: вход AV (синий экран) и обратно на ТВ ---
// currentMode: 'TV' = обычный эфир, 'VCR' = вход AV (синий экран + надпись AV в углу)
const avLabel = document.getElementById('av-label');
let avSwitching = false;   // идёт переключение - кнопка пока молчит

function setAvLabel(on) {
    if (avLabel) avLabel.classList.toggle('on', on);
}

// Если на входе AV вдруг что-то запустило видео - сразу останавливаем
if (video) video.addEventListener('playing', () => { if (currentMode === 'VCR') video.pause(); });

function enterAvMode() {
    avSwitching = true;
    currentMode = 'VCR';
    if (bufferingTimeout) { clearTimeout(bufferingTimeout); bufferingTimeout = null; }
    if (audioCtx) playTapeHissBurst();
    if (staticVideo) { staticVideo.dataset.hold = '1'; staticVideo.classList.add('show'); }   // короткая помеха при переключении
    video.pause();
    setTimeout(() => {
        const tv = document.querySelector('.tv-set');
        if (currentMode === 'VCR' && tv) {
            tv.classList.add('av-mode');
            setAvLabel(true);
        }
        if (staticVideo) { staticVideo.classList.remove('show'); delete staticVideo.dataset.hold; }
        avSwitching = false;
    }, 380);
}

function exitAvMode(withFlash) {
    currentMode = 'TV';
    const tv = document.querySelector('.tv-set');
    if (tv) tv.classList.remove('av-mode');
    setAvLabel(false);
    if (!withFlash) { avSwitching = false; return; }
    avSwitching = true;
    if (audioCtx) playTapeHissBurst();
    if (staticVideo) staticVideo.classList.add('show');
    video.style.opacity = '0';
    setTimeout(() => {
        syncChannelBroadcast();   // эфир продолжился "в реальном времени", пока мы были на AV
        avSwitching = false;
    }, 300);
}

if (btnAct2) {
    btnAct2.addEventListener('click', () => {
        if (!audioCtx) initAudioContext(); playSynthClick();
        if (video.classList.contains('tv-off') || isPoweringOff || isPoweringOn || avSwitching) return;
        if (currentMode === 'TV') {
            enterAvMode();
        } else {
            exitAvMode(true);
            showOSD('TV');
        }
    });
}

// --- СОХРАНЕНИЕ / ВОССТАНОВЛЕНИЕ СОСТОЯНИЯ ---
window.addEventListener('beforeunload', () => {
    if (video && !video.paused && !video.classList.contains('tv-off')) {
        localStorage.setItem('tv_page_state', JSON.stringify({
            channelId: channels[currentChannel].id,
            fileIndex: currentFileIndex,
            videoTime: video.currentTime,
            time: Date.now()
        }));
    }
});

(function restoreLastChannel() {
    const pageState = JSON.parse(localStorage.getItem('tv_page_state'));
    if (pageState && pageState.channelId) {
        const idx = channels.findIndex(ch => ch.id === pageState.channelId);
        if (idx >= 0) currentChannel = idx;
    }
})();

// --- РАЗБЛОКИРОВКА ЗВУКА ---
function unlockAudio() {
    initAudioContext();
    if (video) { video.muted = false; if (video.volume === 0) { video.volume = 0.5; localStorage.setItem('tv_volume', 0.5); } }
    document.removeEventListener('click', unlockAudio);
    document.removeEventListener('touchstart', unlockAudio);
}
document.addEventListener('click', unlockAudio);
document.addEventListener('touchstart', unlockAudio);

updateVhsDisplay();

// ==========================================
// --- ДЕБАГ ПАНЕЛЬ ---
// ==========================================
document.addEventListener('keydown', (e) => {
    if (e.shiftKey && e.code === 'KeyD') {
        const panel = document.getElementById('debug-panel');
        if (panel) panel.classList.toggle('active');
    }
});

document.getElementById('debug-close')?.addEventListener('click', () => {
    document.getElementById('debug-panel').classList.remove('active');
});

window.setDebugDay = function(day) {
    debugDay = day;
    const statusEl = document.getElementById('debug-status');
    const daysNames = ['ВС', 'ПН', 'ВТ', 'СР', 'ЧТ', 'ПТ', 'СБ'];
    
    if (day === null) {
        statusEl.textContent = 'День: АВТО (Реальный)';
    } else {
        statusEl.textContent = `День: ${daysNames[day]} (Принудительно)`;
    }
    
    debugRebuild();
};

window.debugRebuild = function() {
    for (let key in localStorage) {
        if (key.includes('_playlist_day_')) {
            localStorage.removeItem(key);
        }
    }
    console.log(`[DEBUG] Пересборка эфира. День: ${debugDay !== null ? debugDay : 'АВТО'}`);
    
    if (video && !video.paused && !video.classList.contains('tv-off')) {
        currentFileIndex = 0;
        syncChannelBroadcast();
    }
};

// --- ЭКРАННЫЕ ЧАСЫ (РЕАЛЬНОЕ ВРЕМЯ) ---
const tvTimeDisplay = document.getElementById('tv-time');
function updateScreenTime() {
    if (!tvTimeDisplay) return;
    const now = new Date();
    const hrs = now.getHours().toString().padStart(2, '0');
    const mins = now.getMinutes().toString().padStart(2, '0');
    tvTimeDisplay.textContent = `${hrs}:${mins}`;
}
setInterval(updateScreenTime, 1000);
updateScreenTime();
