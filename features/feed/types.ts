/** The members' Home feed, as admins see it (`/posts/*`). */

export type FeedTab = "for_you" | "following";
export type ThreadSort = "recent" | "relevant";

export interface FeedAuthor {
  /** null for anonymous posts (the feed never names her). */
  id: string | null;
  name: string;
  handle?: string;
  avatarUrl?: string;
  verified: boolean;
  /** The API's author badge (ADMIN, …), shown as the tick's label. */
  badge?: string;
  /** Membership tier code (BABY, BOSS, LEADER, INNER_CIRCLE…), when the API sends it. */
  tier?: string;
  /** Posted by the team as DANG. */
  isDang: boolean;
}

export interface FeedMedia {
  url: string;
  kind: "image" | "video";
}

export interface FeedPost {
  id: string;
  parentId?: string;
  /** Plain text (Dang Hub pieces arrive as HTML and are flattened). */
  body: string;
  /** Dang Hub pieces (ARTICLE, VIDEO, AUDIO) carry a title and a cover. */
  hub?: { type: string; title: string; coverUrl?: string };
  createdAt: string;
  anonymous: boolean;
  author: FeedAuthor;
  space?: { id?: string; name: string };
  hashtags: string[];
  media: FeedMedia[];
  likes: number;
  replies: number;
  reposts: number;
  saves: number;
  views: number;
  liked: boolean;
  saved: boolean;
  reposted: boolean;
  pinned: boolean;
  reportCount: number;
  status?: string;
  /** "Kemi, Chidera and 12 others replied". */
  repliers: { name: string; avatarUrl?: string }[];
}

export interface FeedPage {
  items: FeedPost[];
  nextCursor: string | null;
  hasNext: boolean;
}

export interface Thread extends FeedPage {
  post: FeedPost;
}

export interface TrendingTag {
  tag: string;
  posts: number;
  title?: string;
}

export interface TrendingSpace {
  id: string;
  name: string;
  newMembers: number;
  members?: number;
}

export interface Trending {
  hashtags: TrendingTag[];
  spaces: TrendingSpace[];
}

export interface NearbyMember {
  id: string;
  name: string;
  avatarUrl?: string;
  headline?: string;
  place?: string;
  following: boolean;
}

export interface Nearby {
  items: NearbyMember[];
  total: number;
}

export type PostAs = "dang" | "me";

export interface CreateFeedPostInput {
  as: PostAs;
  body: string;
  /** Leave out for All Sisters. */
  spaceId?: string;
  anonymous?: boolean;
  /** Photos (as yourself only). */
  files?: File[];
  parentId?: string;
}
