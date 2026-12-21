/** Words mode: Toki Pona vocabulary: nimi pu + nimi ku suli + common extras. */
const WORDS = new Set((
    'a akesi ala alasa ale ali anpa ante anu awen e en esun ijo ike ilo insa jaki jan jelo jo ' +
    'kala kalama kama kasi ken kepeken kili kiwen ko kon kule kulupu kute la lape laso lawa len ' +
    'lete li lili linja lipu loje lon luka lukin lupa ma mama mani meli mi mije moku moli monsi ' +
    'mu mun musi mute nanpa nasa nasin nena ni nimi noka o olin ona open pakala pali palisa pan ' +
    'pana pi pilin pimeja pini pipi poka poki pona pu sama seli selo seme sewi sijelo sike sin ' +
    'sina sinpin sitelen sona soweli suli suno supa suwi tan taso tawa telo tenpo toki tomo tu ' +
    'unpa uta utala walo wan waso wawa weka wile ' +
    'kin namako oko kipisi leko monsuta tonsi jasima kijetesantakalu soko meso epiku kokosila ' +
    'lanpan n misikeke ku su linluwi majuna apeja pake'
).split(' '));

const TOKEN = /\p{L}+/gu;
const NAME = /^[A-Z][a-z]*$/;

/** Words that are also common English words: alone in a mixed line they stay latin ("a cat"). */
const ENGLISH = new Set('a o en ken pan sin tan open mute ale ante mama'.split(' '));

type Range = [number, number];

/**
 * Ranges [from, to) of a line to render in sitelen pona; whole words only,
 * so "hello world" and words merely containing "e"/"o"/"a" stay latin.
 * Each run of Toki Pona words joined by spaces gets a range; names and other
 * words never do (the font ligates letters inside them: "Sage").
 * In a mixed line ("moku - eat") a one-word run of an English look-alike is skipped.
 */
export function tokiPonaRanges(line: string): Range[] {
    const words = Array.from(line.matchAll(TOKEN), m => ({
        from: m.index!, to: m.index! + m[0].length,
        tp: WORDS.has(m[0]), name: NAME.test(m[0]), lower: m[0].toLowerCase(),
    }));
    if (!words.some(w => w.tp)) return [];
    const pureTp = words.every(w => w.tp || w.name);

    const ranges: Range[] = [];
    let run: typeof words = [];
    const flush = () => {
        if (run.length > 1 || (run.length === 1 && (pureTp || !ENGLISH.has(run[0]!.lower)))) {
            ranges.push([run[0]!.from, run[run.length - 1]!.to]);
        }
        run = [];
    };
    for (const w of words) {
        const prev = run[run.length - 1];
        if (!w.tp || (prev && !/^ +$/.test(line.slice(prev.to, w.from)))) flush();
        if (w.tp) run.push(w);
    }
    flush();
    return ranges;
}

/** `!!` prefix forces a line to stay latin. */
export const OPT_OUT = /^\s*!!\s*(?=\S)/;
