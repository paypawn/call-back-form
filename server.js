// Universal Standalone Node.js Server
// Works out-of-the-box on Zeabur, Azure App Service (Free F1), Koyeb, Serv00, Railway, Render, cPanel, or local `npm start`
// Zero external server dependencies (uses built-in Node.js http/fs/path)

const http = require('http');
const fs = require('fs');
const path = require('path');

const routes = {
  auth: require('./api/auth'),
  content: require('./api/content'),
  submit: require('./api/submit'),
  leads: require('./api/leads'),
  track: require('./api/track'),
  analytics: require('./api/analytics'),
  geo: require('./api/geo'),
  'send-email': require('./api/send-email')
};

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'SAMEORIGIN',
  'X-XSS-Protection': '1; mode=block',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
};

const INDEX_HTML_PATH = path.join(__dirname, 'index.html');
const ADMIN_HTML_PATH = path.join(__dirname, 'admin.html');

function readRequestBody(req, maxBytes = 2 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
      return resolve('');
    }

    const chunks = [];
    let totalBytes = 0;

    req.on('data', (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > maxBytes) {
        req.destroy();
        return reject(new Error('Payload too large'));
      }
      chunks.push(chunk);
    });

    req.on('end', () => {
      resolve(Buffer.concat(chunks).toString('utf8'));
    });

    req.on('error', reject);
  });
}

function wrapResponse(nodeRes) {
  let statusCode = 200;

  for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
    nodeRes.setHeader(k, v);
  }

  const resWrapper = {
    setHeader(key, value) {
      nodeRes.setHeader(key, value);
      return resWrapper;
    },
    status(code) {
      statusCode = code;
      return resWrapper;
    },
    json(data) {
      if (!nodeRes.headersSent) {
        nodeRes.statusCode = statusCode;
        nodeRes.setHeader('Content-Type', 'application/json; charset=utf-8');
        nodeRes.end(JSON.stringify(data));
      }
      return resWrapper;
    },
    send(data) {
      if (!nodeRes.headersSent) {
        nodeRes.statusCode = statusCode;
        const body = typeof data === 'object' ? JSON.stringify(data) : String(data || '');
        nodeRes.end(body);
      }
      return resWrapper;
    },
    end(chunk) {
      if (!nodeRes.headersSent) {
        nodeRes.statusCode = statusCode;
        nodeRes.end(chunk);
      }
      return resWrapper;
    }
  };

  return resWrapper;
}

function serveHtmlFile(filePath, nodeRes) {
  fs.readFile(filePath, 'utf8', (err, html) => {
    if (err) {
      nodeRes.statusCode = 500;
      nodeRes.setHeader('Content-Type', 'text/plain; charset=utf-8');
      return nodeRes.end('Failed to load page');
    }
    nodeRes.statusCode = 200;
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) {
      nodeRes.setHeader(k, v);
    }
    nodeRes.setHeader('Content-Type', 'text/html; charset=utf-8');
    nodeRes.end(html);
  });
}

function createAppServer() {
  return http.createServer(async (nodeReq, nodeRes) => {
    try {
      const host = nodeReq.headers.host || 'localhost';
      const parsedUrl = new URL(nodeReq.url || '/', `http://${host}`);
      const pathname = parsedUrl.pathname;

      // 1. API Routes (/api/*)
      if (pathname.startsWith('/api/')) {
        const endpoint = pathname.slice('/api/'.length).replace(/\/+$/, '').split('/')[0];
        const handler = routes[endpoint];

        if (!handler) {
          nodeRes.statusCode = 404;
          nodeRes.setHeader('Content-Type', 'application/json; charset=utf-8');
          return nodeRes.end(JSON.stringify({ error: 'Not Found', message: `Unknown endpoint: ${pathname}` }));
        }

        const rawBody = await readRequestBody(nodeReq);
        let body = rawBody;
        const contentType = (nodeReq.headers['content-type'] || '').toLowerCase();
        if (rawBody && contentType.includes('application/json')) {
          try {
            body = JSON.parse(rawBody);
          } catch (e) {
            body = {};
          }
        }

        const query = {};
        parsedUrl.searchParams.forEach((value, key) => {
          query[key] = value;
        });

        // Attach Express/Vercel compatible properties on req
        nodeReq.query = query;
        nodeReq.body = body;

        const resWrapper = wrapResponse(nodeRes);
        await handler(nodeReq, resWrapper);
        if (!nodeRes.writableEnded) {
          nodeRes.end();
        }
        return;
      }

      // 2. Favicon
      if (pathname === '/favicon.ico') {
        nodeRes.statusCode = 204;
        return nodeRes.end();
      }

      // 3. Admin Dashboard
      if (pathname === '/admin' || pathname === '/admin/' || pathname === '/admin.html') {
        return serveHtmlFile(ADMIN_HTML_PATH, nodeRes);
      }

      // 4. Public Callback Form (handles /, /index.html, and /:TransactionID URLs)
      return serveHtmlFile(INDEX_HTML_PATH, nodeRes);
    } catch (err) {
      console.error('[SERVER ERROR]:', err);
      if (!nodeRes.headersSent) {
        nodeRes.statusCode = err.message === 'Payload too large' ? 413 : 500;
        nodeRes.setHeader('Content-Type', 'application/json; charset=utf-8');
        nodeRes.end(JSON.stringify({ error: 'Server Error', message: err.message }));
      }
    }
  });
}

if (require.main === module) {
  const PORT = parseInt(process.env.PORT || '3000', 10);
  const server = createAppServer();
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Callback Form & Admin Server running at http://localhost:${PORT}`);
  });
}

module.exports = { createAppServer, routes };
