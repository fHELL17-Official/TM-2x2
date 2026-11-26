// ==========================================================
// TM-2x2 :: РАСПИСАНИЕ ЭФИРА
// ==========================================================
//
// КАК ЧИТАТЬ ЭТОТ ФАЙЛ
// Эфир каждого дня собирается из "кирпичиков", которые идут
// строго сверху вниз, один за другим:
//
//   next()            - бампер "Далее" (заставка перед шоу)
//   series('ключ', N) - N серий подряд по порядку (ключ из media.js -> groups)
//   commercials(N)    - бампер "Реклама" + N случайных роликов рекламы
//   fun(N)            - N фан-перебивок (по умолчанию 1)
//
// Пример: day( next(), series('simpsons', 3), commercials(2) )
// значит: Далее -> 3 серии Симпсонов -> бампер рекламы -> 2 рекламы.
//
// Когда эфир доходит до конца дня, он начинается с начала (по кругу).
//
// ВАЖНО: после ЛЮБОГО изменения расписания открой сайт, нажми Shift + D
// и кнопку "СБРОСИТЬ КЭШ И ПЕРЕСОБРАТЬ", иначе браузер покажет старый эфир.
// ==========================================================


// ---------- КИРПИЧИКИ (их менять не нужно) ----------
const next        = (n = 1)  => ({ type: 'pool',  key: 'show_bumpers', count: n });
const series      = (key, n = 1) => ({ type: 'group', key: key,        count: n });
const commercials = (n)      => [
    { type: 'pool', key: 'ad_bumpers', count: 1 },
    { type: 'pool', key: 'ads',        count: n }
];
const fun         = (n = 1)  => ({ type: 'pool',  key: 'fun',          count: n });

// Склеивает кирпичики в один эфир дня
const day = (...blocks) => blocks.flat();


// ---------- РАСПИСАНИЕ ПО ДНЯМ НЕДЕЛИ ----------
// 0 = воскресенье, 1 = понедельник ... 6 = суббота
// channel1 - это первый канал. Чтобы добавить канал 2, допиши
// строку channel2: day( ... ) рядом с channel1 (и положи видео в media.js).

const TV_SCHEDULE = {

    // ВОСКРЕСЕНЬЕ (потом тут будет профилактика, пока обычный эфир)
    0: {
        channel1: day(
            next(),
            series('simpsons', 2),
            commercials(2),
            fun()
        )
    },

    // ПОНЕДЕЛЬНИК
    1: {
        channel1: day(
            next(),
            series('simpsons', 3),
            commercials(3),
            fun(),
            series('simpsons', 1)
        )
    },

    // ВТОРНИК
    2: {
        channel1: day(
            next(),
            series('simpsons', 2),
            commercials(2),
            next(),
            series('simpsons', 2)
        )
    },

    // СРЕДА
    3: {
        channel1: day(
            next(),
            series('simpsons', 3),
            commercials(2)
        )
    },

    // ЧЕТВЕРГ
    4: {
        channel1: day(
            next(),
            series('simpsons', 2),
            commercials(3)
        )
    },

    // ПЯТНИЦА (пятничный вечер - побольше серий)
    5: {
        channel1: day(
            next(),
            series('simpsons', 4),
            commercials(2)
        )
    },

    // СУББОТА (утренний марафон)
    6: {
        channel1: day(
            next(),
            series('simpsons', 5),
            commercials(1)
        )
    }
};