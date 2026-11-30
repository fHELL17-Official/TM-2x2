// ==========================================================
// TM-2x2 :: БЕЛЫЙ ШУМ (рисуется кодом, ничего не нужно загружать)
//
// Холст #static-video лежит поверх видео. Им управляет app.js:
// он добавляет класс "show" при переключении канала, при включении
// телевизора и когда видео долго грузится - и тогда на экране шум,
// а не чёрный экран. Когда видео готово, шум убирается.
// ==========================================================

(function () {
    const canvas = document.getElementById('static-video');
    if (!canvas || !canvas.getContext) return;

    // Видео теперь два (второе тихо грузит следующую серию),
    // поэтому активный кинескоп ищем по классу, а не по ID.
    function getActiveVideo() {
        return document.querySelector('.tv-screen.active');
    }

    const W = 192, H = 144;           // маленький холст, растягивается на весь экран
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(W, H);
    const buf = new Uint32Array(img.data.buffer);
    const FRAME_MS = 45;              // ~22 кадра в секунду
    let last = 0;

    function drawFrame(t) {
        requestAnimationFrame(drawFrame);
        if (!canvas.classList.contains('show')) return;   // рисуем только когда шум нужен
        if (t - last < FRAME_MS) return;
        last = t;

        for (let y = 0; y < H; y++) {
            const gain = 0.55 + Math.random() * 0.6;      // у каждой строки своя яркость
            const row = y * W;
            for (let x = 0; x < W; x++) {
                let v = (Math.random() * 256 * gain) | 0;
                if (v > 255) v = 255;
                buf[row + x] = 0xFF000000 | (v << 16) | (v << 8) | v;
            }
        }
        ctx.putImageData(img, 0, 0);
    }
    requestAnimationFrame(drawFrame);

    // Страховка: если шум "залип", а видео уже нормально играет - убираем его.
    // Если телевизор выключен - шума тоже быть не должно.
    setInterval(function () {
        const video = getActiveVideo();
        if (!video || !canvas.classList.contains('show')) return;
        if (canvas.dataset.hold) return;   // идёт переключение на AV - шум держит app.js
        const tvOff = video.classList.contains('tv-off');
        const videoReady = !video.paused && video.readyState >= 3 && video.style.opacity !== '0';
        if (tvOff || videoReady) canvas.classList.remove('show');
    }, 700);
})();
