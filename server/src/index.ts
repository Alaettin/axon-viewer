import { buildApp } from './app';
import { loadEnv } from './env';

const env = loadEnv();
const app = await buildApp({ env, logger: true });
await app.listen({ port: env.port, host: '0.0.0.0' });
