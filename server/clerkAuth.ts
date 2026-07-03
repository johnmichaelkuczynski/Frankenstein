// Clerk-based authentication (Google login). Replaces the old username/password system.
// See integrations: Clerk. Verifies the session token sent by the frontend and maps
// the Clerk user to a local user row so existing per-user data keeps working.
import { verifyToken, createClerkClient } from "@clerk/backend";
import { storage } from "./storage";
import type { User } from "@shared/schema";

const secretKey = process.env.CLERK_SECRET_KEY;
const clerkClient = secretKey ? createClerkClient({ secretKey }) : null;

export async function getAuthUser(req: any): Promise<User | null> {
  try {
    if (!secretKey) return null;

    const authHeader: string = req.headers?.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : null;
    if (!token) return null;

    const claims: any = await verifyToken(token, { secretKey });
    const clerkId: string | undefined = claims?.sub;
    if (!clerkId) return null;

    let user = await storage.getUserByClerkId(clerkId);
    if (user) return user;

    // First login for this Clerk user — create a local record.
    let email: string | null = claims?.email || null;
    let username: string | null = null;

    if (clerkClient) {
      try {
        const clerkUser = await clerkClient.users.getUser(clerkId);
        email =
          clerkUser.emailAddresses?.find((e) => e.id === clerkUser.primaryEmailAddressId)
            ?.emailAddress ||
          clerkUser.emailAddresses?.[0]?.emailAddress ||
          email;
        username =
          clerkUser.username ||
          (email ? email.split("@")[0] : null) ||
          [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") ||
          null;
      } catch {
        // fall through to defaults below
      }
    }

    let base = (username || (email ? email.split("@")[0] : `user_${clerkId.slice(-8)}`)).trim();
    if (!base) base = `user_${clerkId.slice(-8)}`;

    // Ensure username uniqueness against the local table.
    let finalUsername = base;
    let n = 0;
    while (await storage.getUserByUsername(finalUsername)) {
      n++;
      finalUsername = `${base}${n}`;
    }

    user = await storage.createUser({ clerkId, username: finalUsername, email });
    return user;
  } catch {
    return null;
  }
}
