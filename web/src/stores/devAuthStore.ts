import { computed, readonly, ref } from 'vue';
import { jwtDecode } from 'jwt-decode';
import { viewerApi } from '../api/viewerApi';
import type { AuthStore, AuthUser } from '../di/authStore';

const STORAGE_KEY = 'axon-viewer.token';

interface Claims {
  sub: string;
  name?: string;
  role?: string;
  exp?: number;
}

function validClaims(token: string | null): Claims | null {
  if (!token) return null;
  try {
    const c = jwtDecode<Claims>(token);
    if (c.exp && c.exp * 1000 <= Date.now()) return null;
    return c;
  } catch {
    return null;
  }
}

/** Anmeldung gegen den einen Zugang aus .env des Dienstes. Token liegt im localStorage. */
export function createDevAuthStore(storage: Storage = localStorage): AuthStore {
  const token = ref<string | null>(null);
  const user = ref<AuthUser | null>(null);
  let expiryTimer: ReturnType<typeof setTimeout> | undefined;

  const apply = (t: string | null) => {
    const claims = validClaims(t);
    clearTimeout(expiryTimer);
    if (!claims || !t) {
      token.value = null;
      user.value = null;
      storage.removeItem(STORAGE_KEY);
      return;
    }
    token.value = t;
    user.value = { name: claims.name ?? claims.sub, role: claims.role ?? 'admin' };
    storage.setItem(STORAGE_KEY, t);
    if (claims.exp) expiryTimer = setTimeout(() => apply(null), Math.min(claims.exp * 1000 - Date.now(), 2 ** 31 - 1));
  };

  apply(storage.getItem(STORAGE_KEY));

  return {
    user: readonly(user),
    isAuthenticated: computed(() => user.value !== null),
    async login(username, password) {
      const { token: t } = await viewerApi.login(username, password);
      apply(t);
    },
    logout: () => apply(null),
    getAccessToken: () => (validClaims(token.value) ? token.value : null),
  };
}
