import type { User } from "@shared/schema";

export function isAdmin(user: User | null): boolean {
  if (!user) return false;
  return user.username === 'jmkuczynski' || user.email === 'jmkuczynski@yahoo.com';
}

// Every signed-in (Clerk) user has full access. Anonymous visitors get a preview.
export function canAccessFeature(user: User | null, _creditCost?: number): boolean {
  return !!user;
}

export function getPreviewText(text: string, wordLimit: number = 200): string {
  const words = text.split(/\s+/);
  if (words.length <= wordLimit) return text;

  return words.slice(0, wordLimit).join(' ') + '...\n\n[PREVIEW - Sign in with Google to see the complete content.]';
}
