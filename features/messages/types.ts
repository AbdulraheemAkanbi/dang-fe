import type { Attachment, ChatMessage } from "@/features/inner-circle/types";

export type { Attachment, ChatMessage };

export type ConversationKind = "member" | "team";

export interface Participant {
  /** Members-store id for members, admin id for the team. */
  id: string;
  name: string;
  avatarUrl?: string;
  /** "Dang Leader" for members, the role for admins. */
  subtitle: string;
  /** Link target for "View profile" (members only). */
  memberId?: string;
}

export interface Conversation {
  id: string;
  kind: ConversationKind;
  with: Participant;
  /** The signed-in admin's chat user id (to tell her messages apart). */
  meId: string;
  messages: ChatMessage[];
  unread: number;
  muted: boolean;
}

export interface ConversationSummary {
  id: string;
  kind: ConversationKind;
  with: Participant;
  preview: string;
  lastAt: string;
  lastFromMe: boolean;
  unread: number;
  muted: boolean;
}

export interface SendInput {
  body: string;
  attachments: Attachment[];
  imageUrl?: string;
}
