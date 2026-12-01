import { WebSocket } from 'ws';
import crypto from 'node:crypto';

/**
 * Load test simulating N concurrent players connecting via WebSocket,
 * registering via POST /api/register, syncing clocks, and answering questions.
 *
 * Usage:
 *   node scripts/loadTest.mjs https://your-app.onrender.com 300
 */

const BASE_URL = (process.argv[2] || 'http://localhost:3000').replace(/\/+$/, '');
const COUNT = Math.min(500, Math.max(1, Number(process.argv[3] || 300)));
const WS_URL = BASE_URL.replace(/^http:/, 'ws:').replace(/^https:/, 'wss:') + '/ws';

console.log(`[LoadTest] Target: ${BASE_URL} | Simulating ${COUNT} concurrent players...`);

const stats = {
  wsOpened: 0,
  wsFailed: 0,
  regOk: 0,
  regFailed: 0,
  answersSent: 0,
  answersAcked: 0,
  maxRegLatencyMs: 0,
  sumRegLatencyMs: 0,
  clockSyncRtts: [],
};

const sockets = [];
const choices = ['A', 'B', 'C', 'D'];

async function spawnPlayer(index) {
  const playerId = `loadtest-${index}-${crypto.randomUUID().slice(0, 8)}`;
  const answeredQIds = new Set();
  const payload = {
    id: playerId,
    fullName: `Thí sinh Test ${index + 1}`,
    phone: `09${String(10000000 + index).slice(-8)}`,
    email: `test${index + 1}@st.utc2.edu.vn`,
    birthYear: 2007,
    desiredMajor: 'Công nghệ thông tin',
    clientCreatedAt: new Date().toISOString(),
  };

  // Stagger slightly across 3 seconds to simulate real classroom QR scan burst
  await new Promise((r) => setTimeout(r, (index / COUNT) * 3000));

  const ws = new WebSocket(WS_URL);
  sockets.push(ws);

  ws.on('open', async () => {
    stats.wsOpened++;
    ws.send(JSON.stringify({ type: 'time:ping', clientSentAtMs: Date.now() }));
    ws.send(JSON.stringify({ type: 'player:identify', playerId }));

    const t0 = performance.now();
    try {
      const res = await fetch(`${BASE_URL}/api/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const dt = performance.now() - t0;
      stats.sumRegLatencyMs += dt;
      if (dt > stats.maxRegLatencyMs) stats.maxRegLatencyMs = dt;

      const data = await res.json().catch(() => ({ ok: false }));
      if (res.ok && data?.ok) {
        stats.regOk++;
      } else {
        stats.regFailed++;
      }
    } catch {
      stats.regFailed++;
    }
  });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }

    if (msg.type === 'time:pong') {
      stats.clockSyncRtts.push(Date.now() - Number(msg.clientSentAtMs || Date.now()));
    } else if (msg.type === 'answer:ack' && msg.ok) {
      stats.answersAcked++;
    } else if (msg.type === 'game:state' && msg.snapshot?.phase === 'QUESTION') {
      const qId = msg.snapshot.currentQuestion?.id;
      if (qId && !answeredQIds.has(qId)) {
        answeredQIds.add(qId);
        // Answer with realistic 300-2500ms reaction delay
        const delay = 300 + Math.random() * 2200;
        setTimeout(() => {
          if (ws.readyState === WebSocket.OPEN) {
            const choice = choices[Math.floor(Math.random() * choices.length)];
            stats.answersSent++;
            ws.send(
              JSON.stringify({
                type: 'player:answer',
                playerId,
                questionId: qId,
                choice,
              })
            );
          }
        }, delay);
      }
    }
  });

  ws.on('error', () => {
    stats.wsFailed++;
  });
}

await Promise.all(Array.from({ length: COUNT }, (_, i) => spawnPlayer(i)));

// Wait 5 seconds to gather remaining pings/registrations, then print live summary
setTimeout(() => {
  const avgReg = stats.regOk > 0 ? (stats.sumRegLatencyMs / stats.regOk).toFixed(1) : '0';
  const sortedRtts = [...stats.clockSyncRtts].sort((a, b) => a - b);
  const p95Rtt = sortedRtts.length > 0 ? sortedRtts[Math.floor(sortedRtts.length * 0.95)] : 0;

  console.log('\n=== KET QUA LOAD TEST ===');
  console.log(`WebSocket ket noi thanh cong : ${stats.wsOpened}/${COUNT} (Loi: ${stats.wsFailed})`);
  console.log(`Dang ky ho so thanh cong     : ${stats.regOk}/${COUNT} (Loi: ${stats.regFailed})`);
  console.log(`Do tre dang ky trung binh    : ${avgReg} ms (Max: ${stats.maxRegLatencyMs.toFixed(1)} ms)`);
  console.log(`Dong bo dong ho P95 RTT      : ${p95Rtt} ms`);
  console.log('Ban co the giu script chay va nhan "Bat dau" tren /admin de test tra loi cau hoi.');
  console.log('Nhan Ctrl+C de ket thuc test.');
}, 5000);

// Keep alive and monitor question transitions until user hits Ctrl+C
setInterval(() => {
  if (stats.answersSent > 0) {
    console.log(
      `[Live Quiz] Answers sent: ${stats.answersSent} | Server acked: ${stats.answersAcked}`
    );
  }
}, 5000);
