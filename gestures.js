// ==========================================================
// TM-2x2 :: ДВОЙНОЙ ТАП = ПОЛНЫЙ ЭКРАН (+ зум мышью на компьютере)
//
//   Телефон / планшет:
//     щипок двумя пальцами и перетаскивание - родные, делает сам браузер
//     ДВОЙНОЙ ТАП - полный экран (ещё раз - выйти)
//
//   Компьютер:
//     колёсико мыши - зум, перетаскивание мышью - двигать,
//     двойной клик - полный экран, средняя кнопка мыши - сброс.
//
// Двойной тап не срабатывает на кнопках самого телевизора
// (громкость, каналы и т.д.), чтобы не мешать ими пользоваться.
// ==========================================================

(function () {
    const tvSet = document.querySelector('.tv-set');
    if (!tvSet) return;

    const MIN_SCALE = 0.3;
    const MAX_SCALE = 8;
    const MOVE_THRESHOLD = 8;     // px: меньше - это тап, больше - перетаскивание
    const DOUBLE_TAP_MS = 350;    // максимальная пауза между двумя тапами
    const DOUBLE_TAP_DIST = 40;   // px: насколько близко должны быть два тапа

    // ---------- Положение и масштаб телевизора ----------
    let scale = 1, tx = 0, ty = 0;

    function applyView() {
        tvSet.style.transform = 'translate(' + tx + 'px, ' + ty + 'px) scale(' + scale + ')';
    }
    function resetView() {
        scale = 1; tx = 0; ty = 0;
        applyView();
    }

    // Центр телевизора без учёта нашего сдвига (масштаб идёт от центра, поэтому центр не уезжает)
    function baseCenter() {
        const r = tvSet.getBoundingClientRect();
        return { x: r.left + r.width / 2 - tx, y: r.top + r.height / 2 - ty };
    }

    // Приблизить на коэффициент k вокруг точки (fx, fy) и сдвинуть на (panX, panY)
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

    function toggleFullscreen() {
        try {
            const tg = telegramApp();
            if (tg) {
                if (tg.isFullscreen) tg.exitFullscreen(); else tg.requestFullscreen();
                return;
            }
            const el = document.documentElement;
            const inFs = document.fullscreenElement || document.webkitFullscreenElement;
            let result;
            if (inFs) {
                const exit = document.exitFullscreen || document.webkitExitFullscreen;
                if (exit) result = exit.call(document);
            } else {
                const req = el.requestFullscreen || el.webkitRequestFullscreen;
                if (req) result = req.call(el);
            }
            if (result && result.catch) result.catch(function () {});
        } catch (e) {}
    }

    // ---------- Отслеживание пальцев / мыши ----------
    const pointers = new Map();   // id -> {x, y, sx, sy}
    let maxTravel = 0;            // как далеко любой палец ушёл от места касания
    let maxPointers = 0;          // сколько пальцев было одновременно
    let gestureStart = 0;
    let downTarget = null;        // на чём началось касание
    let pinchPrev = null;         // прошлое состояние щипка
    let lastTap = { t: 0, x: 0, y: 0 };
    let suppressClick = false;

    function inDebugPanel(e) {
        return e.target && e.target.closest && e.target.closest('#debug-panel');
    }
    function onTvButton(target) {
        return target && target.closest && target.closest('.tv-btn');
    }

    document.addEventListener('pointerdown', function (e) {
        if (inDebugPanel(e)) return;
        if (e.pointerType === 'mouse' && e.button === 1) { // средняя кнопка мыши = сброс
            e.preventDefault();
            resetView();
            return;
        }
        if (e.pointerType === 'mouse' && e.button !== 0) return;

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
        const prevX = p.x, prevY = p.y;
        p.x = e.clientX; p.y = e.clientY;

        const travel = Math.hypot(p.x - p.sx, p.y - p.sy);
        if (travel > maxTravel) maxTravel = travel;

        // Пальцы на экране: зум и перетаскивание делает браузер сам, мы только считаем тапы
        if (e.pointerType === 'touch') return;

        if (pointers.size === 1) {
            // Один палец: двигаем телевизор (но не если начали с кнопки телевизора)
            if (maxTravel > MOVE_THRESHOLD && !onTvButton(downTarget)) {
                tx += p.x - prevX;
                ty += p.y - prevY;
                applyView();
            }
        } else if (pointers.size >= 2 && pinchPrev) {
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
                // тап двумя пальцами - ничего не делаем (родной жест браузера)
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

    // ---------- Колёсико мыши = зум (для компьютера) ----------
    document.addEventListener('wheel', function (e) {
        if (inDebugPanel(e)) return;
        e.preventDefault();
        const delta = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
        zoomAt(e.clientX, e.clientY, Math.exp(-delta * 0.0015), 0, 0);
    }, { passive: false });

    // ---------- Кнопка сброса в дебаг-панели (Shift + D) ----------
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
