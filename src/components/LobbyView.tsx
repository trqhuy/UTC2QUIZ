import React from 'react';
import { CheckCircle2, RefreshCw, Users } from 'lucide-react';
import type { DeviceTier, GameSnapshot } from '../types';
import type { StoredRegistrationState } from '../utils/registrationQueue';

interface LobbyViewProps {
  tier: DeviceTier;
  snapshot: GameSnapshot;
  registration: StoredRegistrationState;
  clockOffsetMs: number;
  onEditProfile: () => void;
}

export function LobbyView({
  tier,
  snapshot,
  registration,
  clockOffsetMs,
  onEditProfile,
}: LobbyViewProps) {
  const isPhone = tier === 'phone';
  const isTablet = tier === 'tablet';
  const progressPct = Math.min(100, Math.round((snapshot.registeredCount / snapshot.maxPlayers) * 100));

  const syncStatusBlock =
    registration.status === 'delivered' ? (
      <div className="flex items-center gap-2 text-sm font-medium text-emerald-700">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>Hồ sơ đã gửi thành công về máy chủ ({registration.attempts} lần đồng bộ)</span>
      </div>
    ) : (
      <div className="flex items-center gap-2 text-sm font-medium text-amber-700">
        <RefreshCw className="w-4 h-4 shrink-0 animate-spin" />
        <span>
          Đang gửi lại thông tin về máy chủ (lần thử {registration.attempts})... Bạn cứ yên tâm chờ thi.
        </span>
      </div>
    );

  return (
    <div
      className={`w-full mx-auto flex-1 flex items-center ${
        isPhone ? 'px-4 py-5' : isTablet ? 'max-w-2xl px-6 py-8' : 'max-w-5xl px-8 py-10'
      }`}
    >
      <div className="w-full bg-white text-[#271756] rounded-3xl shadow-2xl p-5 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#271756]/10 pb-5">
          <div>
            <p className="text-xs font-semibold text-[#271756]/60">
              Phòng chờ đồng bộ · {snapshot.totalQuestions} câu hỏi ABCD
            </p>
            <h1 className="mt-1 font-display font-extrabold text-2xl sm:text-3xl text-[#271756] text-balance">
              Bạn đã sẵn sàng thi đấu!
            </h1>
          </div>
          <div className="bg-[#FEEFE0] rounded-2xl px-4 py-3 text-left sm:text-right shrink-0">
            <div className="flex items-center sm:justify-end gap-1.5 text-xs font-semibold text-[#271756]/70">
              <Users className="w-3.5 h-3.5" />
              <span>Người chơi trong phòng</span>
            </div>
            <p className="font-mono font-bold text-2xl text-[#271756] tabular-nums">
              {snapshot.registeredCount} / {snapshot.maxPlayers}
            </p>
          </div>
        </div>

        {/* Capacity bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#271756]/70">
            <span>Tiến độ tập hợp thí sinh</span>
            <span className="font-mono tabular-nums">{progressPct}%</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#FEEFE0] overflow-hidden">
            <div
              className="h-full bg-[#FBD534] transition-all duration-300"
              style={{ width: `${Math.max(progressPct, snapshot.registeredCount > 0 ? 3 : 0)}%` }}
            />
          </div>
        </div>

        {/* Player Profile Summary */}
        <div
          className={`rounded-2xl bg-[#FEEFE0]/60 p-4 sm:p-5 ${
            isPhone ? 'space-y-3' : 'grid grid-cols-2 gap-4'
          }`}
        >
          <div>
            <span className="block text-xs text-[#271756]/60">Họ và tên</span>
            <span className="font-semibold text-base text-[#271756]">
              {registration.payload.fullName}
            </span>
          </div>
          <div>
            <span className="block text-xs text-[#271756]/60">Số điện thoại</span>
            <span className="font-mono font-semibold text-base text-[#271756] tabular-nums">
              {registration.payload.phone}
            </span>
          </div>
          <div>
            <span className="block text-xs text-[#271756]/60">Năm sinh</span>
            <span className="font-mono font-semibold text-base text-[#271756] tabular-nums">
              {registration.payload.birthYear}
            </span>
          </div>
          <div>
            <span className="block text-xs text-[#271756]/60">Email</span>
            <span className="font-semibold text-base text-[#271756] break-all">
              {registration.payload.email || '—'}
            </span>
          </div>
          <div className={isPhone ? '' : 'col-span-2'}>
            <span className="block text-xs text-[#271756]/60">Ngành đăng ký quan tâm</span>
            <span className="font-semibold text-base text-[#271756]">
              {registration.payload.desiredMajor}
            </span>
          </div>
        </div>

        {/* Background Delivery & Clock Sync Status */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="space-y-1">
            {syncStatusBlock}
            <p className="text-xs text-[#271756]/60 font-mono tabular-nums">
              Độ lệch đồng hồ máy chủ: {clockOffsetMs >= 0 ? `+${clockOffsetMs}` : clockOffsetMs} ms · Trạng thái: Chờ Quản trị viên nhấn Bắt đầu
            </p>
          </div>
          <button
            type="button"
            onClick={onEditProfile}
            className="self-start sm:self-auto px-4 py-2 rounded-xl border border-[#271756]/20 text-sm font-semibold text-[#271756] hover:bg-[#FEEFE0] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[42px]"
          >
            Sửa thông tin
          </button>
        </div>
      </div>
    </div>
  );
}
