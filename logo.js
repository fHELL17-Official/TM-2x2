// ==========================================================
// TM-2x2 :: ЛОГОТИП КАНАЛА + ЭКРАННЫЕ ЧАСЫ + ПАНЕЛЬ НАСТРОЙКИ
// Открыть панель: Shift + D  (внизу будут разделы "ЛОГОТИП" и "ЧАСЫ")
// ==========================================================

// Путь к картинке логотипа (положи сюда свой файл, если хочешь другой)
const LOGO_SRC = 'assets/img/logo_2x2.png';

// На каких каналах показывать логотип и часы (с белой полоской).
// [1] = только на 1 канале (2x2). Чтобы показывать ещё и на канале 3: [1, 3]
const OVERLAY_CHANNELS = [1];

// СТАНДАРТНЫЕ НАСТРОЙКИ ЛОГОТИПА.
// Когда подберёшь идеальные значения в панели, нажми
// "СКОПИРОВАТЬ НАСТРОЙКИ" и вставь сюда вместо этого блока.
const LOGO_DEFAULTS = {
    visible: 1,      // 1 = лого показано, 0 = скрыто
    right: 17,       // отступ справа, % ширины телевизора
    bottom: 14,      // отступ снизу, % высоты телевизора
    width: 4.5,      // размер лого, % ширины телевизора
    opacity: 100,    // прозрачность лого, %
    maskOn: 1,       // 1 = чёрная подложка под лого (закрывает старый логотип в видео)
    maskPad: 10,     // насколько подложка больше лого, %
    maskOpacity: 90  // плотность подложки, %
};

// СТАНДАРТНЫЕ НАСТРОЙКИ ЧАСОВ (время берётся с компьютера, где открыт сайт).
const CLOCK_DEFAULTS = {
    visible: 1,      // 1 = часы показаны, 0 = скрыты
    top: 15,         // отступ сверху, % высоты телевизора
    left: 49,        // положение по горизонтали (центр часов), % ширины телевизора
    size: 2,         // размер цифр, % ширины телевизора
    opacity: 80,     // прозрачность, %
    lineOn: 1,       // 1 = белая полоска над часами, 0 = без неё
    lineH: 0.12,     // толщина полоски (в долях размера цифр)
    lineGap: 0.15,   // расстояние от полоски до цифр (в долях размера цифр)
    lineW: 100       // длина полоски, % от ширины цифр
};

(function () {
    const tvSet = document.querySelector('.tv-set');
    let cssInjected = false;

    function injectCss() {
        if (cssInjected) return;
        cssInjected = true;
        const css = document.createElement('style');
        css.textContent =
            '.debug-panel { max-height: 94vh; overflow-y: auto; }' +
            '.tune-group { border-top: 1px solid #00f3ff; padding-top: 8px; }' +
            '.tune-group .tune-row { display: flex; flex-direction: column; gap: 2px; margin-bottom: 6px; }' +
            '.tune-group .tune-ctrl { display: flex; align-items: center; gap: 4px; }' +
            '.tune-group input[type=range] { flex: 1; min-width: 0; }' +
            '.tune-group .tune-val { width: 42px; text-align: right; }' +
            '.tune-group label.tune-check { display: flex; align-items: center; gap: 6px; cursor: pointer; }';
        document.head.appendChild(css);
    }

    // Универсальная панель настройки: ползунки, кнопки -/+, галочки, сброс, копирование
    function setupTuner(cfg) {
        // Стандартные + то, что сохранено в этом браузере
        const s = Object.assign({}, cfg.defaults);
        try {
            Object.assign(s, JSON.parse(localStorage.getItem(cfg.storageKey) || '{}'));
        } catch (e) {}

        function save() {
            try { localStorage.setItem(cfg.storageKey, JSON.stringify(s)); } catch (e) {}
        }
        function reapply() { cfg.apply(s); }
        function change() { reapply(); save(); }

        const refreshers = [];
        const content = document.querySelector('#debug-panel .debug-content');

        if (content) {
            injectCss();

            const group = document.createElement('div');
            group.className = 'debug-group tune-group';

            const title = document.createElement('label');
            title.textContent = cfg.title;
            group.appendChild(title);

            // Галочки
            cfg.checks.forEach(function (c) {
                const lab = document.createElement('label');
                lab.className = 'tune-check';
                const cb = document.createElement('input');
                cb.type = 'checkbox';
                cb.checked = !!s[c.key];
                cb.addEventListener('change', function () {
                    s[c.key] = cb.checked ? 1 : 0;
                    change();
                });
                lab.appendChild(cb);
                lab.appendChild(document.createTextNode(c.label));
                group.appendChild(lab);
                refreshers.push(function () { cb.checked = !!s[c.key]; });
            });

            // Ползунки с кнопками - и +
            cfg.params.forEach(function (p) {
                const row = document.createElement('div');
                row.className = 'tune-row';

                const name = document.createElement('span');
                name.textContent = p.label;

                const ctrl = document.createElement('div');
                ctrl.className = 'tune-ctrl';

                const minus = document.createElement('button');
                minus.textContent = '−';
                const plus = document.createElement('button');
                plus.textContent = '+';

                const range = document.createElement('input');
                range.type = 'range';
                range.min = p.min; range.max = p.max; range.step = p.step;

                const val = document.createElement('span');
                val.className = 'tune-val';

                function refresh() {
                    range.value = s[p.key];
                    val.textContent = s[p.key];
                }
                function setValue(v) {
                    v = Math.min(p.max, Math.max(p.min, v));
                    s[p.key] = Math.round(v * 100) / 100;
                    refresh();
                    change();
                }

                range.addEventListener('input', function () { setValue(parseFloat(range.value)); });
                minus.addEventListener('click', function () { setValue(s[p.key] - p.step); });
                plus.addEventListener('click', function () { setValue(s[p.key] + p.step); });

                ctrl.appendChild(minus);
                ctrl.appendChild(range);
                ctrl.appendChild(plus);
                ctrl.appendChild(val);
                row.appendChild(name);
                row.appendChild(ctrl);
                group.appendChild(row);

                refreshers.push(refresh);
                refresh();
            });

            const status = document.createElement('div');
            status.style.fontSize = '12px';

            const copyBtn = document.createElement('button');
            copyBtn.textContent = 'СКОПИРОВАТЬ НАСТРОЙКИ';
            copyBtn.addEventListener('click', function () {
                const text = 'const ' + cfg.copyName + ' = ' + JSON.stringify(s, null, 4) + ';';
                if (navigator.clipboard && navigator.clipboard.writeText) {
                    navigator.clipboard.writeText(text).then(
                        function () { status.textContent = 'Скопировано! Вставь в logo.js'; },
                        function () { window.prompt('Скопируй (Ctrl+C):', text); }
                    );
                } else {
                    window.prompt('Скопируй (Ctrl+C):', text);
                }
            });

            const resetBtn = document.createElement('button');
            resetBtn.textContent = 'СБРОСИТЬ К СТАНДАРТУ';
            resetBtn.className = 'btn-danger';
            resetBtn.addEventListener('click', function () {
                Object.keys(cfg.defaults).forEach(function (k) { s[k] = cfg.defaults[k]; });
                refreshers.forEach(function (fn) { fn(); });
                change();
                status.textContent = 'Сброшено';
            });

            group.appendChild(copyBtn);
            group.appendChild(resetBtn);
            group.appendChild(status);
            content.appendChild(group);
        }

        reapply();
        return { reapply: reapply };
    }

    // ---------- ЛОГОТИП ----------
    const logoOverlay = document.getElementById('logo-overlay');
    if (logoOverlay) {
        const img = logoOverlay.querySelector('.channel-logo');
        const mask = logoOverlay.querySelector('.logo-mask');
        img.src = LOGO_SRC;

        setupTuner({
            title: 'ЛОГОТИП:',
            storageKey: 'tm2x2_logo_settings_v1',
            defaults: LOGO_DEFAULTS,
            copyName: 'LOGO_DEFAULTS',
            checks: [
                { key: 'visible', label: 'Показывать логотип' },
                { key: 'maskOn',  label: 'Чёрная подложка под лого' }
            ],
            params: [
                { key: 'right',       label: 'Отступ справа %',       min: 0, max: 50,  step: 0.1 },
                { key: 'bottom',      label: 'Отступ снизу %',        min: 0, max: 60,  step: 0.1 },
                { key: 'width',       label: 'Размер лого %',         min: 1, max: 30,  step: 0.1 },
                { key: 'opacity',     label: 'Прозрачность лого %',   min: 0, max: 100, step: 1 },
                { key: 'maskPad',     label: 'Подложка: размер %',    min: 0, max: 150, step: 1 },
                { key: 'maskOpacity', label: 'Подложка: плотность %', min: 0, max: 100, step: 1 }
            ],
            apply: function (s) {
                logoOverlay.style.display = s.visible ? '' : 'none';
                logoOverlay.style.right = s.right + '%';
                logoOverlay.style.bottom = s.bottom + '%';
                logoOverlay.style.width = s.width + '%';

                img.style.width = '100%';
                img.style.opacity = s.opacity / 100;

                mask.style.display = s.maskOn ? '' : 'none';
                mask.style.top = mask.style.left = mask.style.right = mask.style.bottom = (-s.maskPad) + '%';
                mask.style.width = 'auto';
                mask.style.height = 'auto';
                mask.style.background = 'rgba(0, 0, 0, ' + (s.maskOpacity / 100) + ')';
            }
        });
    }

    // ---------- ЭКРАННЫЕ ЧАСЫ ----------
    // Сами цифры обновляет app.js (функция updateScreenTime) - время берётся с компьютера.
    const timeEl = document.getElementById('tv-time');
    if (timeEl) {
        const clock = setupTuner({
            title: 'ЧАСЫ:',
            storageKey: 'tm2x2_clock_settings_v1',
            defaults: CLOCK_DEFAULTS,
            copyName: 'CLOCK_DEFAULTS',
            checks: [
                { key: 'visible', label: 'Показывать часы' },
                { key: 'lineOn',  label: 'Белая полоска над часами' }
            ],
            params: [
                { key: 'top',     label: 'Отступ сверху %',    min: 0,   max: 60,  step: 0.1 },
                { key: 'left',    label: 'По горизонтали %',   min: 0,   max: 100, step: 0.1 },
                { key: 'size',    label: 'Размер цифр %',      min: 0.5, max: 8,   step: 0.1 },
                { key: 'opacity', label: 'Прозрачность %',     min: 0,   max: 100, step: 1 },
                { key: 'lineH',   label: 'Полоска: толщина',   min: 0.02, max: 0.5, step: 0.01 },
                { key: 'lineGap', label: 'Полоска: отступ до цифр', min: 0, max: 1, step: 0.01 },
                { key: 'lineW',   label: 'Полоска: длина %',   min: 50,  max: 200, step: 1 }
            ],
            apply: function (s) {
                timeEl.style.display = s.visible ? '' : 'none';
                timeEl.style.top = s.top + '%';
                timeEl.style.left = s.left + '%';
                // размер считаем от ширины телевизора, чтобы часы масштабировались вместе с ним
                const tvWidth = tvSet ? tvSet.offsetWidth : 1000;
                timeEl.style.fontSize = (tvWidth * s.size / 100) + 'px';
                timeEl.style.setProperty('--clock-opacity', s.opacity / 100);
                timeEl.classList.toggle('no-line', !s.lineOn);
                timeEl.style.setProperty('--clock-line-h', s.lineH + 'em');
                timeEl.style.setProperty('--clock-line-gap', s.lineGap + 'em');
                timeEl.style.setProperty('--clock-line-ratio', s.lineW / 100);
            }
        });
        window.addEventListener('resize', clock.reapply);
    }

    // ---------- ЛОГО И ЧАСЫ ТОЛЬКО НА НУЖНЫХ КАНАЛАХ ----------
    // Прячем слой с логотипом и часами, когда включён канал не из списка OVERLAY_CHANNELS.
    // Номер канала (CH 02 и т.п.) это не касается - он показывается на всех каналах.
    const overlayLayer = document.querySelector('.fx-wrap-logo');
    function updateChannelOverlays() {
        if (!overlayLayer) return;
        let show = true;
        try {
            show = OVERLAY_CHANNELS.indexOf(channels[currentChannel].id) !== -1 && currentMode !== 'VCR';   // на входе AV логотипа и часов нет
        } catch (e) {}
        overlayLayer.style.visibility = show ? '' : 'hidden';
    }
    setInterval(updateChannelOverlays, 50);
    updateChannelOverlays();
})();
