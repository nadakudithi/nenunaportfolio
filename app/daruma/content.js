export { EMAIL, PHONE, LINKEDIN, reel } from "../voyage/content";
import { projects as work } from "../voyage/content";
export { photos } from "../sumi/content";

// One slab each. word is what's painted on the slab, title is what's said beside it.
export const before = [
  { word: "CREDAIN", title: "I started as a designer at Credain", body: "I spent a year there, designing treasury and settlement products. When a button moves real money, nobody should have to wonder what it does." },
  { word: "WHY?", title: "Then I learned to ask why", body: "UX Anudeep’s fellowship taught me to ask why a screen exists before deciding how it looks. Some screens don’t survive the question." },
  { word: "BUILD", title: "So I learned to build", body: "A drawing of an app can only tell you so much. Now I build what I design, with AI tools and real code, until it moves the way I pictured it." },
  { word: "NOW", title: "Now I make my own", body: "These days I’m making my own products. Some of them even ship." }
];
const toys = ["He’s in the bamboo. It fills up. You can guess the rest.", "That’s a lucky cat. Lucky for whom, we’ll see.", "Nobody has ever won one of these.", "Eighty buggies, one garden, and now him.", "He is not on the menu."];
export const projects = work.map((p, i) => ({ ...p, toy: toys[i] }));
export const photo = (p) => `/media/sumi/${p.src}.webp`;
