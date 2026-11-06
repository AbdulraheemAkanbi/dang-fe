import type {
  LiveRoom,
  LiveRoomDetail,
  LiveRoomInput,
  Person,
  RoomChatMessage,
  RoomParticipant,
} from "../type";

export const SELF_NAME = "Ayo";

export const SPEAKER_CANDIDATES: Person[] = [
  { id: "p1", name: "Nkechi Okonkwo", username: "Nkech_I" },
  { id: "p2", name: "Emeka Chukwudi", username: "EmekaC3" },
  { id: "p3", name: "Amina Yusuf", username: "AminaY" },
  { id: "p4", name: "Tunde Balogun", username: "TundeB" },
  { id: "p5", name: "Kwame Nkrumah", username: "KwameN" },
  { id: "p6", name: "Zara Ali", username: "ZaraA" },
  { id: "p7", name: "Jamal Thompson", username: "JamalT" },
  { id: "p8", name: "Amaka Nwosu", username: "AmakaJoy" },
  { id: "p9", name: "Chinedu Eze", username: "ChineduWrites" },
];

const rooms = new Map<string, LiveRoom>();
const seededSpaces = new Set<string>();
let counter = 100;

const iso = (offsetMs: number): string =>
  new Date(Date.now() + offsetMs).toISOString();

function tomorrowAt19(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(19, 0, 0, 0);
  return d.toISOString();
}

function seed(spaceId: string): void {
  if (seededSpaces.has(spaceId)) return;
  seededSpaces.add(spaceId);
  const base = {
    spaceId,
    spaceName: "Wealth Building",
    spaceCategory: "Finance",
    hostName: "Aisha Aminu",
  };
  for (let i = 1; i <= 3; i += 1) {
    rooms.set(`${spaceId}-live-${i}`, {
      ...base,
      id: `${spaceId}-live-${i}`,
      title: "Women & Financial Independence",
      status: "live",
      startsAt: iso(-45 * 60_000),
      createdAt: iso(-45 * 60_000),
      listenerCount: 24,
      interestedCount: 24,
      replyCount: 26,
      likeCount: 112,
      speakers: SPEAKER_CANDIDATES.slice(0, 3),
    });
    rooms.set(`${spaceId}-up-${i}`, {
      ...base,
      id: `${spaceId}-up-${i}`,
      title: "Women & Financial Independence",
      status: "upcoming",
      startsAt: tomorrowAt19(),
      createdAt: iso(-45 * 60_000),
      listenerCount: 0,
      interestedCount: 24,
      replyCount: 26,
      likeCount: 112,
      speakers: SPEAKER_CANDIDATES.slice(0, 3),
    });
  }
}

/* A Wealth Building room that starts a few minutes after load (for the starting-soon reminder). */
rooms.set("room-soon", {
  id: "room-soon",
  spaceId: "space-1",
  spaceName: "Wealth Building",
  spaceCategory: "Finance",
  title: "Saving for your first property",
  hostName: "Aisha Aminu",
  status: "upcoming",
  startsAt: iso(25 * 60_000),
  createdAt: iso(-2 * 3_600_000),
  listenerCount: 0,
  interestedCount: 38,
  replyCount: 4,
  likeCount: 19,
  speakers: SPEAKER_CANDIDATES.slice(0, 2),
});

/** Every live or upcoming room, across spaces, starting before `before`. */
export function roomsStartingBeforeMock(before: string): LiveRoom[] {
  return [...rooms.values()].filter((r) => (r.status === "upcoming" || r.status === "live") && r.startsAt < before);
}

export function listRoomsMock(
  spaceId: string,
  status: "live" | "upcoming"
): LiveRoom[] {
  seed(spaceId);
  return [...rooms.values()]
    .filter((r) => r.spaceId === spaceId && r.status === status)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
}

export function createRoomMock(input: LiveRoomInput): LiveRoom {
  seed(input.spaceId);
  counter += 1;
  const speakers = SPEAKER_CANDIDATES.filter((p) =>
    input.speakerIds.includes(p.id)
  );
  const room: LiveRoom = {
    id: `room-${counter}`,
    spaceId: input.spaceId,
    spaceName: input.spaceName,
    spaceCategory: input.spaceCategory,
    title: input.title,
    hostName: SELF_NAME,
    status: input.mode === "now" ? "live" : "upcoming",
    startsAt: input.scheduledAt ?? new Date().toISOString(),
    createdAt: new Date().toISOString(),
    listenerCount: 0,
    interestedCount: 0,
    replyCount: 0,
    likeCount: 0,
    speakers,
  };
  rooms.set(room.id, room);
  return room;
}

export function toggleRoomLikeMock(roomId: string): void {
  const room = rooms.get(roomId);
  if (!room) throw new Error("Live room not found");
  const likedByMe = !room.likedByMe;
  rooms.set(roomId, { ...room, likedByMe, likeCount: Math.max(0, room.likeCount + (likedByMe ? 1 : -1)) });
}

export function endRoomMock(roomId: string): void {
  const room = rooms.get(roomId);
  if (room) rooms.set(roomId, { ...room, status: "ended" });
}

const LISTENERS = [
  "Joy",
  "Aleema",
  "Anna",
  "Anifa",
  "Bisi",
  "Chioma",
  "Dami",
  "Efe",
  "Folake",
  "Gift",
  "Hauwa",
  "Ife",
  "Jumoke",
  "Kemi",
  "Lara",
  "Mide",
  "Ngozi",
  "Ola",
  "Peju",
  "Qudus",
  "Rola",
  "Sade",
  "Titi",
  "Uche",
  "Vera",
  "Wunmi",
];

const SEED_MESSAGES: RoomChatMessage[] = [
  ["Kehinde", "2:14 PM", "This panel is SO needed — thank you for hosting 🙌"],
  ["Zara Okafor", "2:15 PM", "Audio cut briefly around the 40 min mark"],
  [
    "Maryam Williams",
    "2:16 PM",
    "So needed this! Thank you 💜 best session yet",
  ],
  [
    "Nadia Ikeji",
    "2:16 PM",
    "Amazing content — exactly what I was looking for",
  ],
  [
    "Sofia Alakija",
    "2:17 PM",
    "Q: how do you handle imposter syndrome early career?",
  ],
  ["Keisha Moore", "2:18 PM", "The Q&A is my favorite part 🔥 keep going!"],
].map(([authorName, sentAt, text], i) => ({
  id: `m${i}`,
  authorName: authorName as string,
  sentAt: sentAt as string,
  text: text as string,
  audience: "everyone" as const,
}));

export function getRoomMock(roomId: string): LiveRoomDetail | null {
  const room = rooms.get(roomId);
  if (!room) {
    const spaceId = roomId.split("-live-")[0] ?? roomId.split("-up-")[0];
    if (spaceId) seed(spaceId);
  }
  const found = rooms.get(roomId);
  if (!found) return null;

  const speakers: RoomParticipant[] = [
    {
      id: "u-aisha",
      name: "Aisha Aminu",
      role: "speaker",
      muted: false,
      speaking: true,
      handRaised: false,
      isSelf: false,
    },
    {
      id: "u-self",
      name: `${SELF_NAME} (You)`,
      role: "host",
      muted: true,
      speaking: false,
      handRaised: false,
      isSelf: true,
    },
    ...found.speakers.slice(0, 2).map<RoomParticipant>((p) => ({
      id: `u-${p.id}`,
      name: p.name,
      role: "speaker",
      muted: true,
      speaking: false,
      handRaised: false,
      isSelf: false,
    })),
  ];
  const listeners = LISTENERS.map<RoomParticipant>((name, i) => ({
    id: `l-${i}`,
    name,
    role: "listener",
    muted: true,
    speaking: false,
    handRaised: i < 3,
    isSelf: false,
  }));

  return {
    ...found,
    participants: [...speakers, ...listeners],
    messages: roomId.includes("-live-") ? SEED_MESSAGES : [],
  };
}
