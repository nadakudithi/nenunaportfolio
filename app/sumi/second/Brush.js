/*
  Headings painted in a brush alphabet (public/media/sumi/letters.webp, 2048 x 1152).
  Each letter is a window onto that sheet, filled with the text colour. The real
  words are there for screen readers. Letters and spaces only.
*/
const TALL = 250, ROWS = [96, 438, 785];
const X = {
  A: [0, 49, 246], B: [0, 296, 462], C: [0, 514, 667], D: [0, 726, 897], E: [0, 955, 1112], F: [0, 1173, 1328], G: [0, 1378, 1567], H: [0, 1606, 1798], I: [0, 1886, 1948],
  J: [1, 42, 209], K: [1, 282, 466], L: [1, 512, 658], M: [1, 694, 904], N: [1, 944, 1107], O: [1, 1158, 1341], P: [1, 1387, 1551], Q: [1, 1592, 1794], R: [1, 1827, 2008],
  S: [2, 43, 209], T: [2, 249, 440], U: [2, 476, 640], V: [2, 690, 870], W: [2, 912, 1126], X: [2, 1150, 1345], Y: [2, 1381, 1554], Z: [2, 1591, 1778]
};
// Pairs that need pulling together.
const KERN = { TA: .1, TS: .09, TO: .08, TE: .03, LT: .06, LK: .02, FO: .05, FT: .04, YA: .06 };
const em = (n) => (n / TALL).toFixed(4) + "em";

export default function Brush({ children, as: Tag = "h2", className = "", say }) {
  let n = 0;
  return (
    <Tag className={"sus-brush " + className} data-words="" data-on="false">
      <span className="sr-only">{say || children}</span>
      <span aria-hidden="true">
        {children.toUpperCase().split(" ").map((word, k) => (
          <span key={k} className="sus-word">
            {[...word].filter((c) => X[c]).map((c, i, all) => {
              const [row, a, b] = X[c], turn = ((n * 37) % 7 - 3) * .55;
              return <i key={i} style={{ width: em(b - a + 4), "--x": em(2 - a), "--y": em(-ROWS[row]), "--i": n++, "--r": turn + "deg", marginRight: KERN[c + all[i + 1]] ? -KERN[c + all[i + 1]] + "em" : undefined }} />;
            })}
          </span>
        ))}
      </span>
    </Tag>
  );
}
