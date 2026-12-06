import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer } from 'ws';
import { MultiplayerRoomManager } from './server/roomManager.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

async function bootstrap() {
  const app = express();
  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  const roomManager = new MultiplayerRoomManager();
  roomManager.start();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, ...roomManager.getPublicStats() });
  });

  app.get('/api/rooms/stats', (_req, res) => {
    res.json(roomManager.getPublicStats());
  });

  app.get('/api/config', (_req, res) => {
    const rawClient = (process.env.VITE_ADSENSE_CLIENT || process.env.ADSENSE_CLIENT || '').trim();
    const validClient = /^ca-pub-\d{10,20}$/.test(rawClient) ? rawClient : '';
    const rawSlot = (process.env.VITE_ADSENSE_BANNER_SLOT || process.env.ADSENSE_BANNER_SLOT || '').trim();
    const validSlot = /^\d{6,16}$/.test(rawSlot) ? rawSlot : '';
    const testMode = (process.env.VITE_AD_TEST_MODE || '').toLowerCase() === 'true';
    const rawPub = (process.env.ADSENSE_PUBLISHER_ID || rawClient).trim().replace(/^ca-/, '');
    const adsTxtReady = /^pub-\d{10,20}$/.test(rawPub);
    const pkg = (process.env.PLAY_STORE_PACKAGE_NAME || '').trim();
    const fps = (process.env.PLAY_STORE_SHA256_FINGERPRINT || '')
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter((s) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(s));
    const playStoreLinked =
      /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/.test(pkg) && fps.length > 0;

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      adsenseClient: validClient,
      bannerSlot: validSlot,
      testMode,
      adsEnabled: true,
      adsTxtReady,
      playStoreLinked,
    });
  });

  // Google Play Store Trusted Web Activity (TWA) verification
  app.get('/.well-known/assetlinks.json', (_req, res) => {
    const pkg = (process.env.PLAY_STORE_PACKAGE_NAME || '').trim();
    const fps = (process.env.PLAY_STORE_SHA256_FINGERPRINT || '')
      .split(',')
      .map((s) => s.trim().toUpperCase())
      .filter((s) => /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(s));

    res.setHeader('Cache-Control', 'no-cache');
    if (!/^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z0-9_]+)+$/.test(pkg) || fps.length === 0) {
      res.json([]);
      return;
    }

    res.json([
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: pkg,
          sha256_cert_fingerprints: fps,
        },
      },
    ]);
  });

  // Google AdSense / AdMob seller authorization
  app.get('/ads.txt', (_req, res) => {
    const rawPub = (process.env.ADSENSE_PUBLISHER_ID || process.env.VITE_ADSENSE_CLIENT || '').trim();
    const normalized = rawPub.replace(/^ca-/, '');
    res.type('text/plain');
    res.setHeader('Cache-Control', 'no-cache');
    if (/^pub-\d{10,20}$/.test(normalized)) {
      res.send(`google.com, ${normalized}, DIRECT, f08c47fec0942fa0\n`);
      return;
    }
    res.send('# Configure ADSENSE_PUBLISHER_ID=pub-xxxxxxxxxxxxxxxx in production environment\n');
  });

  // Public Play Store & AdSense compliant Privacy Policy page
  app.get('/privacy', (_req, res) => {
    res.type('text/html');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Privacy Policy — Wool Clash: Sheep Fight</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.65; color: #1f2937; background: #fffdf7; margin: 0; padding: 24px; }
    main { max-width: 760px; margin: 0 auto; background: #ffffff; border: 1px solid #e5e7eb; border-radius: 16px; padding: 32px; }
    h1 { color: #14532d; margin-top: 0; }
    h2 { color: #365314; margin-top: 24px; }
    a { color: #15803d; }
  </style>
</head>
<body>
  <main>
    <h1>Privacy Policy — Wool Clash: Sheep Fight</h1>
    <p><strong>Effective Date:</strong> December 2026</p>
    <p>Wool Clash: Sheep Fight respects your privacy. This policy explains what limited information is processed when you play on the web or through our Android app.</p>
    <h2>1. Local Game Storage</h2>
    <p>Your coins, unlocked arena themes, flock skins, campaign stars, daily quests, trophies, and match statistics are stored locally in your browser or device storage. We do not require account registration, passwords, or access to contacts, photos, or precise location.</p>
    <h2>2. Online 1v1 Multiplayer</h2>
    <p>When you join Online 1v1 matchmaking or a private room, your chosen display nickname and real-time match actions are transmitted over encrypted WebSockets solely to synchronize the active game room and support brief reconnection.</p>
    <h2>3. Advertising &amp; Consent</h2>
    <p>Wool Clash may display banner, interstitial, and optional rewarded advertisements powered by Google AdSense / Google H5 Games Ads. You can switch between non-personalized and personalized ads at any time inside the in-game <em>Ad &amp; Privacy Settings</em> menu. Rewarded ads are strictly optional and never confer pay-to-win advantages in Online 1v1 matches.</p>
    <h2>4. Children's Privacy</h2>
    <p>We do not knowingly collect personal identifying information from children under 13. Non-personalized ad mode is enabled by default until you choose otherwise.</p>
    <h2>5. Data Deletion &amp; Contact</h2>
    <p>You can erase all local game data at any time by clearing site or app storage on your device. For privacy questions, contact the app publisher listed on the Google Play Store listing.</p>
    <p><a href="/">Return to Wool Clash</a></p>
  </main>
</body>
</html>`);
  });

  app.get('/terms', (_req, res) => {
    res.type('text/html');
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Terms of Service — Wool Clash: Sheep Fight</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; line-height: 1.65; color: #1f2937; background: #fffdf7; margin: 0; padding: 24px; }
    main { max-width: 760px; margin: 0 auto; background: #ffffff; border: 1px solid #e5e7eb; border-radius: 16px; padding: 32px; }
    h1 { color: #14532d; margin-top: 0; }
    a { color: #15803d; }
  </style>
</head>
<body>
  <main>
    <h1>Terms of Service — Wool Clash: Sheep Fight</h1>
    <p>By playing Wool Clash: Sheep Fight, you agree to play fairly, avoid exploiting or disrupting live multiplayer rooms, and respect other players. Virtual Wool Coins, arena biomes, and flock skins have no real-world monetary value and cannot be exchanged for cash.</p>
    <p><a href="/">Return to Wool Clash</a></p>
  </main>
</body>
</html>`);
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 16 * 1024,
  });

  wss.on('connection', (ws) => {
    roomManager.handleConnection(ws);
  });

  server.on('upgrade', (req, socket, head) => {
    let pathname = '/';
    try {
      pathname = new URL(req.url || '/', 'http://localhost').pathname;
    } catch {
      socket.destroy();
      return;
    }

    if (pathname === '/ws') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    }
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (
            filePath.endsWith('sw.js') ||
            filePath.endsWith('manifest.webmanifest') ||
            filePath.endsWith('index.html')
          ) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      }),
    );
    app.get('/{*splat}', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: null,
        allowedHosts: true,
        ws: {
          server,
          path: '/__vite_hmr',
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Wool Clash server running on http://0.0.0.0:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
