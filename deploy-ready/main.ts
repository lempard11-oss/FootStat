// Deno Deploy entrypoint
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { server } = require('./server.js');
const port = Number((globalThis.process && process.env.PORT) || 8000);
server.listen(port, '0.0.0.0');
