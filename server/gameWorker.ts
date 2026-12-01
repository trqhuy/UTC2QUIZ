import { parentPort, threadId } from 'node:worker_threads';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import ExcelJS from 'exceljs';
import type {
  GamePhase,
  GameSnapshot,
  LeaderboardEntry,
  OptionKey,
  PlayerAnswerRecord,
  PlayerPersonalState,
  PlayerRecord,
  PlayerRegistrationPayload,
  Question,
  RevealData,
} from '../src/types.ts';

const MAX_PLAYERS = 500;
const REVEAL_DURATION_MS = 4500;
const POINTS_PER_CORRECT = 100;
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'arena-state.json');

const DEFAULT_QUESTIONS: Question[] = [
  {
    id: 'q-1',
    order: 1,
    prompt: 'Trường Đại học Giao thông Vận tải - Phân hiệu tại TP. Hồ Chí Minh có tên viết tắt tiếng Anh là gì?',
    options: {
      A: 'UTC2',
      B: 'UFM',
      C: 'HCMUT',
      D: 'UEH',
    },
    correctOption: 'A',
    durationSeconds: 20,
  },
  {
    id: 'q-2',
    order: 2,
    prompt: 'Khẩu hiệu (Slogan) đào tạo nổi bật của Phân hiệu Trường Đại học Giao thông Vận tải tại TP.HCM là gì?',
    options: {
      A: 'Sáng tạo để dẫn đầu',
      B: 'Kết nối tri thức – Kiến tạo tương lai',
      C: 'Vững bước tương lai số',
      D: 'Tri thức là sức mạnh',
    },
    correctOption: 'B',
    durationSeconds: 20,
  },
  {
    id: 'q-3',
    order: 3,
    prompt: 'Phân hiệu Trường Đại học Giao thông Vận tải tại TP. Hồ Chí Minh tọa lạc tại khu vực nào?',
    options: {
      A: 'Quận 1, TP. Hồ Chí Minh',
      B: 'Quận 7, TP. Hồ Chí Minh',
      C: 'TP. Thủ Đức (Quận 9 cũ), TP. Hồ Chí Minh',
      D: 'Quận Bình Thạnh, TP. Hồ Chí Minh',
    },
    correctOption: 'C',
    durationSeconds: 20,
  },
  {
    id: 'q-4',
    order: 4,
    prompt: 'Ngành học nào sau đây chuyên sâu về tối ưu vận chuyển hàng hóa, kho bãi và chuỗi cung ứng toàn cầu?',
    options: {
      A: 'Kỹ thuật xây dựng',
      B: 'Kế toán kiểm toán',
      C: 'Logistics và Quản lý chuỗi cung ứng',
      D: 'Kiến trúc công trình',
    },
    correctOption: 'C',
    durationSeconds: 20,
  },
  {
    id: 'q-5',
    order: 5,
    prompt: 'Trong hệ thống giao thông thông minh (ITS), công nghệ nào giúp nhận diện biển số xe tự động theo thời gian thực?',
    options: {
      A: 'Thị giác máy tính & Học sâu (Computer Vision & Deep Learning)',
      B: 'Công nghệ đúc khuôn truyền thống',
      C: 'In 3D vật liệu bê tông',
      D: 'Mạng điện thoại quay số cũ',
    },
    correctOption: 'A',
    durationSeconds: 20,
  },
  {
    id: 'q-6',
    order: 6,
    prompt: 'Tuyến Metro số 1 tại TP. Hồ Chí Minh kết nối từ Bến Thành đến khu vực nào?',
    options: {
      A: 'Cần Giờ',
      B: 'Suối Tiên (TP. Thủ Đức)',
      C: 'Củ Chi',
      D: 'Bình Chánh',
    },
    correctOption: 'B',
    durationSeconds: 20,
  },
  {
    id: 'q-7',
    order: 7,
    prompt: 'Khi truyền dữ liệu đồng bộ cho 500 người chơi cùng lúc trên web, giao thức nào cho độ trễ hai chiều thấp nhất?',
    options: {
      A: 'SMTP (Email)',
      B: 'FTP (Truyền tệp)',
      C: 'WebSocket',
      D: 'SNMP',
    },
    correctOption: 'C',
    durationSeconds: 20,
  },
  {
    id: 'q-8',
    order: 8,
    prompt: 'Trong kỹ thuật ô tô hiện đại, viết tắt "EV" dùng để chỉ loại phương tiện nào?',
    options: {
      A: 'Xe sử dụng động cơ hơi nước',
      B: 'Xe điện (Electric Vehicle)',
      C: 'Xe tải hạng nặng chạy dầu',
      D: 'Xe địa hình quân sự',
    },
    correctOption: 'B',
    durationSeconds: 20,
  },
  {
    id: 'q-9',
    order: 9,
    prompt: 'Cây cầu dây văng nổi tiếng bắc qua sông Sài Gòn nối Quận 1 và Khu đô thị mới Thủ Thiêm là cầu nào?',
    options: {
      A: 'Cầu Ba Son (Thủ Thiêm 2)',
      B: 'Cầu Mỹ Thuận',
      C: 'Cầu Cần Thơ',
      D: 'Cầu Nhật Tân',
    },
    correctOption: 'A',
    durationSeconds: 20,
  },
  {
    id: 'q-10',
    order: 10,
    prompt: 'Đơn vị đo tốc độ đường truyền mạng máy tính phổ biến hiện nay là gì?',
    options: {
      A: 'Kilogram (kg)',
      B: 'Megabit trên giây (Mbps)',
      C: 'Vôn (V)',
      D: 'Newton (N)',
    },
    correctOption: 'B',
    durationSeconds: 20,
  },
];

interface PersistedData {
  questions: Question[];
  players: Record<string, PlayerRecord>;
}

let questions: Question[] = [...DEFAULT_QUESTIONS];
const players = new Map<string, PlayerRecord>();
const connectedPlayerIds = new Set<string>();

let phase: GamePhase = 'LOBBY';
let currentQuestionIndex = -1;
let questionStartedAtMs: number | null = null;
let questionEndsAtMs: number | null = null;
let revealEndsAtMs: number | null = null;
let revealData: RevealData | null = null;
let persistTimer: NodeJS.Timeout | null = null;

function ensureDataLoaded() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const parsed = JSON.parse(raw) as PersistedData;
      if (Array.isArray(parsed.questions) && parsed.questions.length > 0) {
        questions = parsed.questions.sort((a, b) => a.order - b.order);
      }
      if (parsed.players && typeof parsed.players === 'object') {
        for (const [id, rec] of Object.entries(parsed.players)) {
          players.set(id, { ...rec, connected: false });
        }
      }
    } else {
      flushPersistSync();
    }
  } catch (err) {
    console.error('[Worker] Failed to load persisted state, using defaults:', err);
  }
}

function schedulePersist() {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    flushPersistSync();
  }, 400);
}

function flushPersistSync() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const payload: PersistedData = {
      questions,
      players: Object.fromEntries(players.entries()),
    };
    const tmpFile = `${DATA_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(payload, null, 2), 'utf8');
    fs.renameSync(tmpFile, DATA_FILE);
  } catch (err) {
    console.error('[Worker] Failed to persist state:', err);
  }
}

function computeTop10(): LeaderboardEntry[] {
  const entries: LeaderboardEntry[] = [];
  for (const p of players.values()) {
    entries.push({
      rank: 0,
      id: p.id,
      fullName: p.fullName,
      desiredMajor: p.desiredMajor,
      score: p.score,
      correctCount: p.correctCount,
      totalResponseMs: p.totalResponseMs,
    });
  }
  entries.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const aTime = a.score > 0 ? a.totalResponseMs : Number.MAX_SAFE_INTEGER;
    const bTime = b.score > 0 ? b.totalResponseMs : Number.MAX_SAFE_INTEGER;
    if (aTime !== bTime) return aTime - bTime;
    return a.fullName.localeCompare(b.fullName, 'vi');
  });
  return entries.slice(0, 10).map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));
}

function computeAllRanks(): Map<string, number> {
  const arr = Array.from(players.values()).sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    const aTime = a.score > 0 ? a.totalResponseMs : Number.MAX_SAFE_INTEGER;
    const bTime = b.score > 0 ? b.totalResponseMs : Number.MAX_SAFE_INTEGER;
    if (aTime !== bTime) return aTime - bTime;
    return a.fullName.localeCompare(b.fullName, 'vi');
  });
  const rankMap = new Map<string, number>();
  arr.forEach((p, idx) => rankMap.set(p.id, idx + 1));
  return rankMap;
}

function getSnapshot(): GameSnapshot {
  const now = Date.now();
  const q = currentQuestionIndex >= 0 && currentQuestionIndex < questions.length
    ? questions[currentQuestionIndex]
    : null;

  return {
    phase,
    maxPlayers: MAX_PLAYERS,
    registeredCount: players.size,
    connectedCount: connectedPlayerIds.size,
    currentQuestionIndex,
    totalQuestions: questions.length,
    questionStartedAtMs,
    questionEndsAtMs,
    revealEndsAtMs,
    serverNowMs: now,
    currentQuestion: q
      ? {
          id: q.id,
          order: currentQuestionIndex + 1,
          totalQuestions: questions.length,
          prompt: q.prompt,
          options: q.options,
          durationSeconds: q.durationSeconds,
        }
      : null,
    revealData,
    top10: phase === 'FINISHED' ? computeTop10() : [],
    workerThreadId: threadId,
  };
}

function getPersonalState(playerId: string): PlayerPersonalState | null {
  const player = players.get(playerId);
  if (!player) return null;
  const q = currentQuestionIndex >= 0 && currentQuestionIndex < questions.length
    ? questions[currentQuestionIndex]
    : null;
  const rawAnswer = q ? player.answers[q.id] ?? null : null;

  if (phase === 'FINISHED') {
    const rankMap = computeAllRanks();
    return {
      playerId: player.id,
      score: player.score,
      correctCount: player.correctCount,
      totalResponseMs: player.totalResponseMs,
      rank: rankMap.get(player.id) ?? null,
      currentAnswer: null,
    };
  }

  return {
    playerId: player.id,
    score: null,
    correctCount: null,
    totalResponseMs: null,
    rank: null,
    currentAnswer: rawAnswer
      ? {
          questionId: rawAnswer.questionId,
          choice: rawAnswer.choice,
          responseMs: rawAnswer.responseMs,
          ...(phase === 'REVEAL' ? { isCorrect: rawAnswer.isCorrect } : {}),
        }
      : null,
  };
}

function buildRevealData(q: Question): RevealData {
  const counts: Record<OptionKey, number> = { A: 0, B: 0, C: 0, D: 0 };
  let totalAnswers = 0;
  for (const p of players.values()) {
    const ans = p.answers[q.id];
    if (ans) {
      counts[ans.choice] = (counts[ans.choice] || 0) + 1;
      totalAnswers++;
    }
  }
  return {
    questionId: q.id,
    correctOption: q.correctOption,
    counts,
    totalAnswers,
  };
}

let broadcastTimer: NodeJS.Timeout | null = null;

function emitBroadcast() {
  if (broadcastTimer) {
    clearTimeout(broadcastTimer);
    broadcastTimer = null;
  }
  parentPort?.postMessage({
    type: 'broadcast:snapshot',
    snapshot: getSnapshot(),
  });
}

function scheduleBroadcast() {
  if (broadcastTimer) return;
  broadcastTimer = setTimeout(() => {
    broadcastTimer = null;
    emitBroadcast();
  }, 250);
}

function startQuestionAt(index: number) {
  if (index >= questions.length || questions.length === 0) {
    phase = 'FINISHED';
    questionStartedAtMs = null;
    questionEndsAtMs = null;
    revealEndsAtMs = null;
    revealData = null;
    emitBroadcast();
    schedulePersist();
    return;
  }
  currentQuestionIndex = index;
  const q = questions[index];
  const now = Date.now();
  phase = 'QUESTION';
  questionStartedAtMs = now;
  questionEndsAtMs = now + q.durationSeconds * 1000;
  revealEndsAtMs = null;
  revealData = null;
  emitBroadcast();
}

function enterRevealPhase() {
  const q = questions[currentQuestionIndex];
  if (!q) {
    phase = 'FINISHED';
    emitBroadcast();
    return;
  }
  const now = Date.now();
  phase = 'REVEAL';
  revealData = buildRevealData(q);
  revealEndsAtMs = now + REVEAL_DURATION_MS;
  emitBroadcast();
}

// High-precision monotonic clock loop inside Worker Thread
setInterval(() => {
  const now = Date.now();
  if (phase === 'QUESTION' && questionEndsAtMs !== null && now >= questionEndsAtMs) {
    enterRevealPhase();
  } else if (phase === 'REVEAL' && revealEndsAtMs !== null && now >= revealEndsAtMs) {
    startQuestionAt(currentQuestionIndex + 1);
  }
}, 200);

function sanitizeCellText(value: string): string {
  const raw = String(value ?? '');
  return /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
}

function formatVietnamDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(d);
}

async function handleAction(action: string, payload: any): Promise<any> {
  switch (action) {
    case 'registerPlayer': {
      const data = payload as PlayerRegistrationPayload;
      const cleanName = String(data.fullName || '').trim().slice(0, 120);
      const cleanPhone = String(data.phone || '').trim().slice(0, 24);
      const cleanEmail = String(data.email || '').trim().toLowerCase().slice(0, 160);
      const cleanMajor = String(data.desiredMajor || '').trim().slice(0, 120);
      const birthYear = Number(data.birthYear);
      const id = String(data.id || '').trim() || crypto.randomUUID();

      if (
        !cleanName ||
        !cleanPhone ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) ||
        !cleanMajor ||
        !Number.isFinite(birthYear) ||
        birthYear < 1950 ||
        birthYear > 2020
      ) {
        return { ok: false, error: 'Thông tin đăng ký (bao gồm Email) không hợp lệ.' };
      }

      const existing = players.get(id);
      if (existing) {
        existing.fullName = cleanName;
        existing.phone = cleanPhone;
        existing.email = cleanEmail;
        existing.birthYear = birthYear;
        existing.desiredMajor = cleanMajor;
        existing.deliveryAttempts = Math.max(existing.deliveryAttempts + 1, data.attemptNumber || 1);
        schedulePersist();
        return { ok: true, playerId: id, serverNowMs: Date.now(), deduplicated: true };
      }

      if (players.size >= MAX_PLAYERS) {
        return { ok: false, error: `Phòng thi đã đạt tối đa ${MAX_PLAYERS} người chơi.` };
      }

      const record: PlayerRecord = {
        id,
        fullName: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
        birthYear,
        desiredMajor: cleanMajor,
        registeredAt: new Date().toISOString(),
        deliveryAttempts: data.attemptNumber || 1,
        connected: connectedPlayerIds.has(id),
        score: 0,
        correctCount: 0,
        totalResponseMs: 0,
        answers: {},
      };
      players.set(id, record);
      schedulePersist();
      scheduleBroadcast();
      return { ok: true, playerId: id, serverNowMs: Date.now(), deduplicated: false };
    }

    case 'setPlayerConnection': {
      const { playerId, connected } = payload as { playerId: string; connected: boolean };
      if (playerId) {
        if (connected) {
          connectedPlayerIds.add(playerId);
        } else {
          connectedPlayerIds.delete(playerId);
        }
        const rec = players.get(playerId);
        if (rec) {
          rec.connected = connected;
        }
        scheduleBroadcast();
      }
      return { ok: true };
    }

    case 'submitAnswer': {
      const { playerId, questionId, choice } = payload as {
        playerId: string;
        questionId: string;
        choice: OptionKey;
      };
      const player = players.get(playerId);
      if (!player) {
        return { ok: false, error: 'Hồ sơ người chơi chưa được ghi nhận.' };
      }
      if (phase !== 'QUESTION' || questionStartedAtMs === null || questionEndsAtMs === null) {
        return { ok: false, error: 'Hiện không ở trong thời gian trả lời câu hỏi.' };
      }
      const q = questions[currentQuestionIndex];
      if (!q || q.id !== questionId) {
        return { ok: false, error: 'Câu hỏi đã chuyển sang lượt khác.' };
      }
      const now = Date.now();
      if (now > questionEndsAtMs + 600) {
        return { ok: false, error: 'Đã hết thời gian cho câu hỏi này.' };
      }
      if (!['A', 'B', 'C', 'D'].includes(choice)) {
        return { ok: false, error: 'Đáp án không hợp lệ.' };
      }

      const prevAnswer = player.answers[q.id];
      if (prevAnswer && prevAnswer.choice === choice) {
        return {
          ok: true,
          changed: false,
          personalState: getPersonalState(playerId),
        };
      }

      if (prevAnswer) {
        player.score = Math.max(0, player.score - prevAnswer.pointsAwarded);
        if (prevAnswer.isCorrect) {
          player.correctCount = Math.max(0, player.correctCount - 1);
          player.totalResponseMs = Math.max(0, player.totalResponseMs - prevAnswer.responseMs);
        }
      }

      const maxDurationMs = q.durationSeconds * 1000;
      const responseMs = Math.max(50, Math.min(maxDurationMs, now - questionStartedAtMs));
      const isCorrect = choice === q.correctOption;
      const pointsAwarded = isCorrect ? POINTS_PER_CORRECT : 0;

      const ansRecord: PlayerAnswerRecord = {
        questionId: q.id,
        choice,
        isCorrect,
        responseMs,
        pointsAwarded,
      };
      player.answers[q.id] = ansRecord;
      if (isCorrect) {
        player.score += pointsAwarded;
        player.correctCount += 1;
        player.totalResponseMs += responseMs;
      }
      schedulePersist();

      return {
        ok: true,
        changed: Boolean(prevAnswer),
        personalState: getPersonalState(playerId),
      };
    }

    case 'getSnapshot': {
      return {
        snapshot: getSnapshot(),
        personalState: payload?.playerId ? getPersonalState(payload.playerId) : null,
      };
    }

    case 'getAdminState': {
      const playerList = Array.from(players.values())
        .map((p) => ({
          id: p.id,
          fullName: p.fullName,
          phone: p.phone,
          email: p.email || '',
          birthYear: p.birthYear,
          desiredMajor: p.desiredMajor,
          registeredAt: p.registeredAt,
          deliveryAttempts: p.deliveryAttempts,
          connected: connectedPlayerIds.has(p.id),
          score: p.score,
          correctCount: p.correctCount,
          totalResponseMs: p.totalResponseMs,
        }))
        .sort((a, b) => new Date(b.registeredAt).getTime() - new Date(a.registeredAt).getTime());

      return {
        snapshot: getSnapshot(),
        players: playerList,
        questions,
      };
    }

    case 'startGame': {
      if (questions.length === 0) {
        return { ok: false, error: 'Vui lòng thêm ít nhất 1 câu hỏi trước khi bắt đầu.' };
      }
      for (const p of players.values()) {
        p.score = 0;
        p.correctCount = 0;
        p.totalResponseMs = 0;
        p.answers = {};
      }
      schedulePersist();
      startQuestionAt(0);
      return { ok: true, snapshot: getSnapshot() };
    }

    case 'nextStep': {
      if (phase === 'LOBBY') {
        return handleAction('startGame', {});
      }
      if (phase === 'QUESTION') {
        enterRevealPhase();
        return { ok: true, snapshot: getSnapshot() };
      }
      if (phase === 'REVEAL') {
        startQuestionAt(currentQuestionIndex + 1);
        return { ok: true, snapshot: getSnapshot() };
      }
      return { ok: true, snapshot: getSnapshot() };
    }

    case 'endGame': {
      phase = 'FINISHED';
      questionStartedAtMs = null;
      questionEndsAtMs = null;
      revealEndsAtMs = null;
      revealData = null;
      emitBroadcast();
      schedulePersist();
      return { ok: true, snapshot: getSnapshot() };
    }

    case 'resetGame': {
      const clearPlayers = Boolean(payload?.clearPlayers);
      phase = 'LOBBY';
      currentQuestionIndex = -1;
      questionStartedAtMs = null;
      questionEndsAtMs = null;
      revealEndsAtMs = null;
      revealData = null;
      if (clearPlayers) {
        players.clear();
        connectedPlayerIds.clear();
      } else {
        for (const p of players.values()) {
          p.score = 0;
          p.correctCount = 0;
          p.totalResponseMs = 0;
          p.answers = {};
        }
      }
      flushPersistSync();
      emitBroadcast();
      return { ok: true, snapshot: getSnapshot() };
    }

    case 'addQuestion': {
      const q = payload as Omit<Question, 'id' | 'order'>;
      const newQuestion: Question = {
        id: `q-${crypto.randomUUID().slice(0, 8)}`,
        order: questions.length + 1,
        prompt: String(q.prompt || '').trim(),
        options: {
          A: String(q.options?.A || '').trim(),
          B: String(q.options?.B || '').trim(),
          C: String(q.options?.C || '').trim(),
          D: String(q.options?.D || '').trim(),
        },
        correctOption: ['A', 'B', 'C', 'D'].includes(q.correctOption) ? q.correctOption : 'A',
        durationSeconds: Math.max(5, Math.min(120, Number(q.durationSeconds) || 20)),
      };
      if (!newQuestion.prompt || !newQuestion.options.A || !newQuestion.options.B || !newQuestion.options.C || !newQuestion.options.D) {
        return { ok: false, error: 'Vui lòng nhập đầy đủ nội dung câu hỏi và 4 đáp án A, B, C, D.' };
      }
      questions.push(newQuestion);
      flushPersistSync();
      emitBroadcast();
      return { ok: true, question: newQuestion, questions };
    }

    case 'updateQuestion': {
      const { id, data } = payload as { id: string; data: Partial<Question> };
      const idx = questions.findIndex((item) => item.id === id);
      if (idx === -1) {
        return { ok: false, error: 'Không tìm thấy câu hỏi.' };
      }
      const existing = questions[idx];
      const updated: Question = {
        ...existing,
        prompt: data.prompt !== undefined ? String(data.prompt).trim() : existing.prompt,
        options: data.options
          ? {
              A: String(data.options.A ?? existing.options.A).trim(),
              B: String(data.options.B ?? existing.options.B).trim(),
              C: String(data.options.C ?? existing.options.C).trim(),
              D: String(data.options.D ?? existing.options.D).trim(),
            }
          : existing.options,
        correctOption: data.correctOption && ['A', 'B', 'C', 'D'].includes(data.correctOption)
          ? data.correctOption
          : existing.correctOption,
        durationSeconds: data.durationSeconds !== undefined
          ? Math.max(5, Math.min(120, Number(data.durationSeconds) || 20))
          : existing.durationSeconds,
      };
      if (!updated.prompt || !updated.options.A || !updated.options.B || !updated.options.C || !updated.options.D) {
        return { ok: false, error: 'Nội dung câu hỏi và 4 đáp án không được để trống.' };
      }
      questions[idx] = updated;
      flushPersistSync();
      emitBroadcast();
      return { ok: true, question: updated, questions };
    }

    case 'deleteQuestion': {
      const { id } = payload as { id: string };
      const idx = questions.findIndex((item) => item.id === id);
      if (idx === -1) {
        return { ok: false, error: 'Không tìm thấy câu hỏi để xóa.' };
      }
      questions.splice(idx, 1);
      questions.forEach((item, i) => {
        item.order = i + 1;
      });
      flushPersistSync();
      emitBroadcast();
      return { ok: true, questions };
    }

    case 'exportExcel': {
      const rankMap = computeAllRanks();
      const sortedPlayers = Array.from(players.values()).sort((a, b) => {
        const ra = rankMap.get(a.id) ?? Number.MAX_SAFE_INTEGER;
        const rb = rankMap.get(b.id) ?? Number.MAX_SAFE_INTEGER;
        if (ra !== rb) return ra - rb;
        return new Date(a.registeredAt).getTime() - new Date(b.registeredAt).getTime();
      });

      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'UTC2 Live Quiz Arena';
      workbook.created = new Date();

      const sheet = workbook.addWorksheet('Danh sách thí sinh', {
        views: [{ state: 'frozen', ySplit: 1 }],
      });

      const columns = [
        { header: 'STT', key: 'stt', align: 'center' as const },
        { header: 'Hạng', key: 'rank', align: 'center' as const },
        { header: 'Họ và tên', key: 'fullName', align: 'left' as const },
        { header: 'Số điện thoại', key: 'phone', align: 'center' as const },
        { header: 'Email', key: 'email', align: 'left' as const },
        { header: 'Năm sinh', key: 'birthYear', align: 'center' as const },
        { header: 'Ngành muốn học', key: 'desiredMajor', align: 'left' as const },
        { header: 'Điểm số', key: 'score', align: 'right' as const },
        { header: 'Số câu đúng', key: 'correctCount', align: 'center' as const },
        { header: 'Tổng thời gian (giây)', key: 'totalSeconds', align: 'right' as const },
        { header: 'Thời điểm gửi hồ sơ', key: 'registeredAt', align: 'center' as const },
        { header: 'Số lần đồng bộ', key: 'deliveryAttempts', align: 'center' as const },
      ];

      sheet.columns = columns.map((col) => ({
        header: col.header,
        key: col.key,
        width: col.header.length + 5,
      }));

      // Track widest string per column for automatic column fitting
      const maxLens = columns.map((c) => c.header.length);

      sortedPlayers.forEach((p, idx) => {
        const stt = idx + 1;
        const rank = rankMap.get(p.id) ?? stt;
        const secondsNum = Number((p.totalResponseMs / 1000).toFixed(2));
        const formattedTime = formatVietnamDateTime(p.registeredAt);
        const safeName = sanitizeCellText(p.fullName);
        const safePhone = sanitizeCellText(p.phone);
        const safeEmail = sanitizeCellText(p.email || '');
        const safeMajor = sanitizeCellText(p.desiredMajor);

        const rowValues = {
          stt,
          rank,
          fullName: safeName,
          phone: safePhone,
          email: safeEmail,
          birthYear: p.birthYear,
          desiredMajor: safeMajor,
          score: p.score,
          correctCount: p.correctCount,
          totalSeconds: secondsNum,
          registeredAt: formattedTime,
          deliveryAttempts: p.deliveryAttempts,
        };

        const row = sheet.addRow(rowValues);
        row.height = 22;

        const displayStrings = [
          String(stt),
          String(rank),
          safeName,
          safePhone,
          safeEmail,
          String(p.birthYear),
          safeMajor,
          String(p.score),
          String(p.correctCount),
          secondsNum.toFixed(2),
          formattedTime,
          String(p.deliveryAttempts),
        ];

        displayStrings.forEach((txt, colIdx) => {
          if (txt.length > maxLens[colIdx]) {
            maxLens[colIdx] = txt.length;
          }
          const cell = row.getCell(colIdx + 1);
          cell.alignment = {
            vertical: 'middle',
            horizontal: columns[colIdx].align,
          };
          cell.font = { name: 'Calibri', size: 11, color: { argb: 'FF1F1642' } };
          cell.border = {
            top: { style: 'thin', color: { argb: 'FFE2DCEB' } },
            left: { style: 'thin', color: { argb: 'FFE2DCEB' } },
            bottom: { style: 'thin', color: { argb: 'FFE2DCEB' } },
            right: { style: 'thin', color: { argb: 'FFE2DCEB' } },
          };
          if (idx % 2 === 1) {
            cell.fill = {
              type: 'pattern',
              pattern: 'solid',
              fgColor: { argb: 'FFFFF8F0' },
            };
          }
        });

        row.getCell(4).numFmt = '@';
        row.getCell(10).numFmt = '0.00';
      });

      // Style header row
      const headerRow = sheet.getRow(1);
      headerRow.height = 28;
      headerRow.eachCell((cell) => {
        cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFEEFE0' } };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FF271756' },
        };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
        cell.border = {
          top: { style: 'thin', color: { argb: 'FF271756' } },
          left: { style: 'thin', color: { argb: 'FF3B2878' } },
          bottom: { style: 'medium', color: { argb: 'FFFBD534' } },
          right: { style: 'thin', color: { argb: 'FF3B2878' } },
        };
      });

      // Apply exact auto-fitted column widths
      columns.forEach((_, idx) => {
        const col = sheet.getColumn(idx + 1);
        col.width = Math.min(52, Math.max(8, maxLens[idx] + 5));
      });

      const arrayBuffer = await workbook.xlsx.writeBuffer();
      return { xlsxBytes: new Uint8Array(arrayBuffer) };
    }

    default:
      return { ok: false, error: `Unknown worker action: ${action}` };
  }
}

ensureDataLoaded();

parentPort?.on('message', async (msg: { reqId: number; action: string; payload?: any }) => {
  try {
    const result = await handleAction(msg.action, msg.payload);
    parentPort?.postMessage({ reqId: msg.reqId, ok: true, result });
  } catch (err: any) {
    parentPort?.postMessage({
      reqId: msg.reqId,
      ok: false,
      error: err?.message || 'Worker internal error',
    });
  }
});
