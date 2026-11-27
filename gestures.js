// ==========================================================
// TM-2x2 :: ЖЕСТЫ ТОЛЬКО ДЛЯ ТЕЛЕФОНА / ПЛАНШЕТА (касания)
// Мышь и компьютер этот файл не трогает.
//
//   ДВОЙНОЙ ТАП            - полный экран (ещё раз - выйти)
//   Кнопка в углу экрана   - тоже полный экран (появляется при касании)
//
//   В ПОЛНОМ ЭКРАНЕ браузер сам не умеет приближать, поэтому тут свои жесты:
//     2 пальца (щипок)     - приблизить / отдалить телевизор
//     2 пальца вместе      - двигать телевизор (можно одновременно с зумом)
//     тап 2 пальцами сразу - вернуть телевизор на место
//   Вне полного экрана работают обычные щипки браузера.
//
// Двойной тап не срабатывает на кнопках самого телевизора
// (громкость, каналы и т.д.), чтобы не мешать ими пользоваться.
// ==========================================================

// Запретить менять размер страницы на компьютере (Ctrl + колёсико, Ctrl + плюс/минус/0).
// Если на большом экране понадобится увеличить страницу - поставь false.
const BLOCK_PC_ZOOM = true;

(function () {
    if (BLOCK_PC_ZOOM) {
        document.addEventListener('wheel', function (e) {
            if (e.ctrlKey) e.preventDefault();
        }, { passive: false });
        document.addEventListener('keydown', function (e) {
            if ((e.ctrlKey || e.metaKey) &&
                ['+', '-', '=', '_', '0', 'Add', 'Subtract'].indexOf(e.key) !== -1) {
                e.preventDefault();
            }
        });
    }

    const tvSet = document.querySelector('.tv-set');
    if (!tvSet) return;

    const MIN_SCALE = 0.5;
    const MAX_SCALE = 8;
    const MOVE_THRESHOLD = 8;     // px: меньше - это тап, больше - перетаскивание
    const DOUBLE_TAP_MS = 350;    // максимальная пауза между двумя тапами
    const DOUBLE_TAP_DIST = 40;   // px: насколько близко должны быть два тапа

    // ---------- Положение и масштаб телевизора (свои жесты) ----------
    let scale = 1, tx = 0, ty = 0;

    function applyView() {
        if (scale === 1 && tx === 0 && ty === 0) {
            tvSet.style.transform = '';
        } else {
            tvSet.style.transform = 'translate(' + tx + 'px, ' + ty + 'px) scale(' + scale + ')';
        }
    }
    function resetView() {
        scale = 1; tx = 0; ty = 0;
        applyView();
    }

    // Центр телевизора без учёта нашего сдвига (масштаб идёт от центра)
    function baseCenter() {
        const r = tvSet.getBoundingClientRect();
        return { x: r.left + r.width / 2 - tx, y: r.top + r.height / 2 - ty };
    }

    // Приблизить в k раз вокруг точки (fx, fy) и сдвинуть на (panX, panY)
    function zoomAt(fx, fy, k, panX, panY) {
        const newScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale * k));
        k = newScale / scale;
        const c = baseCenter();
        const vx = fx - (c.x + tx);
        const vy = fy - (c.y + ty);
        tx += (1 - k) * vx + panX;
        ty += (1 - k) * vy + panY;
        scale = newScale;
        applyView();
    }

    // ---------- Полный экран ----------
    function telegramApp() {
        const tg = window.Telegram && window.Telegram.WebApp;
        if (tg && tg.platform && tg.platform !== 'unknown' &&
            typeof tg.requestFullscreen === 'function' &&
            typeof tg.isVersionAtLeast === 'function' && tg.isVersionAtLeast('8.0')) {
            return tg;
        }
        return null;
    }

    function inFullscreen() {
        const tg = telegramApp();
        if (tg) return !!tg.isFullscreen;
        return !!(document.fullscreenElement || document.webkitFullscreenElement);
    }

    // Нужны ли наши жесты (браузерный зум в полном экране и в Telegram не работает)
    function customGesturesActive() {
        return telegramApp() !== null || inFullscreen();
    }

    // Небольшая подсказка внизу экрана (если полный экран не получился)
    function showToast(text) {
        let el = document.getElementById('fs-toast');
        if (!el) {
            el = document.createElement('div');
            el.id = 'fs-toast';
            el.style.cssText =
                'position:fixed;left:50%;bottom:70px;transform:translateX(-50%);max-width:80vw;' +
                'background:rgba(0,0,0,0.88);color:#fff;font:14px sans-serif;text-align:center;' +
                'padding:10px 14px;border-radius:8px;z-index:9500;pointer-events:none;' +
                'opacity:0;transition:opacity 0.3s;';
            document.body.appendChild(el);
        }
        el.textContent = text;
        el.style.opacity = '1';
        clearTimeout(el._hideTimer);
        el._hideTimer = setTimeout(function () { el.style.opacity = '0'; }, 4500);
    }

    let lastToggle = 0;
    function toggleFullscreen() {
        const now = performance.now();
        if (now - lastToggle < 600) return;   // защита от двойного срабатывания
        lastToggle = now;
        try {
            const tg = telegramApp();
            if (tg) {
                if (tg.isFullscreen) tg.exitFullscreen(); else tg.requestFullscreen();
                return;
            }
            const el = document.documentElement;
            if (document.fullscreenElement || document.webkitFullscreenElement) {
                const exit = document.exitFullscreen || document.webkitExitFullscreen;
                if (exit) {
                    const r = exit.call(document);
                    if (r && r.catch) r.catch(function () {});
                }
                return;
            }
            const req = el.requestFullscreen || el.webkitRequestFullscreen;
            if (!req) {
                showToast('Этот браузер не умеет полный экран. Открой сайт в Chrome или добавь его на главный экран.');
                return;
            }
            const result = req.call(el);
            if (result && result.catch) {
                result.catch(function () {
                    showToast('Браузер не разрешил полный экран. Попробуй открыть сайт в Chrome.');
                });
            }
        } catch (e) {
            showToast('Не удалось включить полный экран.');
        }
    }

    // ---------- Режим жестов: наши (в полном экране) или родные браузерные ----------
    let lastMode = null;
    function syncMode() {
        const custom = customGesturesActive();
        const ta = custom ? 'none' : 'manipulation';
        document.documentElement.style.touchAction = ta;
        document.body.style.touchAction = ta;
        if (lastMode !== null && lastMode !== custom) resetView();   // при смене режима - на место
        lastMode = custom;
    }
    document.addEventListener('fullscreenchange', syncMode);
    document.addEventListener('webkitfullscreenchange', syncMode);
    (function () {
        const tg = telegramApp();
        if (tg && typeof tg.onEvent === 'function') tg.onEvent('fullscreenChanged', syncMode);
    })();
    setInterval(syncMode, 500);
    syncMode();

    // ---------- Отслеживание пальцев (мышь игнорируем) ----------
    const pointers = new Map();   // id -> {x, y, sx, sy}
    let maxTravel = 0;            // как далеко любой палец ушёл от места касания
    let maxPointers = 0;          // сколько пальцев было одновременно
    let gestureStart = 0;
    let downTarget = null;        // на чём началось касание
    let pinchPrev = null;         // прошлое состояние щипка
    let lastTap = { t: 0, x: 0, y: 0 };
    let lastTouchTime = 0;
    let suppressClick = false;

    function ignoredArea(e) {
        return e.target && e.target.closest && e.target.closest('#debug-panel, #fs-btn');
    }
    function onTvButton(target) {
        return target && target.closest && target.closest('.tv-btn');
    }

    document.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse') return;
        lastTouchTime = performance.now();
        if (ignoredArea(e)) return;

        pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
        if (pointers.size === 1) {
            maxTravel = 0;
            maxPointers = 1;
            gestureStart = performance.now();
            downTarget = e.target;
        } else {
            maxPointers = Math.max(maxPointers, pointers.size);
        }
        if (pointers.size === 2) {
            const pts = Array.from(pointers.values());
            pinchPrev = {
                fx: (pts[0].x + pts[1].x) / 2,
                fy: (pts[0].y + pts[1].y) / 2,
                dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1
            };
        }
    });

    document.addEventListener('pointermove', function (e) {
        const p = pointers.get(e.pointerId);
        if (!p) return;
        p.x = e.clientX; p.y = e.clientY;

        const travel = Math.hypot(p.x - p.sx, p.y - p.sy);
        if (travel > maxTravel) maxTravel = travel;

        // Вне полного экрана зум и перетаскивание делает сам браузер
        if (!customGesturesActive()) return;

        // Один палец ничего не двигает (чтобы не мешать нажимать кнопки).
        // Двумя пальцами: щипок = зум, движение обоих пальцев вместе = перемещение.
        if (pointers.size >= 2 && pinchPrev) {
            const pts = Array.from(pointers.values());
            const fx = (pts[0].x + pts[1].x) / 2;
            const fy = (pts[0].y + pts[1].y) / 2;
            const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
            zoomAt(pinchPrev.fx, pinchPrev.fy, dist / pinchPrev.dist, fx - pinchPrev.fx, fy - pinchPrev.fy);
            pinchPrev = { fx: fx, fy: fy, dist: dist };
        }
    });

    function endPointer(e) {
        if (!pointers.has(e.pointerId)) return;
        pointers.delete(e.pointerId);
        pinchPrev = null;
        if (pointers.size > 0) return;

        const moved = maxTravel > MOVE_THRESHOLD;
        const duration = performance.now() - gestureStart;

        if (e.type === 'pointerup' && !moved) {
            if (maxPointers >= 2) {
                // тап двумя пальцами = вернуть телевизор на место (в полном экране)
                if (duration < 350 && customGesturesActive()) resetView();
            } else if (!onTvButton(downTarget)) {
                // двойной тап = полный экран
                const now = performance.now();
                const close = Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < DOUBLE_TAP_DIST;
                if (now - lastTap.t < DOUBLE_TAP_MS && close) {
                    lastTap.t = 0;
                    toggleFullscreen();
                } else {
                    lastTap = { t: now, x: e.clientX, y: e.clientY };
                }
            }
        }

        // Если это было перетаскивание, а не тап - не даём ему нажать кнопку
        if (moved) {
            suppressClick = true;
            setTimeout(function () { suppressClick = false; }, 100);
        }
    }
    document.addEventListener('pointerup', endPointer);
    document.addEventListener('pointercancel', endPointer);

    document.addEventListener('click', function (e) {
        if (suppressClick) {
            e.stopPropagation();
            e.preventDefault();
        }
    }, true);

    // ---------- Запасной вариант двойного тапа: dblclick (только после касания, не от мыши) ----------
    document.addEventListener('dblclick', function (e) {
        if (performance.now() - lastTouchTime > 1500) return;   // это была мышь - игнорируем
        if (ignoredArea(e) || onTvButton(e.target)) return;
        toggleFullscreen();
    });

    // ---------- Кнопка полного экрана (только на сенсорных устройствах) ----------
    const fsStyle = document.createElement('style');
    fsStyle.textContent =
        '#fs-btn{position:fixed;right:calc(10px + env(safe-area-inset-right,0px));' +
        'bottom:calc(10px + env(safe-area-inset-bottom,0px));width:44px;height:44px;padding:0;' +
        'display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,0.55);' +
        'border:1px solid rgba(255,255,255,0.35);border-radius:10px;cursor:pointer;z-index:9000;' +
        'opacity:0.7;transition:opacity 0.4s;touch-action:manipulation;}' +
        '#fs-btn.idle{opacity:0;pointer-events:none;}' +
        '@media (hover: hover) and (pointer: fine){#fs-btn{display:none;}}';
    document.head.appendChild(fsStyle);

    const fsBtn = document.createElement('button');
    fsBtn.id = 'fs-btn';
    fsBtn.type = 'button';
    fsBtn.title = 'Полный экран';
    fsBtn.setAttribute('aria-label', 'Полный экран');
    fsBtn.innerHTML =
        '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#ffffff" ' +
        'stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
    fsBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        toggleFullscreen();
    });
    document.body.appendChild(fsBtn);

    let fsBtnTimer;
    function wakeFsBtn(e) {
        if (e && e.pointerType === 'mouse') return;   // от мыши кнопку не показываем
        fsBtn.classList.remove('idle');
        clearTimeout(fsBtnTimer);
        fsBtnTimer = setTimeout(function () { fsBtn.classList.add('idle'); }, 3500);
    }
    document.addEventListener('pointerdown', wakeFsBtn, { passive: true });
    document.addEventListener('pointermove', wakeFsBtn, { passive: true });
    wakeFsBtn();

    // ---------- Кнопка сброса вида в дебаг-панели (Shift + D) ----------
    const content = document.querySelector('#debug-panel .debug-content');
    if (content) {
        const group = document.createElement('div');
        group.className = 'debug-group';
        const title = document.createElement('label');
        title.textContent = 'ВИД (ЗУМ / ПОЛОЖЕНИЕ):';
        const btn = document.createElement('button');
        btn.textContent = 'ВЕРНУТЬ ТЕЛЕВИЗОР НА МЕСТО';
        btn.addEventListener('click', resetView);
        group.appendChild(title);
        group.appendChild(btn);
        content.appendChild(group);
    }
})();
