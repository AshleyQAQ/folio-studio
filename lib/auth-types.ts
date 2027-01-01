export type AccountUser = {
  id: string;
  username: string;
  name: string;
  bio: string;
  avatarColor: string;
};

export const AVATAR_COLORS = ['#a65139', '#63764d', '#4f7381', '#876a8d', '#9b7d49', '#52646a'] as const;
