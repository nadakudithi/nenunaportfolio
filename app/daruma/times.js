// When things happen, in screens of scrolling. Between two places there is always a fall.
export const T = {
  eye: [.12, .95], tower: 1.9, hits: [3.6, 5.2, 6.8, 8.3], off: 9.1,
  gates: [10.1, 13.6], doors: [13.6, 20], falls: null,
  work: [[21, 23.3], [24.2, 26.5], [27.4, 30], [30.9, 33.2], [33.9, 36.3]],
  night: [37.2, 41], fuse: 41.6, bloom: 42.7, drop: 43.2, land: 44.5, total: 46
};
// The seven falls: where each starts and ends.
T.falls = [[T.off, T.gates[0]], [T.doors[1], T.work[0][0]], [T.work[0][1], T.work[1][0]], [T.work[1][1], T.work[2][0]], [T.work[2][1], T.work[3][0]], [T.work[4][1], T.night[0]], [T.drop, T.land]];
export const SPOTS = { hello: 0, intro: T.tower + .6, reel: T.doors[0] + .55, work: T.work[0][0] + .75, "off-duty": T.night[0] + .4, contact: T.total };
export const LINES = [
  [T.off + .3, T.off + .95, "That’s one."],
  [T.falls[1][0] + .25, T.falls[1][0] + .9, "Two. On to the day job."],
  [T.falls[4][0] + .2, T.falls[4][0] + .82, "Five. He’s fine."],
  [T.fuse + .12, T.bloom - .1, "What’s the worst that could happen?", true],
  [T.drop + .3, T.land - .25, "Seven."]
];
