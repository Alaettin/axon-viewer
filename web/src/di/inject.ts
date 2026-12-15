import { inject, type App, type InjectionKey } from 'vue';
import { ADMIN_STORE, AUTH_STORE } from './keys';
import type { AuthStore } from './authStore';
import type { AdminStore } from '../stores/adminStore';

/** Holt eine Abhängigkeit und meldet laut, wenn sie nicht bereitgestellt wurde. */
export function injectStrict<T>(key: InjectionKey<T>): T {
  const value = inject(key);
  if (value === undefined) throw new Error(`Nicht bereitgestellt: ${String(key.description ?? key)}`);
  return value;
}

export function provideStores(app: App, stores: { auth: AuthStore; admin: AdminStore }): void {
  app.provide(AUTH_STORE, stores.auth);
  app.provide(ADMIN_STORE, stores.admin);
}

export const useAuthStore = () => injectStrict(AUTH_STORE);
export const useAdminStore = () => injectStrict(ADMIN_STORE);
