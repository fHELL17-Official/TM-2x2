/* ============================================================
   РЕЖИМ ТЕХОБСЛУЖИВАНИЯ
   Настройки — в mode.json (правится прямо на GitHub):
     maintenance  — true = заглушка, false = обычный эфир
     image        — картинка заглушки
     autoReload   — true = сами перезагрузить страницу, когда
                    техобслуживание выключат
     checkSeconds — как часто проверять mode.json (сек)
   Щелчки работают только по кнопкам на корпусе телевизора.
   ============================================================ */
(function () {
    'use strict';

    const DEFAULTS = {
        maintenance: false,
        image: 'assets/img/maintenance.png',
        autoReload: true,
        checkSeconds: 60
    };

    // Кнопки на корпусе телевизора (координаты в % от картинки 1080x1080)
    const BUTTONS = [
        { label: 'POWER',    left: 31.48, width: 2.18 },
        { label: 'VOL -',    left: 33.66, width: 1.94 },
        { label: 'VOL +',    left: 35.60, width: 1.85 },
        { label: 'CH -',     left: 37.45, width: 1.90 },
        { label: 'CH +',     left: 39.35, width: 2.69 },
        { label: 'ACTION',   left: 42.04, width: 2.73 },
        { label: 'TV/VIDEO', left: 44.77, width: 2.27 }
    ];
    const BUTTONS_TOP = 63.5;
    const BUTTONS_HEIGHT = 6.0;

    let cfg = Object.assign({}, DEFAULTS);
    let active = false;   // заглушка на экране
    let ready = false;    // обслуживание кончилось, ждём клика (если autoReload = false)
    let overlay = null;
    let stage = null;
    let img = null;
    let hint = null;
    let clickAudio = null;
    let timer = null;

    function playClick() {
        try {
            if (!clickAudio) {
                clickAudio = new Audio('assets/audio/click.mp3');
                clickAudio.preload = 'auto';
            }
            const sound = clickAudio.cloneNode();
            sound.volume = 0.5;
            sound.play().catch(function () {});
        } catch (e) {}
    }

    function layoutStage() {
        if (!stage || !img) return;
        const maxW = Math.min(window.innerWidth * 0.95, 1000);
        const maxH = window.innerHeight * 0.98;
        const ratio = (img.naturalWidth || 1) / (img.naturalHeight || 1);
        let w = maxW;
        let h = w / ratio;
        if (h > maxH) {
            h = maxH;
            w = h * ratio;
        }
        stage.style.width = Math.round(w) + 'px';
        stage.style.height = Math.round(h) + 'px';
    }

    function buildOverlay() {
        if (overlay) return;

        overlay = document.createElement('div');
        overlay.className = 'maintenance-overlay';
        overlay.setAttribute('role', 'alert');
        overlay.setAttribute('aria-label', 'Техническое обслуживание');

        stage = document.createElement('div');
        stage.className = 'maintenance-stage';

        img = document.createElement('img');
        img.className = 'maintenance-frame';
        img.alt = 'TM-2x2 — техническое обслуживание';
        img.draggable = false;
        img.addEventListener('load', layoutStage);
        stage.appendChild(img);

        BUTTONS.forEach(function (b) {
            const hit = document.createElement('button');
            hit.type = 'button';
            hit.className = 'maintenance-hit';
            hit.setAttribute('aria-label', b.label);
            hit.title = b.label;
            hit.style.left = b.left + '%';
            hit.style.top = BUTTONS_TOP + '%';
            hit.style.width = b.width + '%';
            hit.style.height = BUTTONS_HEIGHT + '%';
            hit.addEventListener('click', function (e) {
                e.stopPropagation();
                if (ready) {
                    location.reload();
                    return;
                }
                playClick();
            });
            stage.appendChild(hit);
        });

        hint = document.createElement('div');
        hint.className = 'maintenance-hint';

        overlay.appendChild(stage);
        overlay.appendChild(hint);
        document.body.appendChild(overlay);

        // Клик мимо кнопок: пока идёт обслуживание — тишина,
        // после него — вернуться в эфир.
        overlay.addEventListener('click', function () {
            if (ready) location.reload();
        });

        window.addEventListener('resize', layoutStage);
    }

    function stopPlayback() {
        const videos = document.querySelectorAll('video');
        for (let i = 0; i < videos.length; i++) {
            try {
                videos[i].pause();
                videos[i].muted = true;
                videos[i].classList.add('tv-off');
            } catch (e) {}
        }
    }

    function enter() {
        if (active) return;
        buildOverlay();
        active = true;
        ready = false;
        img.src = cfg.image || DEFAULTS.image;
        overlay.classList.remove('ready');
        hint.textContent = '';
        document.body.classList.add('maintenance-on');
        overlay.classList.add('show');
        stopPlayback();
        layoutStage();
    }

    function leave() {
        active = false;
        if (cfg.autoReload !== false) {
            location.reload();
            return;
        }
        ready = true;
        overlay.classList.add('ready');
        hint.textContent = 'Эфир снова в сети — нажмите, чтобы вернуться';
    }

    function apply() {
        if (cfg.maintenance) enter();
        else if (active) leave();
    }

    function loadConfig() {
        return fetch('mode.json?t=' + Date.now(), { cache: 'no-store' })
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (json) {
                if (json && typeof json === 'object') {
                    cfg = Object.assign({}, DEFAULTS, json);
                    const sec = parseInt(cfg.checkSeconds, 10);
                    cfg.checkSeconds = isFinite(sec) && sec >= 10 ? sec : DEFAULTS.checkSeconds;
                }
            })
            .catch(function () {});
    }

    function schedule() {
        if (timer) clearTimeout(timer);
        timer = setTimeout(function () {
            const was = !!cfg.maintenance;
            loadConfig().then(function () {
                if (!!cfg.maintenance !== was) apply();
                schedule();
            });
        }, cfg.checkSeconds * 1000);
    }

    loadConfig().then(function () {
        apply();
        schedule();
    });
})();
