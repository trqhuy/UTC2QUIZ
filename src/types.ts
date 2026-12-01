export type GamePhase = 'LOBBY' | 'QUESTION' | 'REVEAL' | 'FINISHED';

export type OptionKey = 'A' | 'B' | 'C' | 'D';

export type DeviceTier = 'phone' | 'tablet' | 'desktop';

export interface Question {
  id: string;
  order: number;
  prompt: string;
  options: Record<OptionKey, string>;
  correctOption: OptionKey;
  durationSeconds: number;
}

export interface PublicQuestion {
  id: string;
  order: number;
  totalQuestions: number;
  prompt: string;
  options: Record<OptionKey, string>;
  durationSeconds: number;
}

export interface PlayerAnswerRecord {
  questionId: string;
  choice: OptionKey;
  isCorrect: boolean;
  responseMs: number;
  pointsAwarded: number;
}

export interface PlayerRecord {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  birthYear: number;
  desiredMajor: string;
  registeredAt: string;
  deliveryAttempts: number;
  connected: boolean;
  score: number;
  correctCount: number;
  totalResponseMs: number;
  answers: Record<string, PlayerAnswerRecord>;
}

export interface LeaderboardEntry {
  rank: number;
  id: string;
  fullName: string;
  desiredMajor: string;
  score: number;
  correctCount: number;
  totalResponseMs: number;
}

export interface RevealData {
  questionId: string;
  correctOption: OptionKey;
  counts: Record<OptionKey, number>;
  totalAnswers: number;
}

export interface GameSnapshot {
  phase: GamePhase;
  maxPlayers: number;
  registeredCount: number;
  connectedCount: number;
  currentQuestionIndex: number;
  totalQuestions: number;
  questionStartedAtMs: number | null;
  questionEndsAtMs: number | null;
  revealEndsAtMs: number | null;
  serverNowMs: number;
  currentQuestion: PublicQuestion | null;
  revealData: RevealData | null;
  top10: LeaderboardEntry[];
  workerThreadId?: number;
}

export interface PlayerRegistrationPayload {
  id: string;
  fullName: string;
  phone: string;
  email: string;
  birthYear: number;
  desiredMajor: string;
  clientCreatedAt: string;
  attemptNumber?: number;
}

export interface PlayerPersonalAnswerView {
  questionId: string;
  choice: OptionKey;
  responseMs: number;
  isCorrect?: boolean;
}

export interface PlayerPersonalState {
  playerId: string;
  score: number | null;
  correctCount: number | null;
  totalResponseMs: number | null;
  rank: number | null;
  currentAnswer: PlayerPersonalAnswerView | null;
}

export interface AdminStatePayload {
  snapshot: GameSnapshot;
  players: Array<{
    id: string;
    fullName: string;
    phone: string;
    email: string;
    birthYear: number;
    desiredMajor: string;
    registeredAt: string;
    deliveryAttempts: number;
    connected: boolean;
    score: number;
    correctCount: number;
    totalResponseMs: number;
  }>;
  questions: Question[];
}

export const UTC2_MAJORS = [
  'Công nghệ thông tin',
  'Kỹ thuật ô tô',
  'Kỹ thuật xây dựng công trình giao thông',
  'Logistics và Quản lý chuỗi cung ứng',
  'Kỹ thuật điều khiển và Tự động hóa',
  'Kỹ thuật điện tử - Viễn thông',
  'Quản trị kinh doanh',
  'Kế toán',
  'Kinh tế xây dựng',
  'Kinh tế vận tải',
  'Kỹ thuật cơ khí động lực',
  'Kiến trúc',
  'Ngành khác',
] as const;
