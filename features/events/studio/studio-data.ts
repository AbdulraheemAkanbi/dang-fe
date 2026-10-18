import type { ChatMessage, Participant } from "./meeting-panel";

/** Mock room roster until the streaming SDK supplies real peers. */
export const MOCK_PEERS: Omit<Participant, "id">[] = [
  { name: "Maria (Guest)", role: "on-stage", handRaised: false, micOn: true, camOn: true, avatarUrl: "/images/signin-image-18.jpg" },
  { name: "Aderonke", role: "on-stage", handRaised: false, micOn: false, camOn: true, avatarUrl: "/images/signin-image-12.jpg" },
  { name: "Katerine", role: "on-stage", handRaised: false, micOn: true, camOn: false },
  { name: "Shola", role: "on-stage", handRaised: false, micOn: true, camOn: true, avatarUrl: "/images/signin-image-3.png" },
  { name: "Ife", role: "on-stage", handRaised: false, micOn: true, camOn: true, avatarUrl: "/images/signin-image-4.png" },
  { name: "Alleluia", role: "on-stage", handRaised: false, micOn: true, camOn: false },
  { name: "Motope", role: "on-stage", handRaised: false, micOn: true, camOn: true, avatarUrl: "/images/signin-image-14.png" },
  { name: "Shola A.", role: "on-stage", handRaised: false, micOn: true, camOn: true, avatarUrl: "/images/signin-image-6.png" },
  { name: "Bimpe", role: "on-stage", handRaised: false, micOn: false, camOn: true, avatarUrl: "/images/signin-image-15.png" },
  { name: "Joy", role: "viewer", handRaised: true, micOn: false, camOn: false, avatarUrl: "/images/signin-image-13.jpg" },
  { name: "Aleema", role: "viewer", handRaised: true, micOn: false, camOn: false },
  { name: "Anna", role: "viewer", handRaised: true, micOn: false, camOn: false, avatarUrl: "/images/signin-image-10.png" },
  { name: "Alex K", role: "viewer", handRaised: false, micOn: false, camOn: false },
  { name: "Joy Banksworthy Trent", role: "viewer", handRaised: false, micOn: false, camOn: false },
  { name: "James", role: "viewer", handRaised: false, micOn: false, camOn: false },
  { name: "Anita W", role: "viewer", handRaised: false, micOn: false, camOn: false },
  { name: "Rachel", role: "viewer", handRaised: false, micOn: false, camOn: false },
  { name: "Rita K", role: "viewer", handRaised: false, micOn: false, camOn: false },
];

const minutesAgo = (m: number) => Date.now() - m * 60_000;

export const SEED_CHAT: Omit<ChatMessage, "id">[] = [
  { from: "Kehinde", avatarUrl: "/images/signin-image-13.jpg", to: "Everyone", text: "This panel is SO needed — thank you for hosting 🙌", at: minutesAgo(6) },
  { from: "Zara Okafor", avatarUrl: "/images/signin-image-12.jpg", to: "Everyone", text: "Audio cut briefly around the 40 min mark", at: minutesAgo(5) },
  { from: "Maryam Williams", avatarUrl: "/images/signin-image-16.png", to: "Everyone", text: "So needed this! Thank you 💜 best session yet", at: minutesAgo(4) },
  { from: "Nadia Ikeji", avatarUrl: "/images/signin-image-6.png", to: "Everyone", text: "Amazing content — exactly what I was looking for", at: minutesAgo(4) },
  { from: "Sofia Alakija", avatarUrl: "/images/signin-image-14.png", to: "Everyone", text: "Q: how do you build a personal brand early in your career?", at: minutesAgo(3) },
  { from: "Keisha M", avatarUrl: "/images/signin-image-3.png", to: "Everyone", text: "The Q&A is my favourite part, can we get more time for it?", at: minutesAgo(2) },
];

const TILE_COLOURS = ["bg-[#7c3aed]", "bg-[#14b8c4]", "bg-[#e2581c]", "bg-[#2f5aa8]", "bg-[#d23fa8]"];

export function tileColour(name: string): string {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % TILE_COLOURS.length;
  return TILE_COLOURS[h] ?? TILE_COLOURS[0]!;
}

/** "Ada Okafor" -> "AO", "Katerine" -> "KA". */
export function initials(name: string): string {
  const words = name.replace(/\(.*?\)/g, "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 1) return (words[0] ?? "").slice(0, 2).toUpperCase();
  return words
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}
