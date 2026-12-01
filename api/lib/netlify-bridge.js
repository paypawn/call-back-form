// Netlify Functions Bridge
// Adapts AWS Lambda (event, context) into Express/Vercel-compatible (req, res)

function createNetlifyHandler(handlerFn) {
  return async (event, context) => {
    const normalizedHeaders = {};
    if (event.headers) {
      for (const [k, v] of Object.entries(event.headers)) {
        if (v !== undefined) normalizedHeaders[k.toLowerCase()] = v;
      }
    }

    let rawBody = event.body || '';
    if (event.isBase64Encoded && rawBody) {
      rawBody = Buffer.from(rawBody, 'base64').toString('utf8');
    }

    let parsedBody = rawBody;
    const contentType = (normalizedHeaders['content-type'] || '').toLowerCase();
    if (rawBody && contentType.includes('application/json')) {
      try {
        parsedBody = JSON.parse(rawBody);
      } catch (e) {
        parsedBody = rawBody;
      }
    }

    const req = {
      method: (event.httpMethod || 'GET').toUpperCase(),
      headers: normalizedHeaders,
      query: event.queryStringParameters || {},
      body: parsedBody,
      url: event.rawUrl || event.path || '/'
    };

    let statusCode = 200;
    const responseHeaders = {};
    let responseBody = '';

    const res = {
      setHeader(key, value) {
        if (value !== undefined) {
          responseHeaders[key] = Array.isArray(value) ? value.join(', ') : String(value);
        }
        return res;
      },
      status(code) {
        statusCode = code;
        return res;
      },
      json(data) {
        if (!responseHeaders['Content-Type']) {
          responseHeaders['Content-Type'] = 'application/json; charset=utf-8';
        }
        responseBody = JSON.stringify(data);
        return res;
      },
      send(data) {
        responseBody = typeof data === 'object' ? JSON.stringify(data) : String(data || '');
        return res;
      },
      end(chunk) {
        if (chunk !== undefined) {
          responseBody = String(chunk);
        }
        return res;
      }
    };

    try {
      await handlerFn(req, res);
      return {
        statusCode,
        headers: responseHeaders,
        body: responseBody
      };
    } catch (err) {
      console.error('[NETLIFY FUNCTION ERROR]:', err);
      return {
        statusCode: 500,
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ error: 'Internal Server Error', message: err.message })
      };
    }
  };
}

module.exports = { createNetlifyHandler };
