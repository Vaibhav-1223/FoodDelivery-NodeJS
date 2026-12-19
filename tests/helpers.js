const http = require('http');
const { PassThrough } = require('stream');

/**
 * Invokes an Express app in-process without opening a TCP socket.
 */
function invokeApp(app, method, url, rawBody, headers = {}) {
  return new Promise((resolve, reject) => {
    const socket = new PassThrough();
    const req = new http.IncomingMessage(socket);
    req.method = method;
    req.url = url;
    req.headers = Object.fromEntries(
      Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v])
    );

    if (rawBody !== undefined && rawBody !== null) {
      const payload =
        typeof rawBody === 'string'
          ? Buffer.from(rawBody)
          : Buffer.from(JSON.stringify(rawBody));
      if (!req.headers['content-type']) {
        req.headers['content-type'] = 'application/json';
      }
      req.headers['content-length'] = String(payload.length);
      process.nextTick(() => {
        req.push(payload);
        req.push(null);
      });
    } else {
      process.nextTick(() => req.push(null));
    }

    const res = new http.ServerResponse(req);
    const chunks = [];

    res.write = (chunk, encoding, cb) => {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      }
      if (typeof cb === 'function') cb();
      return true;
    };

    res.end = (chunk, encoding, cb) => {
      if (chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      }
      resolve({
        status: res.statusCode,
        headers: res.getHeaders(),
        body: Buffer.concat(chunks).toString('utf8'),
      });
      if (typeof cb === 'function') cb();
      return res;
    };

    try {
      app.handle(req, res, reject);
    } catch (err) {
      reject(err);
    }
  });
}

function saveOriginalMethods(model, methodNames) {
  return Object.fromEntries(methodNames.map((name) => [name, model[name]]));
}

function restoreOriginalMethods(model, saved) {
  for (const [name, fn] of Object.entries(saved)) {
    model[name] = fn;
  }
}

module.exports = {
  invokeApp,
  saveOriginalMethods,
  restoreOriginalMethods,
};
