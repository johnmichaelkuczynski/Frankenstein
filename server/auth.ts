import type { User } from "@shared/schema";

export function isAdmin(user: User | null): boolean {
  return user?.username === 'jmkuczynski' || user?.email === 'jmkuczynski@yahoo.com';
}

// Every signed-in (Clerk) user has full access. Anonymous visitors get a preview.
export function canAccessFeature(user: User | null): boolean {
  return !!user;
}

export function getPreviewResponse(fullResponse: string, _isUnregistered: boolean): string {
  const responseString = String(fullResponse || '');
  const words = responseString.split(' ');
  const previewWords = words.slice(0, 200);
  const previewText = previewWords.join(' ') + '...';
  return previewText + '\n\n[PREVIEW - Sign in with Google to see the complete response.]';
}
