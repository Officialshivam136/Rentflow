import { cookies } from "next/headers";
import { getMockStore } from "./mock-db";
import { Profile, Role } from "./types";

export const MOCK_SESSION_COOKIE = "rentflow_mock_session";

export async function getCurrentProfile(): Promise<Profile | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(MOCK_SESSION_COOKIE)?.value;
  const store = getMockStore();

  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as { profileId?: string; role?: Role };
    if (parsed.profileId) {
      const found = store.profiles.find((p) => p.id === parsed.profileId);
      if (found) return found;
    }
    if (parsed.role) {
      const byRole = store.profiles.find((p) => p.role === parsed.role);
      if (byRole) return byRole;
    }
  } catch {
    return null;
  }

  return null;
}
