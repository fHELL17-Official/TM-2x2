/* ============================================================
   РЕЖИМ ТЕХОБСЛУЖИВАНИЯ
   Настройки — в mode.json (правится прямо на GitHub):
     maintenance  — true = заглушка, false = обычный эфир
     image        — картинка заглушки
     autoReload   — true = сами перезагрузить страницу, когда
                    техобслуживание выключат
     checkSeconds — как часто проверять mode.json (сек)
   Пока идёт техобслуживание, работают только щелчки кнопок.
   ============================================================ */
(function () {
    'use strict';

    const DEFAULTS = {
        maintenance: false,
        image: 'assets/img/maintenance.png',
        autoReload: true,
        checkSeconds: 60
    };

    let cfg = Object.assign({}, DEFAULTS);
    let active = false;   // заглушка на экране
    let ready = false;    // обслуживание кончилось, ждём клика (если autoReload = false)
    let overlay = null;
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

    function buildOverlay() {
        if (overlay) return;

        overlay = document.createElement('div');
        overlay.className = 'maintenance-overlay';
        overlay.setAttribute('role', 'alert');
        overlay.setAttribute('aria-label', 'Техническое обслуживание');

        img = document.createElement('img');
        img.className = 'maintenance-frame';
        img.alt = 'TM-2x2 — техническое обслуживание';
        img.draggable = false;

        hint = document.createElement('div');
        hint.className = 'maintenance-hint';

        overlay.appendChild(img);
        overlay.appendChild(hint);
        document.body.appendChild(overlay);

        overlay.addEventListener('click', function () {
            playClick();
            if (ready) location.reload();
        });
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
