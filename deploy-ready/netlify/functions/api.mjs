// Netlify Functions (v2) адаптер: Request/Response <-> наш Node-сервер (server.js)
import { createRequire } from 'node:module';
import { Readable } from 'node:stream';

const require = createRequire(import.meta.url);
const { server } = require('../../server.js');

function toNodeRequest(req) {
  const nodeReq = new Readable({ read() {} });
  // В Netlify URL приходит абсолютный; на всякий случай — относительно.
  let u;
  try {
    u = new URL(req.url, 'http://localhost');
  } catch {
    u = new URL('http://localhost' + req.url);
  }
  nodeReq.url = u.pathname + u.search;
  nodeReq.method = req.method || 'GET';
  nodeReq.headers = {};
  for (const [k, v] of req.headers) nodeReq.headers[k.toLowerCase()] = v;
  nodeReq.push(null);
  return nodeReq;
}

function callServer(nodeReq) {
  return new Promise((resolve) => {
    let status = 200;
    const headers = {};
    const chunks = [];
    const nodeRes = {
      writeHead(code, h) {
        status = code;
        if (h && typeof h === 'object') {
          for (const k of Object.keys(h)) {
            if (k.toLowerCase() === 'content-length') continue;
            headers[k] = String(h[k]);
          }
        }
        return this;
      },
      setHeader(k, v) {
        if (k.toLowerCase() === 'content-length') return this;
        headers[k] = String(v);
        return this;
      },
      getHeader(k) {
        const key = Object.keys(headers).find((x) => x.toLowerCase() === String(k).toLowerCase());
        return key ? headers[key] : undefined;
      },
      write(chunk, enc) {
        if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), enc || 'utf8'));
        return true;
      },
      end(chunk, enc) {
        if (chunk && typeof chunk !== 'function') this.write(chunk, enc);
        resolve({ status, headers, body: Buffer.concat(chunks) });
        return this;
      },
    };
    server.emit('request', nodeReq, nodeRes);
  });
}

export default async (req) => {
  try {
    const nodeReq = toNodeRequest(req);
    const { status, headers, body } = await callServer(nodeReq);
    return new Response(body.length ? body : null, { status, headers });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: err && err.message ? err.message : String(err) }), {
      status: 500,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  }
};

export const config = {
  // все пути, которых нет среди статики (public/), идут в функцию
  path: '/*',
  preferStatic: true,
};
