import type {Book, Photo} from './types';

export type CommunityAuthor = {
  id: string;
  username: string;
  name: string;
  bio: string;
  avatarColor: string;
};

export type CommunityPost = {
  id: string;
  bookId: string;
  title: string;
  caption: string;
  category: string;
  allowDownload: boolean;
  createdAt: string;
  author: CommunityAuthor;
  cover: {src: string; width: number; height: number; title: string};
  photoCount: number;
  likeCount: number;
  saveCount: number;
  commentCount: number;
  downloadCount: number;
  liked: boolean;
  saved: boolean;
  isOwner: boolean;
  reportCount?: number;
};

export type CommunityComment = {
  id: string;
  body: string;
  createdAt: string;
  author: Pick<CommunityAuthor, 'id'|'username'|'name'|'avatarColor'>;
  canDelete: boolean;
};

export type CommunityDetail = {post: CommunityPost; book: Book; photos: Photo[]};
export type CommunityPage = {posts: CommunityPost[]; nextCursor: string|null};
export type CommunityComments = {comments: CommunityComment[]; nextCursor: string|null};
export type CommunityReaction = Pick<CommunityPost, 'likeCount'|'saveCount'|'liked'|'saved'>;
export type CommunityProfile = {user: CommunityAuthor; postCount: number; likeCount: number};
