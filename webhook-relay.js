const http = require('http');
const https = require('https');

const VERIFY_TOKEN = process.env.VERIFY_TOKEN || 'maketoken2026';
const MAKE_WEBHOOK_URL = process.env.MAKE_WEBHOOK_URL || 'https://hook.eu1.make.com/4dmkv015kujohwp96379acwlpbxl55oc';
const PORT = process.env.PORT || 3000;

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);

  // Vérification webhook Meta (GET)
  if (req.method === 'GET') {
    const mode = url.searchParams.get('hub.mode');
    const token = url.searchParams.get('hub.verify_token');
    const challenge = url.searchParams.get('hub.challenge');

    console.log(`[GET] mode=${mode} token=${token} challenge=${challenge}`);

    if (mode === 'subscribe' && token === VERIFY_TOKEN) {
      console.log('✅ Webhook vérifié !');
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      res.end(challenge);
    } else {
      console.log('❌ Token invalide');
      res.writeHead(403);
      res.end('Forbidden');
    }
    return;
  }

  // Messages entrants (POST) → relay vers Make.com
  if (req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk; });
    req.on('end', () => {
      console.log('[POST] Message reçu, relay vers Make.com:', body.substring(0, 200));

      const makeUrl = new URL(MAKE_WEBHOOK_URL);
      const options = {
        hostname: makeUrl.hostname,
        path: makeUrl.pathname,
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) }
      };

      const proxyReq = https.request(options, proxyRes => {
        console.log(`[RELAY] Make.com status: ${proxyRes.statusCode}`);
      });
      proxyReq.on('error', err => console.error('[RELAY] Erreur:', err));
      proxyReq.write(body);
      proxyReq.end();

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok' }));
    });
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, () => {
  console.log(`Serveur webhook relay démarré sur port ${PORT}`);
  console.log(`Token de vérification : ${VERIFY_TOKEN}`);
});
