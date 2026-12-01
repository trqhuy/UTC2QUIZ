import type { PlayerRegistrationPayload } from '../types';

const STORAGE_KEY = 'utc2_arena_registration_v1';

export interface StoredRegistrationState {
  payload: PlayerRegistrationPayload;
  status: 'pending' | 'delivered';
  attempts: number;
  lastAttemptAt: number | null;
  deliveredAt: number | null;
  lastError: string | null;
}

export function getOrCreatePlayerId(): string {
  const existing = loadRegistrationState();
  if (existing?.payload?.id) return existing.payload.id;
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `p-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function loadRegistrationState(): StoredRegistrationState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredRegistrationState;
    if (!parsed?.payload?.id) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveRegistrationState(state: StoredRegistrationState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function clearRegistrationState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}

let inFlight = false;

export async function dispatchRegistration(
  state: StoredRegistrationState,
  wsSend?: (msg: unknown) => boolean
): Promise<StoredRegistrationState> {
  if (state.status === 'delivered' || inFlight) {
    return state;
  }

  inFlight = true;
  const nextAttempt = state.attempts + 1;
  const payloadWithAttempt: PlayerRegistrationPayload = {
    ...state.payload,
    attemptNumber: nextAttempt,
  };

  let updated: StoredRegistrationState = {
    ...state,
    payload: payloadWithAttempt,
    attempts: nextAttempt,
    lastAttemptAt: Date.now(),
  };
  saveRegistrationState(updated);

  try {
    // Channel 1: WebSocket fast path if connected
    if (wsSend) {
      wsSend({ type: 'player:register', payload: payloadWithAttempt });
    }

    // Channel 2: Resilient HTTP POST with keepalive so packet survives navigation/congestion
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 6000);
    const response = await fetch('/api/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payloadWithAttempt),
      keepalive: true,
      signal: controller.signal,
    });
    window.clearTimeout(timeoutId);

    const data = await response.json().catch(() => ({ ok: false }));
    if (response.ok && data?.ok) {
      updated = {
        ...updated,
        status: 'delivered',
        deliveredAt: Date.now(),
        lastError: null,
      };
      saveRegistrationState(updated);
      return updated;
    }

    updated = {
      ...updated,
      lastError: data?.error || `HTTP ${response.status}`,
    };
    saveRegistrationState(updated);
    return updated;
  } catch (err: any) {
    updated = {
      ...updated,
      lastError: err?.name === 'AbortError' ? 'Mạng chậm, đang tự động thử lại...' : 'Kết nối gián đoạn, đang thử lại...',
    };
    saveRegistrationState(updated);
    return updated;
  } finally {
    inFlight = false;
  }
}

export function markRegistrationDelivered(playerId: string): StoredRegistrationState | null {
  const current = loadRegistrationState();
  if (!current || current.payload.id !== playerId) return current;
  if (current.status === 'delivered') return current;
  const next: StoredRegistrationState = {
    ...current,
    status: 'delivered',
    deliveredAt: Date.now(),
    lastError: null,
  };
  saveRegistrationState(next);
  return next;
}
