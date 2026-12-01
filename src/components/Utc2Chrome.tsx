import React from 'react';
import type { DeviceTier } from '../types';

interface Utc2ChromeProps {
  tier: DeviceTier;
  mode: 'player' | 'admin';
  onToggleMode: () => void;
  onNavigateSection?: (section: 'arena' | 'rules') => void;
  activePlayerCount?: number;
  maxPlayers?: number;
  children: React.ReactNode;
}

export function Utc2LogoMark({ size = 36 }: { size?: number }) {
  return (
    <img
      src="/assets/aistudio/LogoUTC_f353679c.jpg"
      alt="Logo Trường Đại học Giao thông Vận tải"
      width={size}
      height={size}
      style={{ width: size, height: size }}
      referrerPolicy="no-referrer"
      className="shrink-0 rounded-full object-cover bg-white"
    />
  );
}

export function Utc2Chrome({
  tier,
  mode,
  onToggleMode,
  onNavigateSection,
  activePlayerCount,
  maxPlayers = 500,
  children,
}: Utc2ChromeProps) {
  const isPhone = tier === 'phone';
  const isDesktop = tier === 'desktop';

  return (
    <div className="min-h-screen flex flex-col bg-[#271756] text-[#FEEFE0] relative overflow-x-hidden">
      {/* Subtle architectural gradient atmosphere */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(251,213,52,0.12),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(254,239,224,0.08),transparent_50%)]"
      />

      {/* Top Navigation Bar - Strict 3-Zone Contract */}
      <header className="sticky top-0 z-30 border-b border-[#FEEFE0]/12 bg-[#271756]/95 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center gap-3 min-w-0 shrink-0">
            <Utc2LogoMark size={isPhone ? 30 : 38} />
            <div className="min-w-0">
              <span className="block font-display font-bold text-sm sm:text-base tracking-tight text-[#FEEFE0] whitespace-nowrap truncate">
                {isPhone ? 'UTC2 Quiz Arena' : 'TRƯỜNG ĐH GIAO THÔNG VẬN TẢI · PHÂN HIỆU TP.HCM'}
              </span>
            </div>
          </div>

          {/* Zone 2: Clean Single-Line Nav Links (Desktop) */}
          {isDesktop && (
            <nav className="flex items-center gap-7 text-sm font-medium text-[#FEEFE0]/80">
              <button
                type="button"
                onClick={() => {
                  if (mode === 'admin') onToggleMode();
                  onNavigateSection?.('arena');
                }}
                className="hover:text-[#FBD534] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Phòng thi
              </button>
              <button
                type="button"
                onClick={() => {
                  if (mode === 'admin') onToggleMode();
                  onNavigateSection?.('rules');
                }}
                className="hover:text-[#FBD534] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Thể lệ
              </button>
              {typeof activePlayerCount === 'number' && (
                <span className="text-xs font-mono tabular-nums text-[#FEEFE0]/70 whitespace-nowrap shrink-0">
                  Sĩ số: {activePlayerCount}/{maxPlayers}
                </span>
              )}
            </nav>
          )}

          {/* Zone 3: Action only rendered when on /admin */}
          {mode === 'admin' ? (
            <div className="shrink-0">
              <button
                type="button"
                onClick={onToggleMode}
                className="px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl border border-[#FBD534]/50 text-[#FBD534] hover:bg-[#FBD534] hover:text-[#271756] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
              >
                Về phòng thi
              </button>
            </div>
          ) : (
            <div className="shrink-0 lg:hidden">
              {typeof activePlayerCount === 'number' && (
                <span className="text-xs font-mono tabular-nums text-[#FBD534] whitespace-nowrap">
                  {activePlayerCount}/{maxPlayers}
                </span>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Main Content Stage */}
      <main className="relative z-10 flex-1 flex flex-col">
        {children}
      </main>

      {/* Bottom Institutional Wave Footer (Tablet & Desktop, compact on Phone) */}
      <footer className="relative z-10 mt-auto">
        {!isPhone && (
          <div className="relative w-full overflow-hidden leading-none">
            <svg
              viewBox="0 0 1440 72"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="w-full h-10 sm:h-14 block"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path
                d="M0 36C280 72 620 0 980 28C1180 44 1340 24 1440 12V72H0V36Z"
                fill="#FBD534"
                fillOpacity="0.9"
              />
              <path
                d="M0 44C320 76 680 12 1040 38C1220 51 1350 36 1440 26V72H0V44Z"
                fill="#1b0f3e"
              />
            </svg>
          </div>
        )}
        <div className="bg-[#1b0f3e] border-t border-[#FEEFE0]/10 py-3.5 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#FEEFE0]/70">
            <span>Phân hiệu Trường Đại học Giao thông Vận tải tại TP. Hồ Chí Minh (UTC2)</span>
            <span className="font-display font-semibold text-[#FBD534]">
              Kết nối tri thức – Kiến tạo tương lai
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
