import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import { WebSocketServer, WebSocket } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProd = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 3000);

// Salted scrypt hash for default Admin credentials (Admin / Abc@123), overridable via process.env
const DEFAULT_ADMIN_USER = 'Admin';
const DEFAULT_ADMIN_HASH =
  'utc2_arena_admin_v1:d66be72379b46a685b00459ad8bd0f18f2cf33ac6eff319f6cf3f248cc3bea0ca4ae2d639708d5a333c1835d4289ec0237b102f8ceb27dafe023dd4aa8678789';

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

function verifyAdminCredentials(username: string, password: string): boolean {
  const expectedUser = process.env.ADMIN_USERNAME?.trim() || DEFAULT_ADMIN_USER;
  if (username !== expectedUser) return false;

  const envPassword = process.env.ADMIN_PASSWORD;
  if (envPassword && envPassword.length > 0) {
    const a = Buffer.from(password, 'utf8');
    const b = Buffer.from(envPassword, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  const [salt, expectedHex] = DEFAULT_ADMIN_HASH.split(':');
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

function issueAdminToken(username: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: username,
      role: 'admin',
      exp: Date.now() + 12 * 60 * 60 * 1000,
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return decoded.role === 'admin' && typeof decoded.exp === 'number' && decoded.exp > Date.now();
  } catch {
    return false;
  }
}

function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || !verifyAdminToken(token)) {
    res.status(401).json({ ok: false, error: 'Phiên đăng nhập quản trị đã hết hạn hoặc không hợp lệ.' });
    return;
  }
  next();
}

// Spawn dedicated Worker Thread for authoritative game clock, 500-player scoring, & persistence
const workerFile = __filename.endsWith('.mjs')
  ? path.join(__dirname, 'gameWorker.mjs')
  : path.join(__dirname, 'server', 'gameWorker.ts');

const workerExecArgv = __filename.endsWith('.ts') ? ['--import', 'tsx'] : undefined;
const gameWorker = new Worker(workerFile, { execArgv: workerExecArgv });

let nextReqId = 1;
const pendingWorkerCalls = new Map<
  number,
  { resolve: (value: any) => void; reject: (err: Error) => void }
>();

function callWorker<T = any>(action: string, payload?: any): Promise<T> {
  return new Promise((resolve, reject) => {
    const reqId = nextReqId++;
    pendingWorkerCalls.set(reqId, { resolve, reject });
    gameWorker.postMessage({ reqId, action, payload });
  });
}

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));
app.use((_, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  next();
});

const server = http.createServer(app);
const wss = new WebSocketServer({
  server,
  path: '/ws',
  perMessageDeflate: false,
  maxPayload: 32 * 1024,
});

interface ClientSocketMeta {
  playerId?: string;
  isAdmin?: boolean;
  isAlive: boolean;
}

const socketMeta = new Map<WebSocket, ClientSocketMeta>();

function broadcastSnapshot(snapshot: any) {
  const msg = JSON.stringify({ type: 'game:state', snapshot });
  for (const [client] of socketMeta.entries()) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(msg);
    }
  }
}

gameWorker.on('message', (msg: any) => {
  if (msg.type === 'broadcast:snapshot') {
    broadcastSnapshot(msg.snapshot);
    return;
  }
  const pending = pendingWorkerCalls.get(msg.reqId);
  if (!pending) return;
  pendingWorkerCalls.delete(msg.reqId);
  if (msg.ok) {
    pending.resolve(msg.result);
  } else {
    pending.reject(new Error(msg.error || 'Worker error'));
  }
});

gameWorker.on('error', (err) => {
  console.error('[Server] Worker thread error:', err);
});

wss.on('connection', async (ws) => {
  socketMeta.set(ws, { isAlive: true });

  ws.on('pong', () => {
    const meta = socketMeta.get(ws);
    if (meta) meta.isAlive = true;
  });

  try {
    const state = await callWorker('getSnapshot', {});
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'game:state', snapshot: state.snapshot }));
    }
  } catch (err) {
    console.error('[WS] Failed initial snapshot:', err);
  }

  ws.on('message', async (raw) => {
    let parsed: any;
    try {
      parsed = JSON.parse(raw.toString());
    } catch {
      return;
    }

    const meta = socketMeta.get(ws);
    if (!meta) return;

    switch (parsed?.type) {
      case 'time:ping': {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(
            JSON.stringify({
              type: 'time:pong',
              clientSentAtMs: Number(parsed.clientSentAtMs) || Date.now(),
              serverNowMs: Date.now(),
            })
          );
        }
        break;
      }

      case 'player:identify': {
        const playerId = String(parsed.playerId || '').trim();
        if (playerId) {
          meta.playerId = playerId;
          await callWorker('setPlayerConnection', { playerId, connected: true });
          const state = await callWorker('getSnapshot', { playerId });
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                type: 'game:state',
                snapshot: state.snapshot,
                personalState: state.personalState,
              })
            );
          }
        }
        break;
      }

      case 'player:register': {
        const res = await callWorker('registerPlayer', parsed.payload || {});
        if (res.ok && res.playerId) {
          meta.playerId = res.playerId;
          await callWorker('setPlayerConnection', { playerId: res.playerId, connected: true });
        }
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'reg:ack', ...res }));
        }
        break;
      }

      case 'player:answer': {
        const playerId = String(parsed.playerId || meta.playerId || '').trim();
        const res = await callWorker('submitAnswer', {
          playerId,
          questionId: parsed.questionId,
          choice: parsed.choice,
        });
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'answer:ack', ...res }));
        }
        break;
      }

      default:
        break;
    }
  });

  ws.on('close', async () => {
    const meta = socketMeta.get(ws);
    socketMeta.delete(ws);
    if (meta?.playerId) {
      let stillConnected = false;
      for (const other of socketMeta.values()) {
        if (other.playerId === meta.playerId) {
          stillConnected = true;
          break;
        }
      }
      if (!stillConnected) {
        await callWorker('setPlayerConnection', { playerId: meta.playerId, connected: false });
      }
    }
  });
});

// Keepalive ping for 500 concurrent connections
const wsHeartbeat = setInterval(() => {
  for (const [ws, meta] of socketMeta.entries()) {
    if (!meta.isAlive) {
      ws.terminate();
      continue;
    }
    meta.isAlive = false;
    if (ws.readyState === WebSocket.OPEN) {
      ws.ping();
    }
  }
}, 25000);

server.on('close', () => clearInterval(wsHeartbeat));

// Public API routes
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, serverNowMs: Date.now() });
});

app.get('/api/time', (_req, res) => {
  res.json({ serverNowMs: Date.now() });
});

app.post('/api/register', async (req, res) => {
  try {
    const result = await callWorker('registerPlayer', req.body || {});
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Lỗi máy chủ' });
  }
});

app.post('/api/answer', async (req, res) => {
  try {
    const result = await callWorker('submitAnswer', req.body || {});
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Lỗi máy chủ' });
  }
});

app.get('/api/state', async (req, res) => {
  try {
    const playerId = typeof req.query.playerId === 'string' ? req.query.playerId : undefined;
    const state = await callWorker('getSnapshot', { playerId });
    res.json(state);
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Lỗi máy chủ' });
  }
});

// Admin Auth & Protected Endpoints
app.post('/api/admin/login', (req, res) => {
  const username = String(req.body?.username || '').trim();
  const password = String(req.body?.password || '');
  if (!verifyAdminCredentials(username, password)) {
    res.status(401).json({ ok: false, error: 'Tài khoản hoặc mật khẩu Admin không đúng.' });
    return;
  }
  const token = issueAdminToken(username);
  res.json({ ok: true, token, username });
});

app.get('/api/admin/state', requireAdmin, async (_req, res) => {
  try {
    const adminState = await callWorker('getAdminState', {});
    res.json({ ok: true, ...adminState });
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Lỗi máy chủ' });
  }
});

app.post('/api/admin/questions', requireAdmin, async (req, res) => {
  try {
    const result = await callWorker('addQuestion', req.body || {});
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Lỗi máy chủ' });
  }
});

app.put('/api/admin/questions/:id', requireAdmin, async (req, res) => {
  try {
    const result = await callWorker('updateQuestion', {
      id: req.params.id,
      data: req.body || {},
    });
    if (!result.ok) {
      res.status(400).json(result);
      return;
    }
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Lỗi máy chủ' });
  }
});

app.delete('/api/admin/questions/:id', requireAdmin, async (req, res) => {
  try {
    const result = await callWorker('deleteQuestion', { id: req.params.id });
    if (!result.ok) {
      res.status(404).json(result);
      return;
    }
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Lỗi máy chủ' });
  }
});

app.post('/api/admin/game/start', requireAdmin, async (_req, res) => {
  const result = await callWorker('startGame', {});
  if (!result.ok) {
    res.status(400).json(result);
    return;
  }
  res.json(result);
});

app.post('/api/admin/game/next', requireAdmin, async (_req, res) => {
  const result = await callWorker('nextStep', {});
  res.json(result);
});

app.post('/api/admin/game/end', requireAdmin, async (_req, res) => {
  const result = await callWorker('endGame', {});
  res.json(result);
});

app.post('/api/admin/game/reset', requireAdmin, async (req, res) => {
  const result = await callWorker('resetGame', { clearPlayers: Boolean(req.body?.clearPlayers) });
  res.json(result);
});

app.get('/api/admin/export', requireAdmin, async (_req, res) => {
  try {
    const { xlsxBytes } = await callWorker<{ xlsxBytes: Uint8Array }>('exportExcel', {});
    const buffer = Buffer.from(xlsxBytes);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="utc2-quiz-players-${new Date().toISOString().slice(0, 10)}.xlsx"`
    );
    res.send(buffer);
  } catch (err: any) {
    res.status(500).json({ ok: false, error: err?.message || 'Lỗi xuất file Excel' });
  }
});

async function setupFrontend() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, '..', 'dist');
    const fallbackDist = path.resolve(__dirname, 'dist');
    const staticDir = fs.existsSync(distPath) ? distPath : fallbackDist;
    app.use(express.static(staticDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(staticDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`[UTC2 Arena] Server listening on http://0.0.0.0:${PORT} (${isProd ? 'production' : 'development'})`);
  });
}

setupFrontend().catch((err) => {
  console.error('[Server] Startup error:', err);
  process.exit(1);
});
