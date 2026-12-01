// ==========================================================
// TM-2x2 :: МЕДИАТЕКА (какие видеофайлы есть на канале)
// ==========================================================
// groups - сериалы: серии идут ПО ПОРЯДКУ
// pools  - наборы роликов (бамперы, реклама...) - сейчас не используются
//
// ВАЖНО:
// Сам archive.org в Казахстане заблокирован, но его файловые серверы
// (ia600106.us.archive.org) открываются. Поэтому ссылки идут напрямую
// на файловый сервер, а не через archive.org/download/...
//
// Если сервер когда-нибудь переедет, поменяй IA_ITEM_BASE на другой
// адрес из https://archive.org/metadata/futurama1_202611 (поле d1/d2).
// ==========================================================

const IA_ITEM_BASE = 'https://ia600106.us.archive.org/9/items/futurama1_202611/';

// Собирает прямую ссылку на файл внутри item.
// encodeURIComponent кодирует пробелы, запятые, апострофы и т.п.
const iaFile = (path) => IA_ITEM_BASE + path.split('/').map(encodeURIComponent).join('/');

const MEDIA_DB = {
    groups: {
        futurama: [
            iaFile('Season 01/1E01 - Space Pilot 3000.mp4'),
            iaFile('Season 01/1E02 - The Series Has Landed.mp4'),
            iaFile('Season 01/1E03 - I, Roommate.mp4'),
            iaFile('Season 01/1E04 - Love’s Labours Lost in Space.mp4'),
            iaFile('Season 01/1E05 - Fear of a Bot Planet.mp4'),
            iaFile('Season 01/1E06 - A Fishful of Dollars.mp4'),
            iaFile('Season 01/1E07 - My Three Suns.mp4'),
            iaFile('Season 01/1E08 - A Big Piece of Garbage.mp4'),
            iaFile('Season 01/1E09 - Hell Is Other Robots.mp4'),
            iaFile('Season 01/1E10 - A Flight to Remember.mp4'),
            iaFile('Season 01/1E11 - Mars University.mp4'),
            iaFile('Season 01/1E12 - When Aliens Attack.mp4'),
            iaFile('Season 01/1E13 - Fry and the Slurm Factory.mp4')
        ]
    },
    pools: {
    }
};

// Точные длительности серий в секундах (взяты с файлового сервера archive.org).
// Благодаря им все зрители видят один и тот же момент эфира, а не начинают
// серию с нуля в момент входа.
const FUTURAMA_DURATIONS = [
    1355.583, 1353.236, 1352.233, 1352.105, 1353.065, 1351.401, 1352.575,
    1352.404, 1352.745, 1353.407, 1352.745, 1353.897, 1352.894
];

const MEDIA_DURATIONS = {};
MEDIA_DB.groups.futurama.forEach((url, i) => {
    MEDIA_DURATIONS[url] = FUTURAMA_DURATIONS[i];
});
