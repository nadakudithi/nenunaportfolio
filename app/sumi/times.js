// When things happen, in screens of scrolling. Two scenes were added later without moving the rest:
// the timetable below stands still while they play. real() turns a time in it into a scroll position.
export const WAVE = { at: 13.35, long: 1.5 }, DUE = { at: 39.7, long: 5.4 };
export const real = (v) => v + (v > WAVE.at ? WAVE.long : 0) + (v > DUE.at ? DUE.long : 0);
export const plan = (V) => { for (const q of [WAVE, DUE]) if (V > q.at) V = Math.max(q.at, V - q.long); return V; };
const due = (k) => DUE.at + WAVE.long + DUE.long * k; export const inWave = (V) => (V - WAVE.at) / WAVE.long, inDue = (V) => (V - DUE.at - WAVE.long) / DUE.long;
export const T = {
  leave: .25, burst: 1.6, walls: [0, 1, 2, 3].map((i) => 6.2 + i * 1.75), sea: 14.6, coil: 15.2, out: 26.2, gush: 27, stops: [0, 1, 2, 3, 4].map((i) => 28.4 + i * 2.2), hold: 1.4,
  climb: 39.8, above: 41, day: 42, bike: [42.5, 47.6], jump: [47.6, 49.2], word: 49.4, end: 51, total: 51.6
};
export const SPOTS = { hello: 0, intro: T.walls[0] + .35, reel: real(T.coil + .9), work: real(T.stops[0] + .75), "off-duty": real(T.bike[0] + .5), contact: real(T.total) };
export const LINES = [
  [2.3, 3.3, "They say a career is a straight line."], [3.7, 4.9, "I drew one. It had other ideas."],
  [13.5, 14.75, "It was going well. Then he looked up."], [real(27.15), real(28), "Now for the day job."],
  [due(.03), due(.17), "Five delivered. Home time."], [due(.2), due(.36), "Oh. The deadline."], [real(47.9), real(49), "One last thing."]
];
// Where the game is explained, and where it's scored.
export const HOLD = [[2.5, 5.5], [due(.37), due(.72)]], SCORE = [due(.24), due(.8)], RESULT = [real(40.35), real(41.75)];
