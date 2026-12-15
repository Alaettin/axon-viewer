import type { InjectionKey } from 'vue';
import type { AuthStore } from './authStore';
import type { AdminStore } from '../stores/adminStore';

export const AUTH_STORE: InjectionKey<AuthStore> = Symbol('AuthStore');
export const ADMIN_STORE: InjectionKey<AdminStore> = Symbol('AdminStore');
