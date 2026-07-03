---
name: Preview gating must cover persistence + read endpoints
description: Anonymous-preview access control leaks if full content is stored and re-served via read endpoints
---

# Preview gating: gate generation AND persistence AND reads

Gating only the *generation* response is not enough to keep anonymous users on a preview.
If a generation endpoint serves a preview but persists the FULL content, any unauthenticated
read/history endpoint that returns stored rows re-exposes the full content — bypassing the preview.

**Why:** In this app, generation endpoints (chat, rewrite, quiz, study-guide, student-test, podcast)
computed `fullX`, served `preview` to anonymous users, but wrote `fullX` to the DB. The chat
history endpoint (session-scoped) and the global list GETs (`/api/rewrites`, `/api/quizzes`,
`/api/study-guides`, `/api/student-tests`, `/api/podcasts`) returned raw stored rows with no auth,
so an anonymous user could read the full text they were only supposed to preview.

**How to apply:**
1. Persist the *served* value (preview for anonymous, full for signed-in), not the raw full value.
2. Gate global read/list endpoints by access level (return `[]` or preview-transform for anonymous).
   The frontend here uses POST responses for display and only invalidates these GET query keys, so
   returning `[]` to anonymous does not break the UI.
3. Access is decided by `canAccessFeature(user)` / `canAccessHelper(user)` where user comes from the
   Clerk Bearer token (see server/clerkAuth.ts). Anonymous = no full access = preview only.
