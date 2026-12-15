import { existsSync, readFileSync } from 'node:fs';
import { dirname, isAbsolute, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'dotenv';

/** Ordner server/, unabhängig davon, ob aus src/ (tsx) oder dist/ (gebaut) gestartet wird. */
export const SERVER_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const ROOT_DIR = resolve(SERVER_DIR, '..');

export interface Env {
  adminUser: string;
  adminPassword: string;
  jwtSecret: string;
  port: number;
  dataDir: string;
  webDist: string;
}

/**
 * Liest .env aus dem Projektordner. Gesetzte Umgebungsvariablen haben Vorrang, damit Container
 * und Tests eigene Werte mitgeben können.
 */
export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const file = resolve(ROOT_DIR, '.env');
  const fromFile = existsSync(file) ? parse(readFileSync(file)) : {};
  const get = (key: string): string | undefined => source[key] ?? fromFile[key];

  const required = (key: string): string => {
    const v = get(key);
    if (!v) throw new Error(`${key} fehlt in .env`);
    return v;
  };

  const dataDirRaw = get('DATA_DIR') ?? 'data';
  return {
    adminUser: required('ADMIN_USER'),
    adminPassword: required('ADMIN_PASSWORD'),
    jwtSecret: required('JWT_SECRET'),
    port: Number(get('PORT') ?? 3240),
    dataDir: isAbsolute(dataDirRaw) ? dataDirRaw : resolve(SERVER_DIR, dataDirRaw),
    webDist: resolve(ROOT_DIR, 'web', 'dist'),
  };
}
