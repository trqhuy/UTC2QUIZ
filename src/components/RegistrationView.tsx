import React, { useState } from 'react';
import { ArrowRight, Clock, ShieldCheck, Users } from 'lucide-react';
import { UTC2_MAJORS, type DeviceTier, type PlayerRegistrationPayload } from '../types';
import { getOrCreatePlayerId } from '../utils/registrationQueue';

interface RegistrationViewProps {
  tier: DeviceTier;
  registeredCount: number;
  maxPlayers: number;
  initialValues?: Partial<PlayerRegistrationPayload> | null;
  onSubmitReady: (payload: PlayerRegistrationPayload) => void;
  showRulesModal?: boolean;
}

export function RegistrationView({
  tier,
  registeredCount,
  maxPlayers,
  initialValues,
  onSubmitReady,
}: RegistrationViewProps) {
  const [fullName, setFullName] = useState(initialValues?.fullName || '');
  const [phone, setPhone] = useState(initialValues?.phone || '');
  const [email, setEmail] = useState(initialValues?.email || '');
  const [birthYear, setBirthYear] = useState(
    initialValues?.birthYear ? String(initialValues.birthYear) : '2008'
  );
  const [desiredMajor, setDesiredMajor] = useState(
    initialValues?.desiredMajor || UTC2_MAJORS[0]
  );
  const [customMajor, setCustomMajor] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isPhone = tier === 'phone';
  const isTablet = tier === 'tablet';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = fullName.trim();
    const cleanPhone = phone.replace(/\s+/g, '').trim();
    const cleanEmail = email.trim().toLowerCase();
    const parsedYear = Number(birthYear);
    const finalMajor =
      desiredMajor === 'Ngành khác' ? customMajor.trim() || 'Ngành khác' : desiredMajor;

    if (cleanName.length < 2) {
      setErrorMsg('Vui lòng nhập đầy đủ họ và tên của bạn.');
      return;
    }
    if (!/^(0|\+84)[0-9]{8,10}$/.test(cleanPhone)) {
      setErrorMsg('Số điện thoại không hợp lệ (ví dụ: 0901234567).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Địa chỉ email không hợp lệ (ví dụ: tenban@gmail.com).');
      return;
    }
    if (!Number.isInteger(parsedYear) || parsedYear < 1975 || parsedYear > 2016) {
      setErrorMsg('Năm sinh hợp lệ từ 1975 đến 2016.');
      return;
    }
    if (!finalMajor) {
      setErrorMsg('Vui lòng chọn hoặc nhập ngành bạn muốn học.');
      return;
    }

    setErrorMsg(null);
    const payload: PlayerRegistrationPayload = {
      id: getOrCreatePlayerId(),
      fullName: cleanName,
      phone: cleanPhone,
      email: cleanEmail,
      birthYear: parsedYear,
      desiredMajor: finalMajor,
      clientCreatedAt: new Date().toISOString(),
    };
    onSubmitReady(payload);
  };

  const formCard = (
    <form
      onSubmit={handleSubmit}
      noValidate
      className={`bg-white text-[#271756] rounded-3xl shadow-2xl border border-[#FEEFE0]/30 ${
        isPhone ? 'p-5 pb-24' : isTablet ? 'p-7' : 'p-8'
      }`}
    >
      <div className="mb-5">
        <p className="text-xs font-semibold tracking-wide text-[#271756]/65">
          Ghi danh thí sinh · Phòng tối đa {maxPlayers} người
        </p>
        <h2 className="mt-1 font-display font-bold text-xl sm:text-2xl text-[#271756] text-balance">
          Thông tin tham gia trò chơi
        </h2>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="mb-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-medium text-red-800"
        >
          {errorMsg}
        </div>
      )}

      <div className={isTablet ? 'grid grid-cols-2 gap-4' : 'space-y-4'}>
        {/* Họ và tên */}
        <div className={isTablet ? 'col-span-2' : ''}>
          <label htmlFor="reg-fullname" className="block text-sm font-semibold text-[#271756] mb-1.5">
            Họ và tên
          </label>
          <input
            id="reg-fullname"
            type="text"
            required
            autoComplete="name"
            placeholder="Ví dụ: Nguyễn Văn An"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#FEEFE0]/55 border border-[#271756]/20 text-[#271756] placeholder:text-[#271756]/45 focus:outline-none focus:ring-2 focus:ring-[#FBD534] focus:border-[#271756] text-base"
          />
        </div>

        {/* Số điện thoại */}
        <div>
          <label htmlFor="reg-phone" className="block text-sm font-semibold text-[#271756] mb-1.5">
            Số điện thoại
          </label>
          <input
            id="reg-phone"
            type="tel"
            inputMode="tel"
            required
            autoComplete="tel"
            placeholder="0901234567"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#FEEFE0]/55 border border-[#271756]/20 text-[#271756] placeholder:text-[#271756]/45 focus:outline-none focus:ring-2 focus:ring-[#FBD534] focus:border-[#271756] text-base font-mono tabular-nums"
          />
        </div>

        {/* Năm sinh */}
        <div>
          <label htmlFor="reg-birthyear" className="block text-sm font-semibold text-[#271756] mb-1.5">
            Năm sinh
          </label>
          <input
            id="reg-birthyear"
            type="number"
            inputMode="numeric"
            min={1975}
            max={2016}
            required
            placeholder="2008"
            value={birthYear}
            onChange={(e) => setBirthYear(e.target.value)}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#FEEFE0]/55 border border-[#271756]/20 text-[#271756] placeholder:text-[#271756]/45 focus:outline-none focus:ring-2 focus:ring-[#FBD534] focus:border-[#271756] text-base font-mono tabular-nums"
          />
        </div>

        {/* Email */}
        <div className={isTablet ? 'col-span-2' : ''}>
          <label htmlFor="reg-email" className="block text-sm font-semibold text-[#271756] mb-1.5">
            Email
          </label>
          <input
            id="reg-email"
            type="email"
            inputMode="email"
            required
            autoComplete="email"
            placeholder="tenban@gmail.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#FEEFE0]/55 border border-[#271756]/20 text-[#271756] placeholder:text-[#271756]/45 focus:outline-none focus:ring-2 focus:ring-[#FBD534] focus:border-[#271756] text-base"
          />
        </div>

        {/* Ngành muốn học */}
        <div className={isTablet ? 'col-span-2' : ''}>
          <label htmlFor="reg-major" className="block text-sm font-semibold text-[#271756] mb-1.5">
            Ngành đang muốn học khi lên đại học
          </label>
          <select
            id="reg-major"
            value={desiredMajor}
            onChange={(e) => setDesiredMajor(e.target.value)}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#FEEFE0]/55 border border-[#271756]/20 text-[#271756] focus:outline-none focus:ring-2 focus:ring-[#FBD534] focus:border-[#271756] text-base cursor-pointer"
          >
            {UTC2_MAJORS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        {desiredMajor === 'Ngành khác' && (
          <div className={isTablet ? 'col-span-2' : ''}>
            <label htmlFor="reg-custom-major" className="block text-sm font-semibold text-[#271756] mb-1.5">
              Nhập tên ngành mong muốn
            </label>
            <input
              id="reg-custom-major"
              type="text"
              placeholder="Ví dụ: Trí tuệ nhân tạo"
              value={customMajor}
              onChange={(e) => setCustomMajor(e.target.value)}
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#FEEFE0]/55 border border-[#271756]/20 text-[#271756] focus:outline-none focus:ring-2 focus:ring-[#FBD534] focus:border-[#271756] text-base"
            />
          </div>
        )}
      </div>

      {/* Desktop & Tablet inline submit button */}
      {!isPhone && (
        <div className="mt-6">
          <button
            type="submit"
            className="w-full min-h-[52px] px-6 py-3.5 rounded-2xl bg-[#FBD534] hover:bg-[#f0c419] active:scale-[0.99] text-[#271756] font-display font-bold text-base sm:text-lg flex items-center justify-center gap-2.5 shadow-lg shadow-[#FBD534]/25 transition-all cursor-pointer"
          >
            <span>Sẵn sàng tham gia</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Phone sticky bottom thumb-zone CTA */}
      {isPhone && (
        <div className="fixed bottom-0 left-0 right-0 z-40 p-3 pb-safe bg-gradient-to-t from-[#271756] via-[#271756]/95 to-transparent">
          <button
            type="submit"
            className="w-full min-h-[52px] px-6 py-3 rounded-2xl bg-[#FBD534] active:scale-[0.98] text-[#271756] font-display font-bold text-base flex items-center justify-center gap-2 shadow-xl transition-transform cursor-pointer"
          >
            <span>Sẵn sàng</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      )}
    </form>
  );

  // PHONE LAYOUT (< 640px)
  if (isPhone) {
    return (
      <div className="w-full px-4 py-5 space-y-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-[#FBD534]">
            Đấu trường UTC2 · {registeredCount}/{maxPlayers} đã ghi danh
          </p>
          <h1 className="font-display font-extrabold text-2xl leading-tight text-[#FEEFE0] text-balance">
            Đấu Trường Trắc Nghiệm Trực Tuyến
          </h1>
          <p className="text-sm text-[#FEEFE0]/80">
            Điền thông tin để vào phòng chờ đồng bộ cùng 500 bạn thí sinh.
          </p>
        </div>
        {formCard}
      </div>
    );
  }

  // TABLET LAYOUT (640px - 1023px)
  if (isTablet) {
    return (
      <div className="w-full max-w-2xl mx-auto px-6 py-8 space-y-6">
        <div className="text-center space-y-2">
          <p className="text-xs font-semibold tracking-wide text-[#FBD534]">
            Đấu trường 500 người chơi · Đã sẵn sàng: {registeredCount}/{maxPlayers}
          </p>
          <h1 className="font-display font-extrabold text-3xl text-[#FEEFE0] text-balance">
            Đấu Trường Trắc Nghiệm UTC2
          </h1>
          <p className="text-sm text-[#FEEFE0]/80 max-w-lg mx-auto">
            Nhập thông tin cá nhân và ngành học yêu thích, sau đó nhấn Sẵn sàng để đồng bộ vào hàng chờ thi đấu.
          </p>
        </div>
        {formCard}
      </div>
    );
  }

  // DESKTOP LAYOUT (>= 1024px)
  return (
    <div className="w-full max-w-6xl mx-auto px-8 py-10 flex-1 flex items-center">
      <div className="w-full grid grid-cols-12 gap-10 items-stretch">
        {/* Left Hero & Format Showcase */}
        <div className="col-span-6 flex flex-col justify-between py-2">
          <div className="space-y-5">
            <p className="text-sm font-semibold text-[#FBD534]">
              Phân hiệu Trường ĐH Giao thông Vận tải tại TP.HCM (UTC2)
            </p>
            <h1 className="font-display font-extrabold text-4xl xl:text-5xl leading-[1.12] text-[#FEEFE0] text-balance">
              Đấu Trường Trắc Nghiệm Đồng Bộ 500 Thí Sinh
            </h1>
            <p className="text-base text-[#FEEFE0]/80 leading-relaxed max-w-xl">
              Cùng lúc tranh tài qua bộ câu hỏi trắc nghiệm ABCD với đồng hồ đếm ngược đồng bộ theo thời gian thực. Top 10 thí sinh đạt điểm cao nhất với tổng thời gian ngắn nhất sẽ được vinh danh ngay sau vòng cuối.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-3 gap-4 border-t border-[#FEEFE0]/15 pt-6">
            <div>
              <div className="flex items-center gap-2 text-[#FBD534] font-semibold text-sm">
                <Users className="w-4 h-4 shrink-0" />
                <span>Sĩ số trực tuyến</span>
              </div>
              <p className="mt-1 font-mono font-bold text-2xl text-[#FEEFE0] tabular-nums">
                {registeredCount}/{maxPlayers}
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-[#FBD534] font-semibold text-sm">
                <Clock className="w-4 h-4 shrink-0" />
                <span>Đồng bộ thời gian</span>
              </div>
              <p className="mt-1 font-display font-bold text-lg text-[#FEEFE0]">
                Đa luồng UTC
              </p>
            </div>
            <div>
              <div className="flex items-center gap-2 text-[#FBD534] font-semibold text-sm">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Chống nghẽn gói</span>
              </div>
              <p className="mt-1 font-display font-bold text-lg text-[#FEEFE0]">
                Tự động gửi lại
              </p>
            </div>
          </div>
        </div>

        {/* Right Registration Card */}
        <div className="col-span-6">{formCard}</div>
      </div>
    </div>
  );
}
