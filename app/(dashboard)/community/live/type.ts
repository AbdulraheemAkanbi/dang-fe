export type LiveRoomStatus = "live" | "upcoming" | "ended";
export type LiveTab = Exclude<LiveRoomStatus, "ended">;
export type StartMode = "now" | "later";
export type ParticipantRole = "host" | "speaker" | "listener";
export type ChatAudience = "everyone" | "speakers";

export interface Person {
  id: string;
  name: string;
  username: string;
  avatarUrl?: string;
}

export interface LiveRoom {
  id: string;
  spaceId: string;
  spaceName: string;
  spaceCategory: string;
  title: string;
  hostName: string;
  hostAvatarUrl?: string;
  status: LiveRoomStatus;
  /** ISO. When `upcoming`: the scheduled start. When `live`: when it started. */
  startsAt: string;
  createdAt: string;
  listenerCount: number;
  interestedCount: number;
  replyCount: number;
  likeCount: number;
  /** The signed-in admin has liked the session post. */
  likedByMe?: boolean;
  speakers: Person[];
}

export interface RoomParticipant {
  id: string;
  name: string;
  avatarUrl?: string;
  role: ParticipantRole;
  muted: boolean;
  speaking: boolean;
  handRaised: boolean;
  isSelf: boolean;
  /** Camera, when it's on (Daily call). */
  videoTrack?: MediaStreamTrack;
  /** Shared screen, when sharing (Daily call). */
  screenTrack?: MediaStreamTrack;
}

export interface RoomChatMessage {
  id: string;
  authorName: string;
  avatarUrl?: string;
  text: string;
  sentAt: string;
  audience: ChatAudience;
}

export interface LiveRoomDetail extends LiveRoom {
  participants: RoomParticipant[];
  messages: RoomChatMessage[];
}

export interface LiveRoomInput {
  spaceId: string;
  spaceName: string;
  spaceCategory: string;
  title: string;
  mode: StartMode;
  /** null when starting now */
  scheduledAt: string | null;
  speakerIds: string[];
}
