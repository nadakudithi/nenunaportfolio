// The words and pictures. Contact details, projects and clips are shared with /voyage.
// Chapters are places on the painting: at is where each one’s label goes on the map.
export { EMAIL, PHONE, LINKEDIN, reel } from "../voyage/content";
import { projects as work } from "../voyage/content";

const A = "/media/sumi/";
export const art = (name) => A + name + ".webp";

export const chapters = [
  { id: "hello", nav: "Hello", at: [12, 9] },
  { id: "intro", nav: "Before", at: [73, 9] },
  { id: "reel", nav: "Reel", at: [161, -42] },
  { id: "work", nav: "Work", at: [88, -69] },
  { id: "off-duty", nav: "Off-duty", at: [62, -147] },
  { id: "contact", nav: "Contact", at: [189, -114] }
];

export const before = [
  { art: "shadow/before-job", alt: "Harsha at his desk, head in hand, surrounded by ledgers and chests of coins.", glyph: "机", gloss: "desk", title: "Real money", body: "I spent a year as a designer at Credain, on treasury and settlement products. When a button moves real money, nobody should have to wonder what it does." },
  { art: "shadow/before-mentor", alt: "An old master points at a scroll of boxes and arrows while Harsha kneels with a brush.", glyph: "師", gloss: "teacher", title: "But why", body: "Then I joined UX Anudeep’s fellowship and learned to ask why a screen exists before deciding how it looks. Some screens don’t survive the question." },
  { art: "shadow/before-shift", alt: "Late at night, Harsha builds a clockwork bird by lamplight.", glyph: "作", gloss: "make", title: "Build it", body: "A drawing of an app can only tell you so much. So now I build what I design, with AI tools and real code, until it moves the way I pictured it." },
  { art: "shadow/before-now", alt: "Harsha ties on a straw hat in a doorway. A frame of red parcels waits on the step. It’s raining.", glyph: "今", gloss: "now", title: "Now", body: "Now I’m making my own products. Some of them even ship." }
];

// Where each parcel goes.
const places = [
  { glyph: "水", gloss: "Water", art: "shadow/place-well", alt: "A dry village well. An old woman waits with an empty bucket as the courier walks up.", place: "The village with a dry well" },
  { glyph: "金", gloss: "Money", art: "shadow/place-coins", alt: "A merchant sleeps on a mountain of coins beside a beckoning cat. The courier kneels at the door.", place: "The merchant asleep on his money" },
  { glyph: "若", gloss: "Young", art: "shadow/place-alley", alt: "Teenagers with headphones laugh on the steps of a lantern-lit alley, the courier among them.", place: "The alley where nobody’s over twenty" },
  { glyph: "急", gloss: "Hurry", art: "shadow/place-jam", alt: "Dozens of rickshaws jammed solid on a mountain bridge. The courier looks on.", place: "The bridge with eighty rickshaws on it" },
  { glyph: "食", gloss: "Food", art: "shadow/place-kitchen", alt: "A family waits round a pot with an empty basket. The courier is at the door.", place: "The house with nothing in the basket" }
];
export const projects = work.map((p, i) => ({ ...p, ...places[i] }));

export const photos = [
  { src: "photo-2", w: 1100, h: 619, alt: "A rusted ship run aground in blue surf." },
  { src: "photo-4", w: 825, h: 1100, alt: "A white domed tower under heavy cloud." },
  { src: "photo-3", w: 1100, h: 619, alt: "A storm cloud reaching down over the sea." },
  { src: "photo-1", w: 825, h: 1100, alt: "A carved red sandstone temple." },
  { src: "photo-7", w: 1100, h: 825, alt: "A bare branch over an empty beach." },
  { src: "photo-6", w: 825, h: 1100, alt: "Legs crossed on a rucksack in an airport." },
  { src: "photo-5", w: 1100, h: 825, alt: "An orange moon rising out of the dark." }
];

// What the deadline throws at him.
export const notes = ["Make the logo bigger", "Can it pop more?", "Try it in blue", "Just one small change", "Go back to the first one", "Quick call?", "Need it by end of day", "Add more white space", "Less white space", "Can we see three options?", "final_v7_FINAL", "My nephew does design", "Per my last email", "One more thing"];
