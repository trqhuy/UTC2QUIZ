import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Utc2Chrome } from './components/Utc2Chrome';
import { RegistrationView } from './components/RegistrationView';
import { LobbyView } from './components/LobbyView';
import { QuizStageView } from './components/QuizStageView';
import { LeaderboardView } from './components/LeaderboardView';
import { AdminConsoleView } from './components/AdminConsoleView';
import { useDeviceTier } from './hooks/useDeviceTier';
import {
  dispatchRegistration,
  loadRegistrationState,
  markRegistrationDelivered,
  saveRegistrationState,
  type StoredRegistrationState,
} from './utils/registrationQueue';
import type {
  GameSnapshot,
  OptionKey,
  PlayerPersonalState,
  PlayerRegistrationPayload,
} from './types';

const INITIAL_SNAPSHOT: GameSnapshot = {
  phase: 'LOBBY',
  maxPlayers: 500,
  registeredCount: 0,
  connectedCount: 0,
  currentQuestionIndex: -1,
  totalQuestions: 10,
  questionStartedAtMs: null,
  questionEndsAtMs: null,
  revealEndsAtMs: null,
  serverNowMs: Date.now(),
  currentQuestion: null,
  revealData: null,
  top10: [],
};

export default function App() {
  const { tier } = useDeviceTier();

  const [mode, setMode] = useState<'player' | 'admin'>(() =>
    typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')
      ? 'admin'
      : 'player'
  );

  useEffect(() => {
    const onPopState = () => {
      setMode(window.location.pathname.startsWith('/admin') ? 'admin' : 'player');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [showRulesModal, setShowRulesModal] = useState(false);
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  const [snapshot, setSnapshot] = useState<GameSnapshot>(INITIAL_SNAPSHOT);
  const [personalState, setPersonalState] = useState<PlayerPersonalState | null>(null);
  const [registration, setRegistration] = useState<StoredRegistrationState | null>(() =>
    loadRegistrationState()
  );
  const [clockOffsetMs, setClockOffsetMs] = useState<number>(0);
  const [remainingMs, setRemainingMs] = useState<number>(0);
  const [selectedChoice, setSelectedChoice] = useState<OptionKey | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const registrationRef = useRef<StoredRegistrationState | null>(registration);
  const clockOffsetRef = useRef<number>(clockOffsetMs);
  const snapshotRef = useRef<GameSnapshot>(snapshot);

  useEffect(() => {
    registrationRef.current = registration;
  }, [registration]);

  useEffect(() => {
    clockOffsetRef.current = clockOffsetMs;
  }, [clockOffsetMs]);

  useEffect(() => {
    snapshotRef.current = snapshot;
  }, [snapshot]);

  const wsSend = useCallback((payload: unknown): boolean => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  // Reset local selected choice when question changes
  const currentQuestionId = snapshot.currentQuestion?.id ?? null;
  useEffect(() => {
    setSelectedChoice(null);
  }, [currentQuestionId]);

  // Sync final personal score/rank when entering FINISHED, and clear stale personal score on LOBBY
  useEffect(() => {
    if (snapshot.phase === 'LOBBY') {
      setPersonalState(null);
      return;
    }
    if (snapshot.phase !== 'FINISHED') return;
    const playerId = registrationRef.current?.payload?.id;
    if (!playerId) return;

    const sent = wsSend({ type: 'player:identify', playerId });
    if (!sent) {
      fetch(`/api/state?playerId=${encodeURIComponent(playerId)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data?.personalState) {
            setPersonalState(data.personalState);
          }
        })
        .catch(() => {
          // Will resync on reconnect or polling
        });
    }
  }, [snapshot.phase, wsSend]);

  // If Admin resets and clears players, detect if server wiped player record on Lobby
  useEffect(() => {
    if (
      snapshot.phase === 'LOBBY' &&
      snapshot.registeredCount === 0 &&
      registrationRef.current?.status === 'delivered'
    ) {
      // Server was reset with clearPlayers: mark pending so retry engine re-syncs seamlessly
      const resetState: StoredRegistrationState = {
        ...registrationRef.current,
        status: 'pending',
        lastError: null,
      };
      saveRegistrationState(resetState);
      setRegistration(resetState);
    }
  }, [snapshot.phase, snapshot.registeredCount]);

  const attemptSyncRegistration = useCallback(async () => {
    const current = registrationRef.current;
    if (!current || current.status === 'delivered') return;
    const updated = await dispatchRegistration(current, wsSend);
    setRegistration(updated);
  }, [wsSend]);

  const syncServerTimeHttp = useCallback(async () => {
    try {
      const t0 = Date.now();
      const res = await fetch('/api/time');
      const t1 = Date.now();
      if (!res.ok) return;
      const data = await res.json();
      if (typeof data?.serverNowMs === 'number') {
        const rtt = t1 - t0;
        const estimatedServerNow = data.serverNowMs + rtt / 2;
        setClockOffsetMs(Math.round(estimatedServerNow - t1));
      }
    } catch {
      // Ignore transient network failure
    }
  }, []);

  // WebSocket Connection & Auto-Reconnect
  useEffect(() => {
    let closed = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (closed) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'time:ping', clientSentAtMs: Date.now() }));
        const reg = registrationRef.current;
        if (reg?.payload?.id) {
          ws.send(JSON.stringify({ type: 'player:identify', playerId: reg.payload.id }));
          if (reg.status === 'pending') {
            ws.send(JSON.stringify({ type: 'player:register', payload: reg.payload }));
          }
        }
      };

      ws.onmessage = (event) => {
        let msg: any;
        try {
          msg = JSON.parse(event.data);
        } catch {
          return;
        }

        if (msg.type === 'time:pong') {
          const t1 = Date.now();
          const t0 = Number(msg.clientSentAtMs) || t1;
          const rtt = Math.max(0, t1 - t0);
          const estimatedServerNow = Number(msg.serverNowMs) + rtt / 2;
          setClockOffsetMs(Math.round(estimatedServerNow - t1));
          return;
        }

        if (msg.type === 'game:state' && msg.snapshot) {
          setSnapshot(msg.snapshot);
          if (msg.personalState) {
            setPersonalState(msg.personalState);
          }
          return;
        }

        if (msg.type === 'reg:ack' && msg.ok && msg.playerId) {
          const confirmed = markRegistrationDelivered(msg.playerId);
          if (confirmed) setRegistration(confirmed);
          return;
        }

        if (msg.type === 'answer:ack' && msg.ok && msg.personalState) {
          setPersonalState(msg.personalState);
        }
      };

      ws.onclose = () => {
        if (!closed) {
          reconnectTimer = window.setTimeout(connect, 1800);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();
    syncServerTimeHttp();

    return () => {
      closed = true;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [syncServerTimeHttp]);

  // Dedicated Browser Web Worker for Multi-Threaded Countdown + Clock Sync + Resilient Retry Queue
  useEffect(() => {
    const worker = new Worker(new URL('./workers/syncClock.worker.ts', import.meta.url), {
      type: 'module',
    });
    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent) => {
      const msg = event.data;
      if (msg?.type === 'tick:countdown') {
        const snap = snapshotRef.current;
        if (snap.phase === 'QUESTION' && snap.questionEndsAtMs !== null) {
          const syncedNow = Date.now() + clockOffsetRef.current;
          setRemainingMs(Math.max(0, snap.questionEndsAtMs - syncedNow));
        } else {
          setRemainingMs(0);
        }
      } else if (msg?.type === 'tick:retryQueue') {
        attemptSyncRegistration();
      } else if (msg?.type === 'tick:clockSync') {
        if (!wsSend({ type: 'time:ping', clientSentAtMs: Date.now() })) {
          syncServerTimeHttp();
        }
      }
    };

    const onOnlineOrVisible = () => {
      attemptSyncRegistration();
      if (!wsSend({ type: 'time:ping', clientSentAtMs: Date.now() })) {
        syncServerTimeHttp();
      }
    };

    window.addEventListener('online', onOnlineOrVisible);
    document.addEventListener('visibilitychange', onOnlineOrVisible);

    return () => {
      window.removeEventListener('online', onOnlineOrVisible);
      document.removeEventListener('visibilitychange', onOnlineOrVisible);
      worker.terminate();
    };
  }, [attemptSyncRegistration, syncServerTimeHttp, wsSend]);

  // Toggle Web Worker high-frequency countdown strictly when in QUESTION phase
  useEffect(() => {
    const active = snapshot.phase === 'QUESTION';
    workerRef.current?.postMessage({ type: 'setCountdownActive', active });
    if (active && snapshot.questionEndsAtMs !== null) {
      const syncedNow = Date.now() + clockOffsetRef.current;
      setRemainingMs(Math.max(0, snapshot.questionEndsAtMs - syncedNow));
    } else {
      setRemainingMs(0);
    }
  }, [snapshot.phase, snapshot.questionEndsAtMs]);

  // Fallback state polling when WebSocket is not OPEN
  useEffect(() => {
    const id = window.setInterval(async () => {
      if (wsRef.current?.readyState === WebSocket.OPEN) return;
      try {
        const playerId = registrationRef.current?.payload?.id;
        const url = playerId
          ? `/api/state?playerId=${encodeURIComponent(playerId)}`
          : '/api/state';
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.json();
        if (data?.snapshot) setSnapshot(data.snapshot);
        if (data?.personalState) setPersonalState(data.personalState);
      } catch {
        // Ignore
      }
    }, 3000);
    return () => window.clearInterval(id);
  }, []);

  const handleRegistrationReady = useCallback(
    async (payload: PlayerRegistrationPayload) => {
      const initialState: StoredRegistrationState = {
        payload,
        status: 'pending',
        attempts: 0,
        lastAttemptAt: null,
        deliveredAt: null,
        lastError: null,
      };
      saveRegistrationState(initialState);
      setRegistration(initialState);
      setIsEditingProfile(false);

      wsSend({ type: 'player:identify', playerId: payload.id });
      const result = await dispatchRegistration(initialState, wsSend);
      setRegistration(result);
    },
    [wsSend]
  );

  const handleSelectAnswer = useCallback(
    async (choice: OptionKey) => {
      if (!registration || !snapshot.currentQuestion || snapshot.phase !== 'QUESTION') return;
      setSelectedChoice(choice);
      const sent = wsSend({
        type: 'player:answer',
        playerId: registration.payload.id,
        questionId: snapshot.currentQuestion.id,
        choice,
      });
      if (!sent) {
        try {
          const res = await fetch('/api/answer', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              playerId: registration.payload.id,
              questionId: snapshot.currentQuestion.id,
              choice,
            }),
          });
          const data = await res.json();
          if (data?.ok && data?.personalState) {
            setPersonalState(data.personalState);
          }
        } catch {
          // Will resync on socket reconnect
        }
      }
    },
    [registration, snapshot.currentQuestion, snapshot.phase, wsSend]
  );

  const toggleMode = () => {
    const next = mode === 'admin' ? 'player' : 'admin';
    setMode(next);
    if (typeof window !== 'undefined') {
      window.history.replaceState({}, '', next === 'admin' ? '/admin' : '/');
    }
  };

  const renderPlayerStage = () => {
    if (!registration || !registration.payload.email || isEditingProfile) {
      return (
        <RegistrationView
          tier={tier}
          registeredCount={snapshot.registeredCount}
          maxPlayers={snapshot.maxPlayers}
          initialValues={registration?.payload}
          onSubmitReady={handleRegistrationReady}
        />
      );
    }

    if (snapshot.phase === 'LOBBY') {
      return (
        <LobbyView
          tier={tier}
          snapshot={snapshot}
          registration={registration}
          clockOffsetMs={clockOffsetMs}
          onEditProfile={() => setIsEditingProfile(true)}
        />
      );
    }

    if (snapshot.phase === 'QUESTION' || snapshot.phase === 'REVEAL') {
      return (
        <QuizStageView
          tier={tier}
          snapshot={snapshot}
          personalState={personalState}
          registration={registration}
          remainingMs={remainingMs}
          selectedChoice={selectedChoice}
          onSelectAnswer={handleSelectAnswer}
        />
      );
    }

    return (
      <LeaderboardView
        tier={tier}
        snapshot={snapshot}
        personalState={personalState}
        registration={registration}
      />
    );
  };

  return (
    <Utc2Chrome
      tier={tier}
      mode={mode}
      onToggleMode={toggleMode}
      activePlayerCount={snapshot.registeredCount}
      maxPlayers={snapshot.maxPlayers}
      onNavigateSection={(section) => {
        if (section === 'rules') setShowRulesModal(true);
      }}
    >
      {mode === 'admin' ? (
        <AdminConsoleView
          tier={tier}
          token={adminToken}
          onLoginSuccess={(token) => setAdminToken(token)}
          onLogout={() => setAdminToken(null)}
        />
      ) : (
        renderPlayerStage()
      )}

      {/* Rules Modal */}
      {showRulesModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowRulesModal(false)}
        >
          <div
            className="w-full max-w-lg bg-white text-[#271756] rounded-3xl p-6 sm:p-8 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="font-display font-bold text-xl sm:text-2xl">
              Thể lệ Đấu Trường UTC2
            </h2>
            <ul className="space-y-2.5 text-sm text-[#271756]/85 leading-relaxed list-disc pl-5">
              <li>
                Nhập đầy đủ <strong>Họ tên, Số điện thoại, Năm sinh, Ngành muốn học</strong> rồi nhấn <strong>Sẵn sàng</strong>.
              </li>
              <li>
                Hệ thống tự động đồng bộ và gửi lại hồ sơ trong nền nếu đường truyền bị nghẽn mà không làm gián đoạn quá trình chơi.
              </li>
              <li>
                Khi Quản trị viên nhấn <strong>Bắt đầu</strong>, tất cả tối đa 500 thí sinh cùng trả lời đồng bộ từng câu hỏi ABCD theo đồng hồ máy chủ.
              </li>
              <li>
                Mỗi câu trả lời đúng được <strong>100 điểm</strong>. Sau vòng cuối, hệ thống vinh danh <strong>Top 10</strong> thí sinh có điểm cao nhất với tổng thời gian trả lời đúng ít nhất.
              </li>
            </ul>
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setShowRulesModal(false)}
                className="px-5 py-2.5 rounded-xl bg-[#271756] text-[#FEEFE0] font-semibold text-sm cursor-pointer"
              >
                Đã hiểu
              </button>
            </div>
          </div>
        </div>
      )}
    </Utc2Chrome>
  );
}
