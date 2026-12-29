// The words and pictures. Contact details, projects and clips are shared with /voyage.
export { EMAIL, PHONE, LINKEDIN, reel } from "../../voyage/content";
import { projects as work } from "../../voyage/content";

const A = "/media/sumi/";
export const art = (name) => A + name + ".webp";

export const chapters = [
  { id: "hello", nav: "Hello", kanji: "一" },
  { id: "intro", nav: "Intro", kanji: "二", title: "Before the rain", line: "Every parcel starts at somebody’s desk. This was mine." },
  { id: "reel", nav: "Reel", kanji: "三", glyph: "見", gloss: "look", title: "The paper theatre", line: "A box, a stack of pictures and a street full of kids. Mine move." },
  { id: "work", nav: "Work", kanji: "四", glyph: "五", gloss: "five", title: "Five deliveries", line: "Grey towns, red parcels. The colour comes back once they’re opened." },
  { id: "off-duty", nav: "Off-duty", kanji: "五", glyph: "休", gloss: "rest", title: "Day off", line: "The rain’s stopped. I brought the bike." },
  { id: "contact", nav: "Contact", kanji: "六" }
];

export const before = [
  { art: "shadow/before-job", alt: "Harsha as a young clerk, head in hand, surrounded by ledgers and chests of coins.", glyph: "机", gloss: "desk", title: "The job", body: "A year at Credain, designing treasury and settlement products. Where one unclear screen can change what someone does with their money." },
  { art: "shadow/before-mentor", alt: "An old master points at a scroll of boxes and arrows while Harsha kneels with a brush.", glyph: "師", gloss: "teacher", title: "The mentor", body: "Then a fellowship under UX Anudeep. Question every screen. Every decision. And where it leads." },
  { art: "shadow/before-shift", alt: "Late at night, Harsha builds a clockwork bird by lamplight.", glyph: "作", gloss: "make", title: "The shift", body: "So I stopped just designing things. I started building them. AI tools, real code, motion until it feels right." },
  { art: "shadow/before-now", alt: "Harsha ties on a straw hat in a doorway. A frame of red parcels waits on the step. It’s raining.", glyph: "今", gloss: "now", title: "Now", body: "Now I’m making my own products. Some of them even ship." }
];

// Where each parcel goes. x, y is the part of the drawing to keep in frame on a narrow screen.
const places = [
  { glyph: "水", gloss: "Water", art: "shadow/place-well", focus: [.55, .5], alt: "A dry village well. An old woman waits with an empty bucket as the courier walks up.", place: "The village with a dry well" },
  { glyph: "金", gloss: "Money", art: "shadow/place-coins", focus: [.36, .5], alt: "A merchant sleeps on a mountain of coins beside a beckoning cat. The courier kneels at the door.", place: "The merchant asleep on his money" },
  { glyph: "若", gloss: "Young", art: "shadow/place-alley", focus: [.42, .5], alt: "Teenagers with headphones laugh on the steps of a lantern-lit alley, the courier among them.", place: "The alley where nobody’s over twenty" },
  { glyph: "急", gloss: "Hurry", art: "shadow/place-jam", focus: [.4, .5], alt: "Dozens of rickshaws jammed solid on a mountain bridge. The courier looks on.", place: "The bridge with eighty rickshaws on it" },
  { glyph: "食", gloss: "Food", art: "shadow/place-kitchen", focus: [.6, .5], alt: "A family waits round a pot with an empty basket. The courier is at the door.", place: "The house with nothing in the basket" }
];
// How each one opens: hauled up the well, sliding doors, a fan, a folding screen, a shop curtain.
const open = [1, 2, 3, 4, 5];
export const projects = work.map((p, i) => ({ ...p, ...places[i], open: open[i] }));

export const photos = [
  { src: "photo-2", w: 1100, h: 619, alt: "A rusted ship run aground in blue surf." },
  { src: "photo-4", w: 825, h: 1100, alt: "A white domed tower under heavy cloud." },
  { src: "photo-3", w: 1100, h: 619, alt: "A storm cloud reaching down over the sea." },
  { src: "photo-1", w: 825, h: 1100, alt: "A carved red sandstone temple." },
  { src: "photo-7", w: 1100, h: 825, alt: "A bare branch over an empty beach." },
  { src: "photo-6", w: 825, h: 1100, alt: "Legs crossed on a rucksack in an airport." },
  { src: "photo-5", w: 1100, h: 825, alt: "An orange moon rising out of the dark." }
];

/*
  The fight on the bridge. Each shot holds the screen from its number until the
  next one's, in how far through the scene you've scrolled (0 to 1). Once it's up,
  a shot plays by itself. The fight has ten beats of its own (see fight.js); `beats`
  is how far through that shot each one starts.
*/
export const shots = [[0, "demon"], [.118, "eyes"], [.275, "fight"], [.845, "mask"]];
export const beats = [0, .05, .14, .23, .32, .41, .49, .59, .67, .75];
