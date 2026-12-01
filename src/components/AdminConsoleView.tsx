import React, { useCallback, useEffect, useState } from 'react';
import {
  Download,
  Edit3,
  Lock,
  LogOut,
  Play,
  Plus,
  RotateCcw,
  SkipForward,
  Square,
  Trash2,
  Users,
} from 'lucide-react';
import type {
  AdminStatePayload,
  DeviceTier,
  OptionKey,
  Question,
} from '../types';

interface AdminConsoleViewProps {
  tier: DeviceTier;
  token: string | null;
  onLoginSuccess: (token: string) => void;
  onLogout: () => void;
}

type AdminTab = 'players' | 'questions' | 'leaderboard';

interface QuestionDraft {
  id?: string;
  prompt: string;
  A: string;
  B: string;
  C: string;
  D: string;
  correctOption: OptionKey;
  durationSeconds: number;
}

const EMPTY_DRAFT: QuestionDraft = {
  prompt: '',
  A: '',
  B: '',
  C: '',
  D: '',
  correctOption: 'A',
  durationSeconds: 20,
};

export function AdminConsoleView({
  tier,
  token,
  onLoginSuccess,
  onLogout,
}: AdminConsoleViewProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const [adminState, setAdminState] = useState<AdminStatePayload | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('players');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const [editorOpen, setEditorOpen] = useState(false);
  const [draft, setDraft] = useState<QuestionDraft>(EMPTY_DRAFT);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [pendingDeleteQId, setPendingDeleteQId] = useState<string | null>(null);

  const isPhone = tier === 'phone';

  const fetchAdminState = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/admin/state', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      const data = await res.json();
      if (data?.ok) {
        setAdminState({
          snapshot: data.snapshot,
          players: data.players || [],
          questions: data.questions || [],
        });
      }
    } catch {
      // Transient fetch failure ignored during polling
    }
  }, [token, onLogout]);

  useEffect(() => {
    if (!token) return;
    fetchAdminState();
    const id = window.setInterval(fetchAdminState, 2000);
    return () => window.clearInterval(id);
  }, [token, fetchAdminState]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setIsLoggingIn(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok || !data?.token) {
        setAuthError(data?.error || 'Đăng nhập thất bại.');
        return;
      }
      onLoginSuccess(data.token);
      setPassword('');
    } catch {
      setAuthError('Không thể kết nối đến máy chủ.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  const runAdminPost = async (url: string, body?: unknown, successNote?: string) => {
    if (!token) return;
    setActionError(null);
    setActionMsg(null);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setActionError(data?.error || 'Thao tác không thành công.');
        return;
      }
      if (successNote) setActionMsg(successNote);
      await fetchAdminState();
    } catch {
      setActionError('Lỗi kết nối khi thực hiện thao tác.');
    }
  };

  const handleExportExcel = async () => {
    if (!token) return;
    setActionError(null);
    try {
      const res = await fetch('/api/admin/export', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (!res.ok) {
        setActionError('Không thể xuất file Excel.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `utc2-quiz-players-${new Date().toISOString().slice(0, 10)}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setActionMsg('Đã tải xuống file Excel (.xlsx) tự động căn chỉnh cột.');
    } catch {
      setActionError('Lỗi kết nối khi xuất dữ liệu.');
    }
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setActionError(null);
    const payload = {
      prompt: draft.prompt.trim(),
      options: {
        A: draft.A.trim(),
        B: draft.B.trim(),
        C: draft.C.trim(),
        D: draft.D.trim(),
      },
      correctOption: draft.correctOption,
      durationSeconds: Number(draft.durationSeconds) || 20,
    };

    try {
      const url = draft.id
        ? `/api/admin/questions/${encodeURIComponent(draft.id)}`
        : '/api/admin/questions';
      const method = draft.id ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setActionError(data?.error || 'Không thể lưu câu hỏi.');
        return;
      }
      setEditorOpen(false);
      setDraft(EMPTY_DRAFT);
      setActionMsg(draft.id ? 'Đã cập nhật câu hỏi.' : 'Đã thêm câu hỏi mới.');
      await fetchAdminState();
    } catch {
      setActionError('Lỗi kết nối khi lưu câu hỏi.');
    }
  };

  const handleDeleteQuestion = async (id: string) => {
    if (!token) return;
    setActionError(null);
    try {
      const res = await fetch(`/api/admin/questions/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      const data = await res.json();
      if (!res.ok || !data?.ok) {
        setActionError(data?.error || 'Không thể xóa câu hỏi.');
        return;
      }
      setPendingDeleteQId(null);
      setActionMsg('Đã xóa câu hỏi.');
      await fetchAdminState();
    } catch {
      setActionError('Lỗi kết nối khi xóa câu hỏi.');
    }
  };

  const openEditQuestion = (q: Question) => {
    setDraft({
      id: q.id,
      prompt: q.prompt,
      A: q.options.A,
      B: q.options.B,
      C: q.options.C,
      D: q.options.D,
      correctOption: q.correctOption,
      durationSeconds: q.durationSeconds,
    });
    setEditorOpen(true);
  };

  // LOGIN SCREEN
  if (!token) {
    return (
      <div className="flex-1 flex items-center justify-center px-4 py-10">
        <form
          onSubmit={handleLogin}
          className="w-full max-w-md bg-white text-[#271756] rounded-3xl shadow-2xl p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#271756] text-[#FBD534] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display font-bold text-xl text-[#271756]">
                Đăng nhập Quản trị viên
              </h1>
              <p className="text-xs text-[#271756]/65">
                Điều khiển phòng thi 500 người chơi & ngân hàng câu hỏi
              </p>
            </div>
          </div>

          {authError && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-medium text-red-800"
            >
              {authError}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label htmlFor="admin-user" className="block text-sm font-semibold mb-1.5">
                Tài khoản
              </label>
              <input
                id="admin-user"
                type="text"
                required
                autoComplete="username"
                placeholder="Admin"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#FEEFE0]/55 border border-[#271756]/20 text-[#271756] focus:outline-none focus:ring-2 focus:ring-[#FBD534]"
              />
            </div>

            <div>
              <label htmlFor="admin-pass" className="block text-sm font-semibold mb-1.5">
                Mật khẩu
              </label>
              <input
                id="admin-pass"
                type="password"
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#FEEFE0]/55 border border-[#271756]/20 text-[#271756] focus:outline-none focus:ring-2 focus:ring-[#FBD534]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoggingIn}
            className="w-full min-h-[48px] rounded-2xl bg-[#FBD534] hover:bg-[#f0c419] text-[#271756] font-display font-bold text-base transition-colors cursor-pointer disabled:opacity-60"
          >
            {isLoggingIn ? 'Đang xác thực...' : 'Đăng nhập Admin'}
          </button>
        </form>
      </div>
    );
  }

  const snapshot = adminState?.snapshot;
  const players = adminState?.players || [];
  const questions = adminState?.questions || [];

  const qLower = searchQuery.trim().toLowerCase();
  const filteredPlayers = qLower
    ? players.filter(
        (p) =>
          p.fullName.toLowerCase().includes(qLower) ||
          p.phone.toLowerCase().includes(qLower) ||
          (p.email || '').toLowerCase().includes(qLower) ||
          p.desiredMajor.toLowerCase().includes(qLower)
      )
    : players;

  const sortedTop10 = [...players]
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const aT = a.score > 0 ? a.totalResponseMs : Number.MAX_SAFE_INTEGER;
      const bT = b.score > 0 ? b.totalResponseMs : Number.MAX_SAFE_INTEGER;
      return aT - bT;
    })
    .slice(0, 10);

  const phaseLabels: Record<string, string> = {
    LOBBY: 'Đang chờ thí sinh',
    QUESTION: `Đang thi Câu ${(snapshot?.currentQuestionIndex ?? 0) + 1}/${snapshot?.totalQuestions ?? 0}`,
    REVEAL: `Công bố đáp án Câu ${(snapshot?.currentQuestionIndex ?? 0) + 1}`,
    FINISHED: 'Đã kết thúc · Top 10',
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 flex-1">
      {/* Admin Top Control Bar */}
      <div className="bg-white text-[#271756] rounded-3xl p-5 sm:p-6 shadow-xl space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-[#271756]/10 pb-4">
          <div>
            <p className="text-xs font-semibold text-[#271756]/60">
              Bảng điều khiển Quản trị viên · Đa luồng đồng bộ thời gian
            </p>
            <h1 className="font-display font-extrabold text-xl sm:text-2xl text-[#271756]">
              Trạng thái: {snapshot ? phaseLabels[snapshot.phase] : 'Đang tải...'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-[#FEEFE0] rounded-xl px-4 py-2 text-sm font-mono tabular-nums font-bold flex items-center gap-2">
              <Users className="w-4 h-4" />
              <span>
                Đã ghi danh: {snapshot?.registeredCount ?? 0} / {snapshot?.maxPlayers ?? 500}
              </span>
              <span className="text-[#271756]/50">·</span>
              <span>Online: {snapshot?.connectedCount ?? 0}</span>
            </div>

            <button
              type="button"
              onClick={handleExportExcel}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#271756] hover:bg-[#362273] text-[#FEEFE0] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Xuất Excel (.xlsx)</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#271756]/20 hover:bg-red-50 hover:text-red-700 text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </div>

        {/* Game Lifecycle Action Strip */}
        <div className="flex flex-wrap items-center gap-3">
          {snapshot?.phase === 'LOBBY' && (
            <button
              type="button"
              onClick={() => runAdminPost('/api/admin/game/start', undefined, 'Đã bắt đầu trò chơi đồng bộ!')}
              className="min-h-[46px] px-5 py-2.5 rounded-2xl bg-[#FBD534] hover:bg-[#f0c419] text-[#271756] font-display font-bold text-sm sm:text-base inline-flex items-center gap-2 shadow-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Bắt đầu trò chơi</span>
            </button>
          )}

          {(snapshot?.phase === 'QUESTION' || snapshot?.phase === 'REVEAL') && (
            <>
              <button
                type="button"
                onClick={() => runAdminPost('/api/admin/game/next', undefined, 'Đã chuyển sang bước tiếp theo.')}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FBD534] hover:bg-[#f0c419] text-[#271756] font-bold text-sm inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <SkipForward className="w-4 h-4" />
                <span>{snapshot.phase === 'QUESTION' ? 'Mở đáp án ngay' : 'Câu tiếp theo'}</span>
              </button>

              <button
                type="button"
                onClick={() => runAdminPost('/api/admin/game/end', undefined, 'Đã kết thúc và hiển thị Top 10.')}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Square className="w-4 h-4 fill-current" />
                <span>Kết thúc ngay</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() =>
              runAdminPost('/api/admin/game/reset', { clearPlayers: false }, 'Đã đưa phòng thi về trạng thái chờ (giữ nguyên danh sách thí sinh).')
            }
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[#271756]/20 hover:bg-[#FEEFE0] text-[#271756] font-semibold text-sm inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Chơi lại (Giữ thí sinh)</span>
          </button>

          {!confirmClearAll ? (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 font-semibold text-sm whitespace-nowrap shrink-0 cursor-pointer"
            >
              Xóa hết thí sinh
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmClearAll(false);
                  runAdminPost('/api/admin/game/reset', { clearPlayers: true }, 'Đã xóa toàn bộ danh sách thí sinh và đưa phòng về mới.');
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-red-600 text-white font-semibold text-sm whitespace-nowrap shrink-0 cursor-pointer"
              >
                Xác nhận xóa tất cả
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="min-h-[44px] px-3 py-2 rounded-xl border border-[#271756]/20 text-sm font-medium cursor-pointer"
              >
                Hủy
              </button>
            </div>
          )}
        </div>

        {actionMsg && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm font-medium text-emerald-800">
            {actionMsg}
          </div>
        )}
        {actionError && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-2.5 text-sm font-medium text-red-800">
            {actionError}
          </div>
        )}
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 p-1.5 bg-[#1b0f3e] rounded-2xl w-fit border border-[#FEEFE0]/12">
        <button
          type="button"
          onClick={() => setActiveTab('players')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'players'
              ? 'bg-[#FBD534] text-[#271756]'
              : 'text-[#FEEFE0]/80 hover:text-white'
          }`}
        >
          Danh sách thí sinh ({players.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('questions')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'questions'
              ? 'bg-[#FBD534] text-[#271756]'
              : 'text-[#FEEFE0]/80 hover:text-white'
          }`}
        >
          Ngân hàng câu hỏi ({questions.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('leaderboard')}
          className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'leaderboard'
              ? 'bg-[#FBD534] text-[#271756]'
              : 'text-[#FEEFE0]/80 hover:text-white'
          }`}
        >
          Top 10 trực tiếp
        </button>
      </div>

      {/* TAB 1: PLAYERS TABLE */}
      {activeTab === 'players' && (
        <div className="bg-white text-[#271756] rounded-3xl shadow-xl overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-[#271756]/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display font-bold text-lg">
              Thông tin người chơi đã gửi về máy chủ
            </h2>
            <input
              type="search"
              placeholder="Tìm theo tên, SĐT, email hoặc ngành học..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full sm:w-80 min-h-[42px] px-4 py-2 rounded-xl bg-[#FEEFE0]/55 border border-[#271756]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#FBD534]"
            />
          </div>

          {filteredPlayers.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#271756]/65">
              Chưa có thí sinh nào phù hợp hoặc chưa có thí sinh đăng ký.
            </div>
          ) : isPhone ? (
            <div className="divide-y divide-[#271756]/10">
              {filteredPlayers.map((p, idx) => (
                <div key={p.id} className="p-4 space-y-1.5 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-bold">
                      <span className="font-mono text-xs text-[#271756]/60 mr-2">#{idx + 1}</span>
                      {p.fullName}
                    </span>
                    <span className="font-mono font-bold tabular-nums">{p.score} đ</span>
                  </div>
                  <p className="text-xs text-[#271756]/75 font-mono tabular-nums">
                    {p.phone} · Sinh năm {p.birthYear} · {(p.totalResponseMs / 1000).toFixed(2)}s
                  </p>
                  {p.email && (
                    <p className="text-xs text-[#271756]/75 break-all">{p.email}</p>
                  )}
                  <p className="text-xs text-[#271756]/75">{p.desiredMajor}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FEEFE0]/60 border-b border-[#271756]/12 text-xs font-semibold text-[#271756]/75">
                    <th className="py-3 px-4 w-16 text-center">STT</th>
                    <th className="py-3 px-4">Họ và tên</th>
                    <th className="py-3 px-4">Số điện thoại</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4 text-right">Năm sinh</th>
                    <th className="py-3 px-4">Ngành muốn học</th>
                    <th className="py-3 px-4 text-right">Điểm</th>
                    <th className="py-3 px-4 text-right">Thời gian</th>
                    <th className="py-3 px-4">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#271756]/10 text-sm">
                  {filteredPlayers.map((p, idx) => (
                    <tr key={p.id} className="hover:bg-[#FEEFE0]/30">
                      <td className="py-3 px-4 text-center font-mono tabular-nums text-[#271756]/70">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-4 font-semibold">{p.fullName}</td>
                      <td className="py-3 px-4 font-mono tabular-nums">{p.phone}</td>
                      <td className="py-3 px-4 text-[#271756]/85">{p.email || '—'}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{p.birthYear}</td>
                      <td className="py-3 px-4">{p.desiredMajor}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">
                        {p.score}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {(p.totalResponseMs / 1000).toFixed(2)}s
                      </td>
                      <td className="py-3 px-4 text-xs">
                        {p.connected ? (
                          <span className="font-semibold text-emerald-700">Đang trực tuyến</span>
                        ) : (
                          <span className="text-[#271756]/60">Đã lưu hồ sơ</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: QUESTION BANK CRUD */}
      {activeTab === 'questions' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-lg text-[#FEEFE0]">
              Danh sách câu hỏi trắc nghiệm ABCD
            </h2>
            <button
              type="button"
              onClick={() => {
                setDraft(EMPTY_DRAFT);
                setEditorOpen(true);
              }}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#FBD534] hover:bg-[#f0c419] text-[#271756] font-bold text-sm inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Thêm câu hỏi</span>
            </button>
          </div>

          {editorOpen && (
            <form
              onSubmit={handleSaveQuestion}
              className="bg-white text-[#271756] rounded-3xl p-5 sm:p-6 shadow-xl space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-lg">
                  {draft.id ? 'Chỉnh sửa câu hỏi' : 'Thêm câu hỏi mới'}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    setEditorOpen(false);
                    setDraft(EMPTY_DRAFT);
                  }}
                  className="text-sm font-semibold text-[#271756]/70 hover:text-[#271756] cursor-pointer"
                >
                  Đóng
                </button>
              </div>

              <div>
                <label className="block text-sm font-semibold mb-1.5">Nội dung câu hỏi</label>
                <textarea
                  required
                  rows={2}
                  value={draft.prompt}
                  onChange={(e) => setDraft((d) => ({ ...d, prompt: e.target.value }))}
                  placeholder="Nhập nội dung câu hỏi..."
                  className="w-full px-4 py-2.5 rounded-xl bg-[#FEEFE0]/55 border border-[#271756]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#FBD534]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {(['A', 'B', 'C', 'D'] as OptionKey[]).map((key) => (
                  <div key={key}>
                    <label className="block text-xs font-semibold mb-1">Đáp án {key}</label>
                    <input
                      type="text"
                      required
                      value={draft[key]}
                      onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
                      placeholder={`Nội dung đáp án ${key}`}
                      className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#FEEFE0]/55 border border-[#271756]/20 text-sm focus:outline-none focus:ring-2 focus:ring-[#FBD534]"
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold mb-1">Đáp án đúng</label>
                  <select
                    value={draft.correctOption}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, correctOption: e.target.value as OptionKey }))
                    }
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#FEEFE0]/55 border border-[#271756]/20 text-sm"
                  >
                    <option value="A">Đáp án A</option>
                    <option value="B">Đáp án B</option>
                    <option value="C">Đáp án C</option>
                    <option value="D">Đáp án D</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Thời gian trả lời (giây)</label>
                  <input
                    type="number"
                    min={5}
                    max={120}
                    value={draft.durationSeconds}
                    onChange={(e) =>
                      setDraft((d) => ({ ...d, durationSeconds: Number(e.target.value) || 20 }))
                    }
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#FEEFE0]/55 border border-[#271756]/20 text-sm font-mono tabular-nums"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditorOpen(false);
                    setDraft(EMPTY_DRAFT);
                  }}
                  className="px-4 py-2 rounded-xl border border-[#271756]/20 text-sm font-semibold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#271756] hover:bg-[#362273] text-[#FEEFE0] text-sm font-bold cursor-pointer"
                >
                  {draft.id ? 'Cập nhật' : 'Lưu câu hỏi'}
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 gap-3.5">
            {questions.map((q, idx) => (
              <div
                key={q.id}
                className="bg-white text-[#271756] rounded-2xl p-5 shadow-md flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#271756]/65">
                    <span className="font-mono">Câu {idx + 1}</span>
                    <span>·</span>
                    <span className="font-mono tabular-nums">{q.durationSeconds} giây</span>
                    <span>·</span>
                    <span className="text-emerald-700">Đáp án đúng: {q.correctOption}</span>
                  </div>
                  <p className="font-display font-bold text-base sm:text-lg">{q.prompt}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-sm text-[#271756]/80">
                    {(['A', 'B', 'C', 'D'] as OptionKey[]).map((key) => (
                      <p
                        key={key}
                        className={q.correctOption === key ? 'font-bold text-emerald-700' : ''}
                      >
                        {key}. {q.options[key]}
                      </p>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditQuestion(q)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[#271756]/20 hover:bg-[#FEEFE0] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Sửa</span>
                  </button>

                  {pendingDeleteQId !== q.id ? (
                    <button
                      type="button"
                      onClick={() => setPendingDeleteQId(q.id)}
                      className="min-h-[38px] px-3 py-1.5 rounded-xl border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Xóa</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleDeleteQuestion(q.id)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl bg-red-600 text-white text-xs font-semibold cursor-pointer"
                      >
                        Xác nhận
                      </button>
                      <button
                        type="button"
                        onClick={() => setPendingDeleteQId(null)}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-[#271756]/20 text-xs cursor-pointer"
                      >
                        Hủy
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: LIVE TOP 10 */}
      {activeTab === 'leaderboard' && (
        <div className="bg-white text-[#271756] rounded-3xl shadow-xl overflow-hidden">
          <div className="p-5 border-b border-[#271756]/10">
            <h2 className="font-display font-bold text-lg">
              Top 10 thí sinh dẫn đầu (Điểm cao nhất · Thời gian ít nhất)
            </h2>
          </div>
          {sortedTop10.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#271756]/65">
              Chưa có dữ liệu điểm số.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FEEFE0]/60 border-b border-[#271756]/12 text-xs font-semibold text-[#271756]/75">
                    <th className="py-3 px-4">Hạng</th>
                    <th className="py-3 px-4">Họ và tên</th>
                    <th className="py-3 px-4">Số điện thoại</th>
                    <th className="py-3 px-4">Ngành muốn học</th>
                    <th className="py-3 px-4 text-right">Điểm</th>
                    <th className="py-3 px-4 text-right">Thời gian</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#271756]/10 text-sm">
                  {sortedTop10.map((p, idx) => (
                    <tr key={p.id} className={idx < 3 ? 'bg-[#FBD534]/15 font-semibold' : ''}>
                      <td className="py-3 px-4 font-mono font-bold tabular-nums">#{idx + 1}</td>
                      <td className="py-3 px-4">{p.fullName}</td>
                      <td className="py-3 px-4 font-mono tabular-nums">{p.phone}</td>
                      <td className="py-3 px-4">{p.desiredMajor}</td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums">
                        {p.score}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {(p.totalResponseMs / 1000).toFixed(2)}s
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
