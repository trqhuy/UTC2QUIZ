import React from 'react';
import { Award, Medal, Trophy } from 'lucide-react';
import type { DeviceTier, GameSnapshot, PlayerPersonalState } from '../types';
import type { StoredRegistrationState } from '../utils/registrationQueue';

interface LeaderboardViewProps {
  tier: DeviceTier;
  snapshot: GameSnapshot;
  personalState: PlayerPersonalState | null;
  registration: StoredRegistrationState | null;
}

export function LeaderboardView({
  tier,
  snapshot,
  personalState,
  registration,
}: LeaderboardViewProps) {
  const isPhone = tier === 'phone';
  const isTablet = tier === 'tablet';
  const top10 = snapshot.top10 || [];
  const top3 = top10.slice(0, 3);

  return (
    <div
      className={`w-full mx-auto flex-1 ${
        isPhone ? 'px-4 py-5' : isTablet ? 'max-w-4xl px-6 py-8' : 'max-w-6xl px-8 py-10'
      }`}
    >
      <div className="space-y-6">
        {/* Header & Personal Result Strip */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#FBD534]">
              Bảng vinh danh chung cuộc · Xếp theo điểm cao nhất & thời gian ít nhất
            </p>
            <h1 className="mt-1 font-display font-extrabold text-2xl sm:text-4xl text-[#FEEFE0] text-balance">
              Top 10 Thí Sinh Xuất Sắc Nhất
            </h1>
          </div>

          {registration && (
            <div className="bg-[#1b0f3e] border border-[#FBD534]/40 rounded-2xl px-5 py-3.5 flex items-center gap-5 shrink-0">
              <div>
                <span className="block text-xs text-[#FEEFE0]/65">Thành tích của bạn</span>
                <span className="font-display font-bold text-base text-[#FEEFE0]">
                  {registration.payload.fullName}
                </span>
              </div>
              <div className="text-right font-mono tabular-nums">
                {personalState && personalState.score !== null ? (
                  <>
                    <span className="block text-sm font-bold text-[#FBD534]">
                      Hạng #{personalState.rank ?? '—'} · {personalState.score} điểm
                    </span>
                    <span className="block text-xs text-[#FEEFE0]/75">
                      Đúng {personalState.correctCount ?? 0}/{snapshot.totalQuestions} ·{' '}
                      {((personalState.totalResponseMs ?? 0) / 1000).toFixed(2)}s
                    </span>
                  </>
                ) : (
                  <span className="block text-xs text-[#FBD534]">Đang tổng hợp điểm...</span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Top 3 Podium Cards */}
        {top3.length > 0 && (
          <div className={isPhone ? 'space-y-3' : 'grid grid-cols-3 gap-4'}>
            {top3.map((entry) => {
              const isFirst = entry.rank === 1;
              return (
                <div
                  key={entry.id}
                  className={`rounded-3xl p-5 flex flex-col justify-between gap-3 ${
                    isFirst
                      ? 'bg-[#FBD534] text-[#271756] shadow-xl shadow-[#FBD534]/20'
                      : 'bg-white text-[#271756]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-display font-extrabold text-lg">
                      {entry.rank === 1 ? (
                        <Trophy className="w-5 h-5" />
                      ) : entry.rank === 2 ? (
                        <Medal className="w-5 h-5" />
                      ) : (
                        <Award className="w-5 h-5" />
                      )}
                      Hạng {entry.rank}
                    </span>
                    <span className="font-mono font-bold text-sm tabular-nums">
                      {(entry.totalResponseMs / 1000).toFixed(2)}s
                    </span>
                  </div>

                  <div>
                    <h3 className="font-display font-bold text-lg sm:text-xl leading-tight truncate">
                      {entry.fullName}
                    </h3>
                    <p
                      className={`text-xs mt-0.5 truncate ${
                        isFirst ? 'text-[#271756]/80' : 'text-[#271756]/65'
                      }`}
                    >
                      {entry.desiredMajor}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-[#271756]/15 flex items-center justify-between text-sm font-mono tabular-nums font-bold">
                    <span>{entry.score} điểm</span>
                    <span>
                      {entry.correctCount}/{snapshot.totalQuestions} câu
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Full Top 10 Leaderboard Table / List */}
        <div className="bg-white text-[#271756] rounded-3xl shadow-2xl overflow-hidden">
          {top10.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#271756]/70">
              Chưa có thí sinh nào hoàn thành bài thi.
            </div>
          ) : isPhone ? (
            <div className="divide-y divide-[#271756]/10">
              {top10.map((entry) => {
                const isMe = registration?.payload.id === entry.id;
                return (
                  <div
                    key={entry.id}
                    className={`p-4 flex items-center justify-between gap-3 ${
                      isMe ? 'bg-[#FEEFE0]' : ''
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-[#271756] text-[#FBD534] font-mono font-bold text-sm flex items-center justify-center shrink-0">
                        {entry.rank}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate">
                          {entry.fullName} {isMe ? '(Bạn)' : ''}
                        </p>
                        <p className="text-xs text-[#271756]/60 truncate">{entry.desiredMajor}</p>
                      </div>
                    </div>
                    <div className="text-right font-mono tabular-nums shrink-0">
                      <p className="font-bold text-sm text-[#271756]">{entry.score} đ</p>
                      <p className="text-xs text-[#271756]/65">
                        {(entry.totalResponseMs / 1000).toFixed(2)}s
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#271756]/12 bg-[#FEEFE0]/65 text-xs font-semibold text-[#271756]/75">
                    <th className="py-3.5 px-5 w-20">Hạng</th>
                    <th className="py-3.5 px-5">Họ và tên</th>
                    <th className="py-3.5 px-5">Ngành quan tâm</th>
                    <th className="py-3.5 px-5 text-right">Số câu đúng</th>
                    <th className="py-3.5 px-5 text-right">Điểm số</th>
                    <th className="py-3.5 px-5 text-right">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#271756]/10 text-sm">
                  {top10.map((entry) => {
                    const isMe = registration?.payload.id === entry.id;
                    return (
                      <tr
                        key={entry.id}
                        className={isMe ? 'bg-[#FBD534]/20 font-semibold' : 'hover:bg-[#FEEFE0]/35'}
                      >
                        <td className="py-3.5 px-5 font-mono font-bold tabular-nums">
                          #{entry.rank}
                        </td>
                        <td className="py-3.5 px-5 font-semibold">
                          {entry.fullName} {isMe ? '· (Bạn)' : ''}
                        </td>
                        <td className="py-3.5 px-5 text-[#271756]/75">{entry.desiredMajor}</td>
                        <td className="py-3.5 px-5 text-right font-mono tabular-nums">
                          {entry.correctCount}/{snapshot.totalQuestions}
                        </td>
                        <td className="py-3.5 px-5 text-right font-mono font-bold tabular-nums">
                          {entry.score}
                        </td>
                        <td className="py-3.5 px-5 text-right font-mono tabular-nums">
                          {(entry.totalResponseMs / 1000).toFixed(2)}s
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
