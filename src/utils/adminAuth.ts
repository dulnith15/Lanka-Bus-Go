/**
 * Server-Backed Admin Authentication Utility
 * Verifies administrator passwords and maintains sessions via /api/admin/* endpoints.
 * Zero passwords, default credentials, or cryptographic secrets are stored in client source code.
 */

const SESSION_KEY_TOKEN = 'sl_bus_admin_session_token_v2';

interface StoredClientSession {
  token: string;
  expiresAt: number;
}

function getStoredSession(): StoredClientSession | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(SESSION_KEY_TOKEN);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredClientSession;
    if (!parsed?.token || !parsed?.expiresAt || Date.now() > parsed.expiresAt) {
      sessionStorage.removeItem(SESSION_KEY_TOKEN);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function getAdminAuthHeaders(): Record<string, string> {
  const session = getStoredSession();
  if (session?.token) {
    return { Authorization: `Bearer ${session.token}` };
  }
  return {};
}

export function isAdminLoggedIn(): boolean {
  return Boolean(getStoredSession());
}

export async function verifyAdminSessionWithServer(): Promise<boolean> {
  try {
    const res = await fetch('/api/admin/session', {
      credentials: 'include',
      headers: getAdminAuthHeaders()
    });
    if (!res.ok) return false;
    const data = await res.json();
    if (!data?.authenticated) {
      try {
        sessionStorage.removeItem(SESSION_KEY_TOKEN);
      } catch {
        // ignore
      }
      return false;
    }
    return true;
  } catch {
    return isAdminLoggedIn();
  }
}

export async function loginAdmin(password: string): Promise<{ success: boolean; error?: string }> {
  if (!password || !password.trim()) {
    return { success: false, error: 'Password cannot be empty' };
  }

  try {
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password })
    });
    const data = await res.json();
    if (!res.ok || !data?.success) {
      return { success: false, error: data?.error || 'Invalid admin password' };
    }
    if (data.token) {
      sessionStorage.setItem(
        SESSION_KEY_TOKEN,
        JSON.stringify({
          token: data.token,
          expiresAt: data.expiresAt || Date.now() + 1000 * 60 * 60 * 4
        })
      );
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error while verifying admin password' };
  }
}

export async function logoutAdmin(): Promise<void> {
  try {
    await fetch('/api/admin/logout', {
      method: 'POST',
      credentials: 'include',
      headers: getAdminAuthHeaders()
    });
  } catch {
    // ignore network failure on logout
  }
  try {
    sessionStorage.removeItem(SESSION_KEY_TOKEN);
  } catch {
    // ignore
  }
}

export async function changeAdminPassword(
  currentPassword: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  if (!newPassword || newPassword.trim().length < 6) {
    return { success: false, error: 'New password must be at least 6 characters long.' };
  }

  try {
    const res = await fetch('/api/admin/change-password', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...getAdminAuthHeaders()
      },
      body: JSON.stringify({ currentPassword, newPassword })
    });
    const data = await res.json();
    if (!res.ok || !data?.success) {
      return { success: false, error: data?.error || 'Failed to update admin password.' };
    }
    return { success: true };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Network error while changing password.' };
  }
}
