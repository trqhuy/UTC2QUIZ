import React, { useEffect } from 'react';
import { CheckCircle2, Clock, RefreshCw, XCircle } from 'lucide-react';
import type {
  DeviceTier,
  GameSnapshot,
  OptionKey,
  PlayerPersonalState,
} from '../types';
import type { StoredRegistrationState } from '../utils/registrationQueue';

interface QuizStageViewProps {
  tier: DeviceTier;
  snapshot: GameSnapshot;
  personalState: PlayerPersonalState | null;
  registration: StoredRegistrationState;
  remainingMs: number;
  selectedChoice: OptionKey | null;
  onSelectAnswer: (choice: OptionKey) => void;
}

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D'];

export function QuizStageView({
  tier,
  snapshot,
  personalState,
  registration,
  remainingMs,
  selectedChoice,
  onSelectAnswer,
}: QuizStageViewProps) {
  const isPhone = tier === 'phone';
  const isTablet = tier === 'tablet';
  const isDesktop = tier === 'desktop';

  const question = snapshot.currentQuestion;
  const isReveal = snapshot.phase === 'REVEAL' && snapshot.revealData !== null;
  const activeChoice = selectedChoice ?? personalState?.currentAnswer?.choice ?? null;

  // Desktop keyboard shortcuts (A/B/C/D or 1/2/3/4)
  useEffect(() => {
    if (!isDesktop || snapshot.phase !== 'QUESTION' || remainingMs <= 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const keyMap: Record<string, OptionKey> = {
        a: 'A',
        b: 'B',
        c: 'C',
        d: 'D',
        '1': 'A',
        '2': 'B',
        '3': 'C',
        '4': 'D',
      };
      const mapped = keyMap[e.key.toLowerCase()];
      if (mapped) {
        e.preventDefault();
        onSelectAnswer(mapped);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isDesktop, snapshot.phase, remainingMs, onSelectAnswer]);

  if (!question) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="bg-white text-[#271756] rounded-3xl p-8 text-center shadow-xl">
          <p className="font-display font-bold text-xl">Đang chuẩn bị câu hỏi tiếp theo...</p>
        </div>
      </div>
    );
  }

  const totalDurationMs = question.durationSeconds * 1000;
  const remainingSec = Math.max(0, Math.ceil(remainingMs / 1000));
  const progressRatio = isReveal ? 0 : Math.max(0, Math.min(100, (remainingMs / totalDurationMs) * 100));
  const isUserCorrect =
    isReveal && activeChoice !== null && snapshot.revealData?.correctOption === activeChoice;
  const statusLabel = isReveal
    ? activeChoice
      ? isUserCorrect
        ? 'Đúng'
        : 'Sai'
      : 'Hết giờ'
    : activeChoice
    ? `Đã chọn ${activeChoice}`
    : 'Chưa chọn';

  const renderOptionCard = (key: OptionKey) => {
    const text = question.options[key];
    const isSelected = activeChoice === key;
    const isCorrectOption = isReveal && snapshot.revealData?.correctOption === key;
    const isWrongSelected = isReveal && isSelected && !isCorrectOption;
    const answerCount = isReveal ? snapshot.revealData?.counts[key] ?? 0 : 0;
    const totalAns = isReveal ? Math.max(1, snapshot.revealData?.totalAnswers ?? 0) : 1;
    const pct = isReveal ? Math.round((answerCount / totalAns) * 100) : 0;

    let cardClasses =
      'bg-white border-[#271756]/15 hover:border-[#271756] hover:bg-[#FEEFE0]/35 text-[#271756]';
    let badgeClasses = 'bg-[#271756] text-[#FEEFE0]';

    if (isReveal) {
      if (isCorrectOption) {
        cardClasses = 'bg-emerald-50 border-emerald-600 text-emerald-950 ring-2 ring-emerald-500/30';
        badgeClasses = 'bg-emerald-600 text-white';
      } else if (isWrongSelected) {
        cardClasses = 'bg-red-50 border-red-500 text-red-950';
        badgeClasses = 'bg-red-600 text-white';
      } else {
        cardClasses = 'bg-slate-50 border-slate-200 text-[#271756]/55';
        badgeClasses = 'bg-[#271756]/35 text-white';
      }
    } else if (isSelected) {
      cardClasses = 'bg-[#FEEFE0] border-[#FBD534] ring-2 ring-[#FBD534] text-[#271756]';
      badgeClasses = 'bg-[#FBD534] text-[#271756]';
    }

    return (
      <button
        key={key}
        type="button"
        disabled={isReveal || remainingMs <= 0}
        onClick={() => onSelectAnswer(key)}
        className={`group relative w-full text-left rounded-2xl border-2 transition-all duration-150 flex items-center justify-between gap-3 ${
          isPhone
            ? 'min-h-[58px] px-3.5 py-3 active:scale-[0.98]'
            : isTablet
            ? 'min-h-[86px] px-4 py-3.5 active:scale-[0.99]'
            : 'min-h-[72px] px-5 py-3.5 cursor-pointer disabled:cursor-default'
        } ${cardClasses}`}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <span
            className={`shrink-0 rounded-xl font-display font-bold flex items-center justify-center transition-colors ${
              isPhone ? 'w-10 h-10 text-base' : 'w-11 h-11 text-lg'
            } ${badgeClasses}`}
          >
            {key}
          </span>
          <span className="font-medium text-sm sm:text-base leading-snug break-words">
            {text}
          </span>
        </div>

        {/* Non-hue-only explicit reveal indicator */}
        {isReveal && (
          <div className="shrink-0 flex items-center gap-2 text-xs font-semibold">
            {isCorrectOption && (
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                <span>Đúng</span>
              </span>
            )}
            {isWrongSelected && (
              <span className="inline-flex items-center gap-1 text-red-700">
                <XCircle className="w-4 h-4" />
                <span>Sai</span>
              </span>
            )}
            <span className="font-mono tabular-nums text-[#271756]/70">
              {answerCount} ({pct}%)
            </span>
          </div>
        )}
      </button>
    );
  };

  const quizCard = (
    <div
      className={`bg-white text-[#271756] rounded-3xl shadow-2xl border border-[#FEEFE0]/40 ${
        isPhone ? 'p-4' : isTablet ? 'p-6' : 'p-8'
      }`}
    >
      {/* Top Question Counter & Synchronized Timer */}
      <div className="flex items-center justify-between gap-4 mb-3">
        <span className="font-display font-bold text-sm sm:text-base text-[#271756]">
          Câu {question.order}/{question.totalQuestions}
        </span>

        <div
          className={`flex items-center gap-1.5 font-mono font-bold text-base sm:text-lg tabular-nums ${
            remainingSec <= 5 && !isReveal ? 'text-red-600' : 'text-[#271756]'
          }`}
        >
          <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
          <span>{isReveal ? 'Hết giờ' : `${remainingSec} s`}</span>
        </div>
      </div>

      {/* Golden Timer Progress Bar */}
      <div className="w-full h-2.5 rounded-full bg-[#FEEFE0] overflow-hidden mb-5 sm:mb-6">
        <div
          className={`h-full transition-all duration-100 ${
            remainingSec <= 5 && !isReveal ? 'bg-red-500' : 'bg-[#FBD534]'
          }`}
          style={{ width: `${progressRatio}%` }}
        />
      </div>

      {/* Question Prompt */}
      <h2
        className={`font-display font-bold text-[#271756] text-center text-balance leading-snug mb-6 ${
          isPhone ? 'text-lg' : isTablet ? 'text-xl' : 'text-2xl'
        }`}
      >
        {question.prompt}
      </h2>

      {/* Options Grid: Phone = 1 col stack, Tablet = 2x2 grid, Desktop = 1 col */}
      <div
        className={
          isPhone
            ? 'flex flex-col gap-3'
            : isTablet
            ? 'grid grid-cols-2 gap-3.5'
            : 'grid grid-cols-1 gap-3.5'
        }
      >
        {OPTION_KEYS.map(renderOptionCard)}
      </div>

      {/* Feedback Banner after locking choice or reveal (no point leakage) */}
      <div className="mt-5 pt-4 border-t border-[#271756]/10 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
        {isReveal ? (
          <div className="flex items-center gap-2 font-semibold">
            {isUserCorrect ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-700">
                <CheckCircle2 className="w-4 h-4" />
                Chính xác · Đáp án đúng là {snapshot.revealData?.correctOption}
              </span>
            ) : activeChoice ? (
              <span className="inline-flex items-center gap-1.5 text-red-700">
                <XCircle className="w-4 h-4" />
                Chưa chính xác · Đáp án đúng là {snapshot.revealData?.correctOption}
              </span>
            ) : (
              <span className="text-[#271756]/70">
                Bạn chưa chọn đáp án · Đáp án đúng là {snapshot.revealData?.correctOption}
              </span>
            )}
          </div>
        ) : activeChoice ? (
          <span className="font-semibold text-[#271756]">
            Đang chọn đáp án {activeChoice} · Bạn có thể đổi đáp án khác trước khi hết giờ.
          </span>
        ) : (
          <span className="text-[#271756]/65">
            {isDesktop
              ? 'Chọn A, B, C hoặc D (hỗ trợ phím tắt A-D hoặc 1-4)'
              : 'Chạm nhanh để chọn đáp án chính xác'}
          </span>
        )}

        {/* Background resilient registration indicator if still retrying during quiz */}
        {registration.status === 'pending' && (
          <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            <span>Đang đồng bộ lại hồ sơ ({registration.attempts})</span>
          </span>
        )}
      </div>
    </div>
  );

  // PHONE LAYOUT
  if (isPhone) {
    return (
      <div className="w-full px-3.5 py-4 flex-1 flex flex-col justify-between gap-3">
        <div className="flex items-center justify-between gap-3 text-xs text-[#FEEFE0]/85 px-1">
          <span className="truncate font-medium">{registration.payload.fullName}</span>
          <span className="font-mono font-bold text-[#FBD534] tabular-nums shrink-0">
            Câu {question.order}/{question.totalQuestions} · {statusLabel}
          </span>
        </div>
        {quizCard}
      </div>
    );
  }

  // TABLET LAYOUT
  if (isTablet) {
    return (
      <div className="w-full max-w-3xl mx-auto px-6 py-6 flex-1 flex flex-col justify-center gap-4">
        <div className="flex items-center justify-between gap-4 text-sm text-[#FEEFE0]/90 px-1">
          <span className="truncate">
            Thí sinh: <strong className="text-white">{registration.payload.fullName}</strong> ·{' '}
            {registration.payload.desiredMajor}
          </span>
          <span className="font-mono font-bold text-[#FBD534] tabular-nums shrink-0">
            Câu {question.order}/{question.totalQuestions} · {statusLabel}
          </span>
        </div>
        {quizCard}
      </div>
    );
  }

  // DESKTOP LAYOUT (>= 1024px)
  return (
    <div className="w-full max-w-6xl mx-auto px-8 py-8 flex-1 flex items-center">
      <div className="w-full grid grid-cols-12 gap-8 items-start">
        <div className="col-span-8">{quizCard}</div>

        <aside className="col-span-4 bg-[#1b0f3e]/90 border border-[#FEEFE0]/15 rounded-3xl p-6 space-y-5">
          <div>
            <p className="text-xs text-[#FEEFE0]/60">Thí sinh đang thi</p>
            <h3 className="font-display font-bold text-lg text-[#FEEFE0] truncate">
              {registration.payload.fullName}
            </h3>
            <p className="text-xs text-[#FBD534] mt-0.5 truncate">
              {registration.payload.desiredMajor}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-b border-[#FEEFE0]/12 py-4">
            <div>
              <span className="block text-xs text-[#FEEFE0]/60">Tiến độ câu hỏi</span>
              <span className="font-mono font-bold text-2xl text-[#FBD534] tabular-nums">
                {question.order}/{question.totalQuestions}
              </span>
            </div>
            <div>
              <span className="block text-xs text-[#FEEFE0]/60">Trạng thái câu này</span>
              <span className="font-display font-bold text-lg text-[#FEEFE0] block mt-0.5 truncate">
                {statusLabel}
              </span>
            </div>
          </div>

          <div className="space-y-2 text-xs text-[#FEEFE0]/75">
            <div className="flex justify-between">
              <span>Thí sinh tham gia</span>
              <span className="font-mono tabular-nums font-semibold text-[#FEEFE0]">
                {snapshot.registeredCount} / {snapshot.maxPlayers}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Công bố điểm</span>
              <span className="font-semibold text-[#FEEFE0]">Màn hình vinh danh</span>
            </div>
            <div className="flex justify-between">
              <span>Đồng bộ hồ sơ</span>
              <span className="font-semibold text-[#FBD534]">
                {registration.status === 'delivered' ? 'Đã xác nhận' : `Đang gửi (${registration.attempts})`}
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
