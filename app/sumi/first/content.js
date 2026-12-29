// The words and pictures. Contact details, projects and clips are shared with /voyage.
export { EMAIL, PHONE, LINKEDIN, reel } from "../../voyage/content";
import { projects as work } from "../../voyage/content";

const A = "/media/sumi/";
export const art = (name) => A + name + ".webp";

export const chapters = [
  { id: "hello", nav: "Hello", kanji: "一" },
  { id: "intro", nav: "Intro", kanji: "二", title: "Before the rain", line: "Every parcel starts at somebody’s desk. This was mine." },
  { id: "reel", nav: "Reel", kanji: "三", title: "The paper theatre", line: "A box, a stack of pictures and a street full of kids. Mine move." },
  { id: "work", nav: "Work", kanji: "四", title: "Five deliveries", line: "Grey towns, red parcels. The colour comes back once they’re opened." },
  { id: "off-duty", nav: "Off-duty", kanji: "五", title: "Day off", line: "The rain’s stopped. I brought the bike." },
  { id: "contact", nav: "Contact", kanji: "六" }
];

export const before = [
  { art: "before-job", alt: "Harsha at his desk, head in hand, surrounded by ledgers and chests of coins.", title: "The job", body: "I spent a year as a designer at Credain, on treasury and settlement products. When a button moves real money, nobody should have to wonder what it does." },
  { art: "before-mentor", alt: "An old master points at a scroll of boxes and arrows while Harsha kneels with a brush.", title: "The mentor", body: "Then I joined UX Anudeep’s fellowship and learned to ask why a screen exists before deciding how it looks. Some screens don’t survive the question." },
  { art: "before-shift", alt: "Late at night, Harsha builds a clockwork bird by lamplight.", title: "The shift", body: "A drawing of an app can only tell you so much. So now I build what I design, with AI tools and real code, until it moves the way I pictured it." },
  { art: "before-now", alt: "Harsha ties on a straw hat in a doorway. A frame of red parcels waits on the step. It’s raining.", title: "Now", body: "Now I’m making my own products. Some of them even ship." }
];

// Where each parcel goes. x, y is the part of the drawing to keep in frame on a narrow screen.
const places = [
  { art: "place-well", focus: [.55, .5], alt: "A dry village well. An old woman waits with an empty bucket as the courier walks up.", place: "The village with a dry well" },
  { art: "place-coins", focus: [.36, .5], alt: "A merchant sleeps on a mountain of coins beside a beckoning cat. The courier kneels at the door.", place: "The merchant asleep on his money" },
  { art: "place-alley", focus: [.42, .5], alt: "Teenagers with headphones laugh on the steps of a lantern-lit alley, the courier among them.", place: "The alley where nobody’s over twenty" },
  { art: "place-jam", focus: [.4, .5], alt: "Dozens of rickshaws jammed solid on a mountain bridge. The courier looks on.", place: "The bridge with eighty rickshaws on it" },
  { art: "place-kitchen", focus: [.6, .5], alt: "A family waits round a pot with an empty basket. The courier is at the door.", place: "The house with nothing in the basket" }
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

/*
  The fight on the bridge. Each shot holds the screen from its number until the
  next one's, in how far through the scene you've scrolled (0 to 1). Once it's up,
  a shot plays by itself.
*/
export const shots = [[0, "demon"], [.17, "eyes"], [.42, "draw"], [.52, "slash"], [.66, "still"], [.83, "mask"]];
