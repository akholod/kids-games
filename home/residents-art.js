// The residents of the school in pixels (what they say: home/residents.js): our own small versions of the characters of the games.
// Two pictures each: he is silent, he speaks. Pure: no DOM, no globals.
// A new resident = an entry in ART, 20 × 28 at most: the smallest room has no more space beside the pupil and under its sign.
import { RESIDENTS } from './residents.js';

/** The second picture: the same rows, some of them changed. */
const but = (/** @type {string[]} */ rows, /** @type {Record<number, string>} */ changed) => rows.map((row, y) => changed[y] ?? row);

const COACH = [
  '....KKKKKK........',
  '..KKGGGLGGKK......',
  '.KGGGGGGGGGGK.....',
  '.KGGGGGGGGGGK.....',
  '.KGGGGGLLLLLLKKK..',
  '.KGGGGLLLLLLLLLLK.',
  '.KfFFFFFFFFFKKKK..',
  'KffFKKFFFKKFK.....',
  'KFfFFFFFFFFFK.....',
  'KFfFFKFFFKFFK.....',
  '.KfFFKFFFKFFK.....',
  '.KfFFFFFFFFFK.....',
  '.KfFFRFFFRFFK.....',
  '..KfFFRRRFFK......',
  '...KKfFFFKK.......',
  '..KgWWFFWWgK......',
  '.KggLYWWYLggK.....',
  'KgggLgYYgLgggK....',
  'KggKLKSSSKKggK....',
  'KggKgKSSKgKggK....',
  'KggKggKKggKggK....',
  'KFFKggggggKFFK....',
  'KFFKLLLLLLKFFK....',
  '.KKKPPPPPPKKK.....',
  '...KPPPPPPK.......',
  '...KPPKKPPK.......',
  '...KPPKKPPK.......',
  '..KWWWKKWWWK......',
  '..KKKKKKKKKK......',
];

const FROG = [
  '......KKK..KKK......',
  '.....KWWWKKWWWK.....',
  '.....KWKWGGWKWK.....',
  '.K.K.KWKWGGWKWK.K.K.',
  'KOKOKKGWGGGGWGKKOKOK',
  'KOOOOKGGGGGGGGKOOOOK',
  'KOOOOKGKGGGGKGKOOOOK',
  'KYOOOKGGKKKKGGKOOOYK',
  '.KOOKKGGGGGGGGKKOOK.',
  '.KWWKKKKGGGGKKKKWWK.',
  '.KGGGGGGLLLLGGGGGGK.',
  '..KKGGGLLLLLLGGGKK..',
  '....KKGLLLLLLGKK....',
  '....KGGLLLLLLGGK....',
  '...KGGGGLLLLGGGGK...',
  '...KGGKGGGGGGKGGK...',
  '..KGGGKKKKKKKKGGGK..',
  '..KGGGGK....KGGGGK..',
  '..KKKKKK....KKKKKK..',
];

const ALIEN = [
  '.KK.........KK.....',
  'KYYK.......KYYK....',
  'KYYK.......KYYK....',
  '.KKK.......KKK.....',
  '...KK.....KK.......',
  '....KKKKKKK........',
  '...KLLLLLLLK.......',
  '..KLLLLLLLLLK......',
  '.KLWWWLLLWWWLK..KK.',
  '.KLWWWWLWWWWLK.KLLK',
  '.KLWKKWLWKKWLK.KLLK',
  '.KLWKKWLWKKWLK.KLK.',
  '.KLWWWWLWWWWLKKLLK.',
  '.KLLWWLLLWWLLKKLLK.',
  '.KLLLLLLLLLLLLLLK..',
  '.KLLKLLLLLKLLLLK...',
  '.KLLLKKKKKLLLKK....',
  'KLKLLLLLLLLLLK.....',
  'KLKLPPLLLLLLLK.....',
  'KLKLPPLLLLPPLK.....',
  'KLKLLLLLLLPPLK.....',
  '.KKGLLLLLLLLGK.....',
  '..KGGLLLLLLGGK.....',
  '...KGGGGGGGGK......',
  '....KKKKKKKK.......',
  '....KGK..KGK.......',
  '...KGGK..KGGK......',
  '...KKKK..KKKK......',
];

const LION = [
  '...KK.....KK......',
  '..KYYKKKKKYYK.....',
  '..KYMMMMMMMYK.....',
  '.KMMMMMMMMMMMK....',
  '.KMMYYYYYYYMMK....',
  'KMMYYYYYYYYYMMK...',
  'KMMYYKYYYKYYMMK...',
  'KMMYYKYYYKYYMMK...',
  'KMMYYYYYYYYYMMK...',
  'KMMQYYKKKYYQMMK...',
  '.KMMYWWKWWYMMK....',
  '.KMMYWKWKWYMMK....',
  '..KMMMWWWMMMK.....',
  '...KKMMMMMKK......',
  '...KYYMMMYYK...KK.',
  '...KYYYMYYYK..KMMK',
  '..KYYYWWWYYYK.KMMK',
  '..KYYYWWWYYYK..KYK',
  '..KYYYWWWYYYKKKYK.',
  '..KYYKYYYKYYKYYK..',
  '..KYYKYYYKYYKKK...',
  '..KWWKKKKKWWK.....',
  '..KKKK...KKKK.....',
];

const MIDAS = [
  '....K...KK...K....',
  '...KYK.KYYK.KYK...',
  '...KYYKYYYYKYYK...',
  '...KYRYYBBYYRYK...',
  '...KOOOOOOOOOOK...',
  '...KFFFFFFFFFFK...',
  '..KWFFKFFFFKFFWK..',
  '..KWFFKFFFFKFFWK..',
  '..KWFFFFffFFFFWK..',
  '..KWWWWWWWWWWWWK..',
  '..KWWWWKKKKWWWWK..',
  '...KWWWWWWWWWWK...',
  '..KRKWWWWWWWWKRK..',
  '.KRRRKWWWWWWKRRRK.',
  '.KRRRRKWWWWKRRRRK.',
  'KRRRKRRKWWKRRKRRRK',
  'KRRRKRRRYYRRRKRRRK',
  'KRRKKRRRYYRRRKKRRK',
  'KYYKKRRRYYRRRKKYYK',
  'KFFKKRRRYYRRRKKFFK',
  '.KKKRRRRYYRRRRKKK.',
  '..KRRRRRYYRRRRRK..',
  '..KRRRRRYYRRRRRK..',
  '..KRRRRRYYRRRRRK..',
  '..KYYYYYYYYYYYYK..',
  '..KKKKKKKKKKKKKK..',
  '...KNNNK..KNNNK...',
  '...KKKKK..KKKKK...',
];

const PENGUIN = [
  '.....KKKKKKK......',
  '....KDDDDDDDK.....',
  '...KDDDDDDDDDK....',
  '...KDWWWDWWWDK....',
  '...KDWKWDWKWDK....',
  '...KDWKWDWKWDK....',
  '...KDWWOOOWWDK....',
  '...KDDWWOWWDDK....',
  '....KDDWWWDDK.....',
  '...KDDDDDDDDDK....',
  '..KDDDWWWWWDDDK...',
  '..KDDWWWWWWWDDK...',
  '.KDDWWWWWWWWWDDK..',
  '.KDDWWWWWWWWWDDK..',
  '.KDDWWWWWWWWWDDK..',
  '.KDDWWWWWWWWWDDK..',
  '.KDKWWWWWWWWWKDK..',
  '..KKDWWWWWWWDKK...',
  '...KDDWWWWWDDK....',
  '....KOOOKOOOK.....',
  '...KOOOOKOOOOK....',
  '.KKKKKKKKKKKKKKKK.',
  'KWWWWWWWWWWWWWWWWK',
  'KIIWIIIIIIWWIIIIIK',
  '.KKKKKKKKKKKKKKKK.',
];

const COW = [
  '.K.............K.',
  'KKK...........KKK',
  'KWWK..KKKKK..KWWK',
  '.KWWKKBBBBBKKWWK.',
  '..KKBBBBBBBBBKK..',
  '.KKKBBBBBBBBBKKK.',
  'KBBKBBBBBBBBBKBBK',
  'KBBKBKBBBBBKBKBBK',
  '.KKKBKBBBBBKBKKK.',
  '...KBBBBBBBBBK...',
  '..KKPPPPPPPPPKK..',
  '.KBKPPKPPPKPPKBK.',
  '.KBKPPPPPPPPPKBK.',
  'KBBKPPPKKKPPPKBBK',
  'KBBBKKPPPPPKKBBBK',
  'KBBBBBKKKKKBBBBBK',
  'KBBBBBBKYKBBBBBBK',
  'KBBBKBKYYYKBKBBBK',
  'KBBBKBKKKKKBKBBBK',
  'KBBBKKKK.KKKKBBBK',
  'KKKKK.......KKKKK',
];

const DOVE = [
  '..KKK..KKK...........',
  '..KWWKKKWWK..........',
  '...KWSWWKWWK.........',
  '...KWWSWWKWWK........',
  '....KWWSWWKKKKK......',
  '....KWWWSWWKWWWK...GG',
  'KKK..KWWWWWWWKWWK.GG.',
  'KWWKKKWWWWWWWWWOOgg..',
  '.KWSWWWWWWWWWWKK.GgG.',
  '..KWSWWWWWWWWK....GG.',
  '...KKKWWWWWKK........',
  '......KKKKK..........',
  '.....................',
  '.....................',
];

/** @type {Record<SchoolResident, { colors: Record<string, string>, still: string[], speaking: string[] }>} */
const ART = {
  coach: {
    colors: { G: 'g0', g: 'g1', L: 'g4', F: 'f2', f: 'f1', R: 'r1', S: 's3', Y: 'y1', P: 'k1' },
    still: COACH,
    speaking: but(COACH, {
      8: 'KFfFFFFFFFFFK.KK..',
      9: 'KFfFFKFFFKFFKKFFK.',
      10: '.KfFFKFFFKFFKKFFK.',
      11: '.KfFFFFFFFFFKKFK..',
      12: '.KfFFRRRRRFFKKgK..',
      13: '..KfFFRRRFFKKggK..',
      14: '...KKfFFFKK.KggK..',
      15: '..KgWWFFWWgKggK...',
      16: '.KggLYWWYLgggK....',
      17: 'KgggLgYYgLggK.....',
      18: 'KggKLKSSSKKK......',
      19: 'KggKgKSSKgK.......',
      20: 'KggKggKKggK.......',
      21: 'KFFKggggggK.......',
      22: 'KFFKLLLLLLK.......',
      23: '.KKKPPPPPPK.......',
    }),
  },
  frog: {
    colors: { G: 'g3', L: 'g4', O: 'o1', Y: 'y2', R: 'r1' },
    still: FROG,
    speaking: but(FROG, {
      1: '.K.K.KWWWKKWWWK.K.K.',
      2: 'KOKOKKWKWGGWKWKKOKOK',
      3: 'KOOOOKWKWGGWKWKOOOOK',
      4: 'KOOOOKGWGGGGWGKOOOOK',
      5: 'KYOOOKGGGGGGGGKOOOYK',
      6: '.KOOKKGKKKKKKGKKOOK.',
      7: '.KWWKKGKRRRRKGKKWWK.',
      8: '.KGGKKGGKKKKGGKKGGK.',
      9: '..KGGKKKGGGGKKKGGK..',
      10: '..KGGGGGLLLLGGGGGK..',
    }),
  },
  alien: {
    colors: { L: 'g4', G: 'g3', Y: 'y1', P: 'p2', R: 'r1' },
    still: ALIEN,
    speaking: but(ALIEN, {
      0: '..KK.......KK......',
      1: '.KYYK.....KYYK.....',
      2: '.KYYK.....KYYK.....',
      3: '..KKK.....KKK......',
      4: '....K.....K........',
      6: '...KLLLLLLLK....KK.',
      7: '..KLLLLLLLLLK..KLLK',
      8: '.KLWWWLLLWWWLK.KLLK',
      9: '.KLWWWWLWWWWLK.KLLK',
      10: '.KLWKKWLWKKWLK.KLK.',
      11: '.KLWKKWLWKKWLKKLLK.',
      15: '.KLLKRRRRRKLLLLK...',
      16: '.KLLKRRRRRKLLKK....',
      17: 'KLKLLKKKKKLLLK.....',
    }),
  },
  lion: {
    colors: { Y: 'y1', M: 'n2', Q: 'q1', R: 'r1' },
    still: LION,
    speaking: but(LION, {
      9: 'KMMQYWKKKWYQMMK...',
      10: '.KMMYWWKWWYMMK....',
      11: '.KMMYKRRRKYMMK....',
      12: '..KMMMKRKMMMK..KK.',
      13: '...KKMMMMMKK..KMMK',
      14: '...KYYMMMYYK..KMMK',
      15: '...KYYYMYYYK...KYK',
      16: '..KYYYWWWYYYK..KYK',
      17: '..KYYYWWWYYYK..KYK',
    }),
  },
  midas: {
    colors: { Y: 'y1', O: 'o1', R: 'r1', B: 'b2', F: 'f2', f: 'f1', N: 'n1' },
    still: MIDAS,
    speaking: but(MIDAS, {
      8: '..KWFFFFffFFFFWKK.',
      9: '..KWWWWWWWWWWWWKFK',
      10: '..KWWWWKRRKWWWWKFK',
      11: '...KWWWKRRKWWWKKFK',
      12: '..KRKWWWKKWWWKKFFK',
      13: '.KRRRKWWWWWWKRKYYK',
      14: '.KRRRRKWWWWKRRRRRK',
      15: 'KRRRKRRKWWKRRRRRK.',
      16: 'KRRRKRRRYYRRRRRK..',
      17: 'KRRKKRRRYYRRRKK...',
      18: 'KYYKKRRRYYRRRK....',
      19: 'KFFKKRRRYYRRRK....',
      20: '.KKKRRRRYYRRRRK...',
    }),
  },
  penguin: {
    colors: { D: 'k1', O: 'o1', I: 'b4' },
    still: PENGUIN,
    speaking: but(PENGUIN, {
      6: '...KDWWOOOWWDK....',
      7: '...KDDWKKKWDDK....',
      8: '....KDDOOODDK.....',
      10: '.KKDDDWWWWWDDDKK..',
      11: 'KDDDDWWWWWWWDDDDK.',
      12: 'KDDKWWWWWWWWWKDDK.',
      13: '.KKKWWWWWWWWWKKK..',
      14: '..KDWWWWWWWWWDK...',
      15: '..KDWWWWWWWWWDK...',
      16: '..KDWWWWWWWWWDK...',
      17: '...KDWWWWWWWDK....',
    }),
  },
  cow: {
    colors: { B: 'n2', P: 'n5', Y: 'y1', R: 'r1' },
    still: COW,
    speaking: but(COW, {
      12: '.KBKPPKKKKKPPKBK.',
      13: 'KBBKPPKRRRKPPKBBK',
      14: 'KBBBKKPKKKPKKBBBK',
      16: 'KBBBBBBBYYKBBBBBK',
      17: 'KBBBKBBKYYYKKBBBK',
      18: 'KBBBKBBKKKKKKBBBK',
    }),
  },
  dove: {
    colors: { S: 's3', O: 'o1', G: 'g3', g: 'g1' },
    still: DOVE,
    speaking: but(DOVE, {
      0: '.....................',
      1: '.....................',
      2: '.....................',
      3: '.....................',
      4: '...........KKKK......',
      5: '.....KKKKKKWWWWK...GG',
      6: 'KKK.KWWWWWWWWKWWK.GG.',
      9: '..KWSWWKWWWKWK....GG.',
      10: '...KKKWWSWWKK........',
      11: '.....KWWSWKWWK.......',
      12: '.....KWWWKKWWK.......',
      13: '.....KKKK.KKK........',
    }),
  },
};
const COMMON = { K: 'k0', W: 'w' };

/** Draws a resident with his upper left corner at (x, y); lit like the pupil. */
export const drawResident = (
  /** @type {import('./pixel.js').Pixels} */ g,
  /** @type {SchoolResident} */ who,
  /** @type {number} */ x,
  /** @type {number} */ y,
  isSpeaking = false,
) => {
  const { colors, still, speaking } = ART[who];
  const before = g.lighting;
  g.lighting = true;
  g.sprite(isSpeaking ? speaking : still, x, y, { ...COMMON, ...colors });
  g.lighting = before;
};

/** From the middle of a place to the edge of the pupil who stands there, with a gap. */
const PUPIL_HALF = 11;

/**
 * Where the resident of a place is, scene px: beside the pupil, always at his left (the red tag hangs at the right), only the dove flies
 * at his right. null = nobody lives here, or there is no room for him.
 * @param {SchoolPlan} plan @param {string} id a place @returns {{ x: number, y: number, w: number, h: number } | null}
 */
export const residentBox = (plan, id) => {
  const spot = plan.places[id];
  if (!spot || !Object.hasOwn(RESIDENTS, id)) return null;
  const rows = ART[RESIDENTS[id]].still;
  const [w, h] = [rows[0].length, rows.length];
  const ground = plan.lines.find((line) => line.id === spot.line).y;
  if (id === 'ark') {
    // over the elephant and the red tag, left of the path where the quay is short
    const path = plan.links.find(({ kind }) => kind === 'path').points[0][0];
    return { x: Math.min(spot.stand + PUPIL_HALF + 1, path - 10 - w), y: spot.y + 2, w, h };
  }
  // the board of the hórreo hangs between its legs where the yard is beside the school: the cow looks out of the gallery there
  const up = id === 'horreo' && plan.shape !== 'tall' ? 18 : 0;
  if (spot.kind === 'room' && spot.stand - PUPIL_HALF - w < spot.x) return null; // a window so small that nobody can play in it
  const from = spot.x + (spot.kind === 'room' ? 4 : 2);
  // the path to the quay goes behind the left edge of the hórreo
  const to = spot.stand - (up ? PUPIL_HALF - 1 : PUPIL_HALF) - w;
  return { x: up ? to : Math.min(to, Math.round((from + to) / 2)), y: ground - up - h, w, h };
};

/**
 * The tap area of a resident: `min` scene px wide and high where the place has them. Never the middle of the place (that is its door)
 * and never another place.
 * @param {SchoolPlan} plan @param {string} id @param {number} min
 */
export const residentTapBox = (plan, id, min) => {
  const { x, y, w, h } = residentBox(plan, id);
  const spot = plan.places[id];
  const isRight = x > spot.stand;
  const [left, right] = isRight ? [spot.stand + 2, spot.x + spot.w] : [Math.min(x, spot.x), Math.max(x + w, spot.stand - 2)];
  const width = Math.max(w, Math.min(min, right - left));
  const height = Math.max(h, min);
  return {
    x: Math.max(left, Math.min(right - width, x + (w - width) / 2)),
    y: Math.max(spot.y, y + h - height),
    w: width,
    h: height,
  };
};
