import type { Ref } from 'vue';

export interface AuthUser {
  name: string;
  role: string;
}

/**
 * Vertrag jedes Auth-Stores. Heute gibt es nur den Development-Store mit Zugang aus .env;
 * ein OIDC-Store (oidc-client-ts) kann ihn später ersetzen, ohne dass Seiten sich ändern.
 */
export interface AuthStore {
  readonly user: Readonly<Ref<AuthUser | null>>;
  readonly isAuthenticated: Readonly<Ref<boolean>>;
  login(username: string, password: string): Promise<void>;
  logout(): void;
  getAccessToken(): string | null;
}
