// When things happen, in screens of scrolling.
export const T = {
  leave: .25, burst: 1.6, walls: [0, 1, 2, 3].map((i) => 6.2 + i * 1.75), sea: 14.6, coil: 15.2, out: 26.2, gush: 27, stops: [0, 1, 2, 3, 4].map((i) => 28.4 + i * 2.2), hold: 1.4,
  climb: 39.8, above: 41, day: 42, bike: [42.5, 47.6], jump: [47.6, 49.2], word: 49.4, end: 51, total: 51.6
};
export const SPOTS = { hello: 0, intro: T.walls[0] + .35, reel: T.coil + .9, work: T.stops[0] + .75, "off-duty": T.bike[0] + .5, contact: T.total };
export const LINES = [
  [2.3, 3.3, "They say a career is a straight line."], [3.7, 4.9, "I drew one. It had other ideas."],
  [13.35, 14.35, "It was going well. Then he looked down."], [27.15, 28.0, "Now for the day job."], [40.0, 41.1, "Nothing left to carry."], [47.9, 49.0, "One last thing."]
];
