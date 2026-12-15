// Bündelt den Dienst samt @axon-viewer/shared (TypeScript-Quelle) in dist/index.js.
// Alle übrigen Abhängigkeiten bleiben extern und kommen zur Laufzeit aus node_modules.
import { build } from 'esbuild';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const external = Object.keys(pkg.dependencies).filter((d) => d !== '@axon-viewer/shared');

await build({
  entryPoints: ['src/index.ts'],
  outfile: 'dist/index.js',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  external: [...external, '@fastify/*'],
  sourcemap: true,
  logLevel: 'info',
});
