import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarDaysIcon,
  ChatBubbleLeftRightIcon,
  CheckCircleIcon,
  Cog6ToothIcon,
  EnvelopeIcon,
  EnvelopeOpenIcon,
  ExclamationTriangleIcon,
  EyeSlashIcon,
  GiftIcon,
  MapPinIcon,
  MoonIcon,
  MusicalNoteIcon,
  PencilSquareIcon,
  SparklesIcon,
  StarIcon,
  SunIcon,
  TicketIcon,
  TrashIcon,
  TrophyIcon,
  UsersIcon,
} from '@heroicons/react/24/outline';
import YepCommentCard, { YEP_LINK_RE } from '../components/Yep/YepCommentCard';
import YepManager from '../components/Yep/YepManager';
import YepTicket from '../components/Yep/YepTicket';
import YepWordCloud from '../components/Yep/YepWordCloud';
import { yepConfetti } from '../components/Yep/yepConfetti';
import '../components/Yep/yep.css';
import {
  TBA,
  YEP_ASSETS,
  type YepEvent,
  type YepOverview,
  type YepRegistration,
  type YepReply,
  eventStart,
  eventWhen,
  yepErrorMessage,
  yepService,
} from '../services/yep.service';

/**
 * YEP – Year End Party (HCNS SK 2026-11-27): trang yep.amcare.vn (repo trunganh-group/yep, nhánh sk) chuyển vào HRM
 * để không phải dùng domain riêng. Nhân viên đăng nhập HRM = người đăng ký, nên không phải gõ mã NV / họ tên / phòng ban.
 * Luật & dữ liệu ở backend (hrm/yep.py).
 */

/** Kết quả gửi thư xác nhận kèm ảnh vé (backend gửi ngay khi bấm đăng ký) — nhân viên không tự tải / in vé. */
const inviteNotice = (reg: YepRegistration): { kind: 'mail' | 'warn' | 'done'; text: string } => {
  if (reg.participation !== 'yes') return { kind: 'done', text: 'Đã ghi nhận bạn không tham gia YEP.' };
  const { status, email } = reg.invite;
  if (status === 'sent') return { kind: 'mail', text: `Vé của bạn đã được gửi tới email ${email}. Kiểm tra hộp thư (cả mục Spam / Quảng cáo) nhé!` };
  if (status === 'pending') return { kind: 'mail', text: `Đang gửi vé tới email ${email}...` };
  if (status === 'failed') return { kind: 'warn', text: `Đã lưu đăng ký nhưng chưa gửi được vé tới email ${email}. Bấm "Sửa đăng ký" → "Cập nhật đăng ký" để gửi lại, hoặc báo HCNS.` };
  if (status === 'no_email' && reg.invite.bad_email) return { kind: 'warn', text: `Đã lưu đăng ký nhưng email trong hồ sơ của bạn (${reg.invite.bad_email}) sai định dạng nên chưa gửi được vé. Báo HCNS sửa email rồi bấm "Sửa đăng ký" → "Cập nhật đăng ký".` };
  if (status === 'no_email') return { kind: 'warn', text: 'Đã lưu đăng ký nhưng hồ sơ của bạn chưa có email nên chưa gửi được vé. Báo HCNS bổ sung email rồi bấm "Sửa đăng ký" → "Cập nhật đăng ký".' };
  return { kind: 'done', text: 'Đã ghi nhận bạn không tham gia YEP.' };
};

const NOTICE_ICON = { mail: EnvelopeIcon, warn: ExclamationTriangleIcon, done: CheckCircleIcon };

const FONT_LINK_ID = 'yep-title-fonts';

const scrollToId = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });

const Card: React.FC<{ id?: string; icon: React.ElementType; title: string; children: React.ReactNode; className?: string }> = ({ id, icon: Icon, title, children, className = '' }) => (
  <section id={id} className={`scroll-mt-4 bg-[var(--yep-card)] text-[color:var(--yep-text)] rounded-3xl shadow-lg p-5 sm:p-7 ${className}`}>
    <h2 className="flex items-center gap-2 text-lg font-extrabold text-[color:var(--yep-title)] mb-4">
      <Icon className="h-6 w-6 text-[color:var(--yep-icon)]" /> {title}
    </h2>
    {children}
  </section>
);

const Countdown: React.FC<{ event: YepEvent }> = ({ event }) => {
  const target = eventStart(event);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!target) return undefined;
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [target?.getTime()]);
  if (!target) return null;
  const seconds = Math.floor((target.getTime() - now) / 1000);
  if (seconds <= 0) return <p className="text-xl font-extrabold text-[#F2C75C] mb-6">🎉 Đêm tiệc đã bắt đầu!</p>;
  const units: [number, string][] = [
    [Math.floor(seconds / 86400), 'ngày'], [Math.floor((seconds % 86400) / 3600), 'giờ'],
    [Math.floor((seconds % 3600) / 60), 'phút'], [seconds % 60, 'giây'],
  ];
  return (
    <div className="flex justify-center gap-2 sm:gap-3 mb-7">
      {units.map(([v, label]) => (
        <div key={label} className="flex-1 sm:flex-none sm:min-w-[76px] rounded-2xl px-2 py-2.5 bg-black/20 ring-1 ring-[#FFE9A8]/25">
          <strong className="block text-2xl sm:text-3xl font-extrabold leading-tight text-[#F2C75C] tabular-nums">{String(v).padStart(2, '0')}</strong>
          <span className="text-[11px] font-semibold uppercase tracking-widest text-white/80">{label}</span>
        </div>
      ))}
    </div>
  );
};

const Yep: React.FC = () => {
  const [data, setData] = useState<YepOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showManager, setShowManager] = useState(false);
  // Giao diện sáng / tối như trang YEP cũ — nhớ lựa chọn trên máy này (localStorage 'yep-theme').
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('yep-theme') === 'dark';
    } catch {
      return false;
    }
  });
  const toggleTheme = () => setDark((d) => {
    const next = !d;
    try {
      localStorage.setItem('yep-theme', next ? 'dark' : 'light');
    } catch {
      /* trình duyệt chặn lưu (chế độ riêng tư) — vẫn đổi giao diện cho lần xem này */
    }
    return next;
  });
  // Đăng ký
  const [editing, setEditing] = useState(false);
  const [region, setRegion] = useState<string | null>(null);
  const [participation, setParticipation] = useState<string | null>(null);
  const [regBusy, setRegBusy] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  // Văn nghệ
  const [program, setProgram] = useState('');
  const [perfType, setPerfType] = useState('');
  const [perfBusy, setPerfBusy] = useState(false);
  const [perfMsg, setPerfMsg] = useState<{ ok: boolean; text: string } | null>(null);
  // Chia sẻ
  const [nickname, setNickname] = useState('');
  const [comment, setComment] = useState('');
  const [cmtBusy, setCmtBusy] = useState(false);
  const [cmtError, setCmtError] = useState<string | null>(null);

  const load = useCallback(() => {
    yepService.overview()
      .then((d) => {
        setData(d);
        setError(null);
        const reg = d.me?.registration;
        setRegion(reg?.region ?? null);
        setParticipation(reg?.participation ?? null);
      })
      .catch((err) => setError(yepErrorMessage(err, 'Không tải được trang YEP')));
  }, []);

  useEffect(() => {
    load();
    if (!document.getElementById(FONT_LINK_ID)) {
      const link = document.createElement('link');
      link.id = FONT_LINK_ID;
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Cinzel:wght@700&family=Great+Vibes&family=Montserrat:wght@800&display=swap';
      document.head.appendChild(link);
    }
    const t = window.setTimeout(() => yepConfetti({ count: 100, originY: 0.6 }), 400);
    return () => window.clearTimeout(t);
  }, [load]);

  // Route dùng <Layout fullBleed> (không có padding) → các trạng thái phụ tự thêm khoảng cách.
  if (error) return <p className="p-4 sm:p-6 text-sm text-red-600">{error}</p>;
  if (!data) return <p className="p-4 sm:p-6 text-sm text-gray-500">Đang tải...</p>;

  const { event, me, choices, is_manager: isManager } = data;
  if (!event) {
    return (
      <div className="p-4 sm:p-6">
        <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center text-sm text-gray-500">
          {data.closed
            ? (data.closed_message || 'Trang YEP chưa mở cho nhân viên. HCNS sẽ thông báo khi mở đăng ký.')
            : 'Chưa có sự kiện YEP nào. HCNS sẽ thông báo khi mở đăng ký.'}
        </div>
      </div>
    );
  }

  const reg = me?.registration || null;
  const showForm = !!me && me.can_register && event.registration_open && (!reg || editing);
  const regOpen = event.registration_open;

  const submitRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!region || !participation) {
      setRegError('Chọn vùng / miền và có tham gia hay không.');
      return;
    }
    setRegBusy(true);
    setRegError(null);
    try {
      const res = await yepService.register(region, participation);
      setData((d) => d && { ...d, me: res.me, stats: res.stats });
      setEditing(false);
      if (res.me.registration?.participation === 'yes') yepConfetti({ count: 200, originY: 0.8 });
      window.setTimeout(() => scrollToId('dang-ky'), 150);
    } catch (err) {
      setRegError(yepErrorMessage(err, 'Không đăng ký được'));
    } finally {
      setRegBusy(false);
    }
  };

  const submitPerformance = async (e: React.FormEvent) => {
    e.preventDefault();
    setPerfBusy(true);
    setPerfMsg(null);
    try {
      const res = await yepService.addPerformance(program, perfType);
      setData((d) => d && { ...d, me: res.me, stats: res.stats });
      setProgram('');
      setPerfType('');
      setPerfMsg({ ok: true, text: 'Đăng ký tham gia văn nghệ thành công!' });
    } catch (err) {
      setPerfMsg({ ok: false, text: yepErrorMessage(err, 'Không đăng ký được tiết mục') });
    } finally {
      setPerfBusy(false);
    }
  };

  const removePerformance = async (id: number, name: string) => {
    if (!window.confirm(`Huỷ tiết mục "${name}"?`)) return;
    try {
      const res = await yepService.deletePerformance(id);
      setData((d) => d && { ...d, me: res.me, stats: res.stats });
    } catch (err) {
      setPerfMsg({ ok: false, text: yepErrorMessage(err, 'Không huỷ được tiết mục') });
    }
  };

  const commentHasLink = YEP_LINK_RE.test(comment) || YEP_LINK_RE.test(nickname);
  const submitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (commentHasLink) return;
    setCmtBusy(true);
    setCmtError(null);
    try {
      const res = await yepService.addComment(nickname, comment);
      setData((d) => d && { ...d, comments: res.comments, stats: res.stats });
      setComment('');
    } catch (err) {
      setCmtError(yepErrorMessage(err, 'Không gửi được chia sẻ'));
    } finally {
      setCmtBusy(false);
    }
  };

  const removeComment = async (c: YepReply, replyCount: number) => {
    const isReply = !data.comments.some((x) => x.id === c.id);
    const what = isReply ? 'câu trả lời' : 'chia sẻ';
    const extra = replyCount ? ` (xoá luôn ${replyCount} câu trả lời)` : '';
    if (!window.confirm(`Xoá ${what} của "${c.nickname}"${extra}?`)) return;
    try {
      const res = await yepService.deleteComment(c.id);
      setData((d) => d && { ...d, comments: res.comments, stats: res.stats });
    } catch (err) {
      setCmtError(yepErrorMessage(err, `Không xoá được ${what}`));
    }
  };

  // Thả cảm xúc (HCNS SK 2026-12-11): đổi ngay trên màn hình rồi lấy lại số đúng từ backend; lỗi thì trả về như cũ.
  const patchReactions = (id: number, patch: Pick<YepReply, 'reactions' | 'my_reaction'>) => setData((d) => d && {
    ...d,
    comments: d.comments.map((c) => (c.id === id ? { ...c, ...patch }
      : { ...c, replies: (c.replies || []).map((r) => (r.id === id ? { ...r, ...patch } : r)) })),
  });
  const reactComment = async (target: YepReply, value: string) => {
    const next = value === target.my_reaction ? '' : value; // bấm lại cảm xúc đang chọn = gỡ
    const counts = { ...target.reactions };
    if (target.my_reaction) {
      counts[target.my_reaction] = (counts[target.my_reaction] || 1) - 1;
      if (counts[target.my_reaction] <= 0) delete counts[target.my_reaction];
    }
    if (next) counts[next] = (counts[next] || 0) + 1;
    patchReactions(target.id, { reactions: counts, my_reaction: next || null });
    try {
      const res = await yepService.reactComment(target.id, next);
      patchReactions(res.id, { reactions: res.reactions, my_reaction: res.my_reaction });
    } catch (err) {
      patchReactions(target.id, { reactions: target.reactions, my_reaction: target.my_reaction });
      throw err;
    }
  };

  const replyComment = async (parentId: number, text: string) => {
    const res = await yepService.addComment(nickname, text, parentId);
    setData((d) => d && { ...d, comments: res.comments, stats: res.stats });
  };

  const input = 'w-full px-3 py-2.5 border border-[color:var(--yep-line)] rounded-xl text-sm bg-[var(--yep-field)] text-[color:var(--yep-strong)] placeholder:text-[color:var(--yep-muted)] focus:outline-none focus:ring-2 focus:ring-[#2E7A2E]';
  const lockedBox = 'w-full px-3 py-2.5 rounded-xl text-sm bg-[var(--yep-locked)] border border-[color:var(--yep-line-soft)] text-[color:var(--yep-strong)] font-semibold';
  const primaryBtn = 'inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-br from-[#2E7A2E] to-[#1D4E1D] text-white font-bold shadow hover:brightness-110 disabled:opacity-50';
  const radio = (name: string, value: string, label: string, current: string | null, onPick: (v: string) => void) => (
    <label key={value} className={`flex-1 flex items-center gap-2 px-4 py-2.5 rounded-xl border-2 cursor-pointer text-sm font-semibold transition
      ${current === value ? 'border-[color:var(--yep-icon)] bg-[var(--yep-panel)] text-[color:var(--yep-title)]' : 'border-[color:var(--yep-line)] bg-[var(--yep-field)] text-[color:var(--yep-text)] hover:border-[color:var(--yep-muted)]'}`}>
      <input type="radio" name={name} value={value} checked={current === value} onChange={() => onPick(value)} className="accent-[#2E7A2E]" />
      {label}
    </label>
  );
  const meta: [React.ElementType, string, string][] = [
    [CalendarDaysIcon, 'Thời gian', eventWhen(event)],
    [MapPinIcon, 'Địa điểm', event.venue_name || TBA],
    [SparklesIcon, 'Dresscode', event.dresscode || TBA],
  ];

  // Nền phủ kín vùng nội dung (route dùng <Layout fullBleed>). grow = lấp đầy khi nội dung ngắn; shrink-0 = khung
  // flex min-h-0 của Layout không co được trang lại → nội dung dài thì <main> cuộn. KHÔNG đặt overflow-hidden ở khung
  // này: item flex có overflow khác visible bị co về vừa màn hình → trang bị cắt, mất thanh cuộn (lỗi bản đầu).
  return (
    <div className={`yep-page grow shrink-0 min-w-0 overflow-x-clip ${dark ? 'yep-dark' : ''}`}>
      {isManager && !event.open_to_staff && (
        <div className="flex flex-wrap items-center gap-3 border-b border-amber-200 bg-amber-50 px-4 sm:px-6 py-3 text-sm text-amber-900">
          <EyeSlashIcon className="h-5 w-5 shrink-0" />
          <p className="flex-1 min-w-[220px]">
            <b>Đang xem trước — nhân viên chưa thấy trang này.</b> Chỉ Admin / HCNS vào được. Đăng ký thử lúc này vẫn được
            lưu và chiếm số may mắn, nên xoá dữ liệu thử trước khi mở. Khi sẵn sàng, bật "Mở trang YEP cho toàn bộ nhân viên"
            trong Quản lý YEP.
          </p>
          <button onClick={() => setShowManager(true)}
            className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white ring-1 ring-amber-300 font-semibold hover:bg-amber-100">
            <Cog6ToothIcon className="h-4 w-4" /> Quản lý YEP
          </button>
        </div>
      )}
      {/* Nút sáng / tối (như trang YEP cũ): góc phải trên, dính theo khi cuộn */}
      <div className="sticky top-0 z-30 h-0">
        <button type="button" onClick={toggleTheme}
          title={dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
          aria-label={dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
          className="yep-theme-toggle absolute right-3 top-3 h-10 w-10 sm:h-12 sm:w-12 rounded-full flex items-center justify-center transition hover:scale-110">
          {dark ? <SunIcon className="h-5 w-5 sm:h-6 sm:w-6" /> : <MoonIcon className="h-5 w-5 sm:h-6 sm:w-6" />}
        </button>
      </div>
      {/* ── Banner kiểu poster ─────────────────────────────────────────── */}
      <header className="yep-hero px-4 pt-[52px] pb-[60px] sm:px-6 sm:pt-20 sm:pb-24 text-center text-white">
        {isManager && (
          <button onClick={() => setShowManager(true)}
            className="absolute right-16 sm:right-20 top-3 z-10 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-sm font-semibold backdrop-blur">
            <Cog6ToothIcon className="h-4 w-4" /> Quản lý YEP
          </button>
        )}
        <div className="relative z-[1] max-w-3xl mx-auto">
          <img src={YEP_ASSETS.logoWhite} alt={event.company_name} className="h-[76px] sm:h-24 w-auto mx-auto mb-[18px] sm:mb-[22px] drop-shadow-lg" />
          <h1 className="yep-title" aria-label={event.name}>
            <span className="yep-title-main" aria-hidden="true">Year End</span>
            <span className="yep-title-script" aria-hidden="true">Party</span>
            <span className="yep-title-year" aria-hidden="true">{event.year}</span>
          </h1>
          {/* Repo yep nhánh hoangph-sk: cùng font với "YEAR END"; năm = năm sự kiện + 1 */}
          <p className="yep-newyear">Happy New Year {event.year + 1}</p>
          <p className="max-w-xl mx-auto mb-6 text-base sm:text-lg font-medium text-white/90">Cả năm làm hết mình – Year End chơi hết nấc!</p>
          <div className="flex flex-wrap justify-center gap-3 mb-7">
            {meta.map(([Icon, label, value]) => (
              <div key={label} className="flex items-center gap-2.5 pl-2 pr-4 py-2 rounded-2xl text-left bg-black/20 ring-1 ring-white/20 backdrop-blur w-full sm:w-auto">
                <span className="yep-gold h-9 w-9 rounded-xl flex items-center justify-center shrink-0"><Icon className="h-5 w-5" /></span>
                <span>
                  <small className="block text-[11px] font-semibold uppercase tracking-widest text-white/70">{label}</small>
                  <strong className="text-sm sm:text-base font-bold">{value}</strong>
                </span>
              </div>
            ))}
          </div>
          <Countdown event={event} />
          <button onClick={() => scrollToId(reg ? 've-cua-ban' : 'dang-ky')}
            className="yep-gold inline-flex items-center gap-2 px-8 py-3.5 rounded-full text-base font-extrabold shadow-[0_12px_30px_rgba(217,162,58,0.35)] hover:-translate-y-0.5 transition">
            {reg ? <><TicketIcon className="h-5 w-5" /> Xem vé của bạn</> : <><PencilSquareIcon className="h-5 w-5" /> Đăng ký ngay</>}
          </button>
          {data.stats && (
            <p className="mt-4 text-xs text-white/70">
              {data.stats.participating} người tham gia · {data.stats.performances} tiết mục văn nghệ · {data.stats.comments} chia sẻ
            </p>
          )}
        </div>
      </header>

      <div className="px-3 sm:px-6 pb-8 space-y-6 max-w-6xl mx-auto">
        {/* ── Thư mời (nguyên văn thư ngỏ của trang cũ, chỉ thay tên công ty / năm / thông tin sự kiện) ── */}
        <section className="relative bg-[var(--yep-card)] rounded-3xl shadow-lg px-5 sm:px-10 pt-10 pb-7 text-[15px] leading-relaxed text-[color:var(--yep-text)]">
          <span className="yep-gold absolute -top-6 left-1/2 -translate-x-1/2 h-12 w-12 rounded-full ring-4 ring-[color:var(--yep-card)] flex items-center justify-center shadow">
            <EnvelopeOpenIcon className="h-6 w-6" />
          </span>
          <p className="text-lg font-extrabold text-[color:var(--yep-greeting)] mb-4">Thân gửi: Toàn bộ Nhân sự của {event.company_name},</p>
          <p className="mb-4">Năm {event.year} khép lại với không ít biến động và thử thách, cũng là minh chứng cho tinh thần đoàn kết và nỗ lực không ngừng của tập thể Công ty trên hành trình trưởng thành và gặt hái những kết quả đáng trân trọng!</p>
          <p className="mb-4">Công ty xin gửi lời cảm ơn chân thành đến toàn thể nhân sự vì sự cống hiến, tinh thần trách nhiệm và gắn bó bền bỉ trong suốt một năm vừa qua.</p>
          <p className="mb-4">Như một lời tri ân sâu sắc, đồng thời tạo cơ hội để các thành viên gặp gỡ, chia sẻ và tiếp thêm năng lượng cùng hướng tới một năm mới nhiều mục tiêu và bứt phá, Công ty trân trọng tổ chức bữa tiệc {event.name} và thân mời toàn bộ nhân sự tham dự!</p>
          <ul className="grid gap-2 my-5 px-5 py-4 rounded-2xl bg-[var(--yep-panel)] border border-dashed border-[color:var(--yep-details-border)]">
            <li><strong>🕐 Thời gian:</strong> {eventWhen(event, ' – ')}</li>
            <li><strong>📍 Địa điểm:</strong> {event.venue_address || event.venue_name || TBA}</li>
            <li><strong>👘 Dresscode:</strong> {event.dresscode || TBA}</li>
          </ul>
          <p className="mb-4">Để công tác tổ chức được chuẩn bị chu đáo, bạn vui lòng đăng ký tham dự bằng cách điền đầy đủ thông tin dưới đây. Sự hiện diện của bạn chính là mảnh ghép quan trọng cho đêm tiệc ấm áp và đáng nhớ của chúng ta!</p>
          <p className="font-bold text-[color:var(--yep-icon)]">Cả năm làm hết mình – Year End chơi hết nấc! Nhanh tay đăng ký để cùng nhau khép lại {event.year} thật rực rỡ 💙🔥</p>
        </section>

        {/* ── Đăng ký + vé ─────────────────────────────────────────────── */}
        <div className="grid gap-6 lg:grid-cols-2 items-start">
          <Card id="dang-ky" icon={PencilSquareIcon} title={reg && !editing ? 'Đăng ký thành công!' : 'Thông tin đăng ký'}>
            {!me ? (
              <p className="text-sm text-[color:var(--yep-text)]">Tài khoản chưa gắn với hồ sơ nhân viên nên không đăng ký được.</p>
            ) : !me.can_register ? (
              <p className="text-sm text-[color:var(--yep-text)]">Nhân viên đã nghỉ việc không đăng ký được.</p>
            ) : showForm ? (
              <form onSubmit={submitRegistration} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div><div className="text-xs font-semibold text-[color:var(--yep-muted)] mb-1">Mã nhân viên</div><div className={lockedBox}>{me.employee_code}</div></div>
                  <div><div className="text-xs font-semibold text-[color:var(--yep-muted)] mb-1">Họ và tên</div><div className={lockedBox}>{me.full_name}</div></div>
                  <div className="sm:col-span-2"><div className="text-xs font-semibold text-[color:var(--yep-muted)] mb-1">Phòng ban</div><div className={lockedBox}>{me.department || '—'}</div></div>
                </div>
                <p className="text-xs text-[color:var(--yep-muted)]">Thông tin lấy từ hồ sơ nhân sự trên HRM. Sai thông tin thì báo HCNS sửa hồ sơ.</p>
                <p className="text-xs text-[color:var(--yep-muted)]">
                  {me.invite_email
                    ? <>Đăng ký <b>Tham gia</b> xong, vé sẽ được gửi ngay tới email <b className="text-[color:var(--yep-text)]">{me.invite_email}</b>.</>
                    : me.invite_email_invalid
                      ? <>Email trong hồ sơ của bạn (<b className="text-[color:var(--yep-err)] break-all">{me.invite_email_invalid}</b>) sai định dạng — báo HCNS sửa để nhận vé qua email.</>
                      : <>Hồ sơ của bạn chưa có email — báo HCNS bổ sung để nhận vé qua email.</>}
                </p>
                <div>
                  <div className="text-sm font-semibold text-[color:var(--yep-text)] mb-1.5">Vùng / Miền</div>
                  <div className="flex gap-2">{choices.regions.map((c) => radio('yep-region', c.value, c.label, region, setRegion))}</div>
                </div>
                <div>
                  <div className="text-sm font-semibold text-[color:var(--yep-text)] mb-1.5">Bạn có tham gia YEP không?</div>
                  <div className="flex gap-2">{choices.participation.map((c) => radio('yep-participation', c.value, c.label, participation, setParticipation))}</div>
                </div>
                {regError && <p className="text-sm text-[color:var(--yep-err)]">{regError}</p>}
                <div className="flex flex-wrap gap-2">
                  <button type="submit" disabled={regBusy} className={primaryBtn}>
                    <TicketIcon className="h-5 w-5" /> {regBusy ? 'Đang đăng ký...' : reg ? 'Cập nhật đăng ký' : 'Đăng ký nhận vé'}
                  </button>
                  {reg && (
                    <button type="button" onClick={() => { setEditing(false); setRegion(reg.region); setParticipation(reg.participation); setRegError(null); }}
                      className="px-5 py-2.5 rounded-xl border border-[color:var(--yep-line)] text-sm font-semibold text-[color:var(--yep-text)] hover:bg-[var(--yep-panel)]">Huỷ</button>
                  )}
                </div>
              </form>
            ) : reg ? (
              <div className="space-y-3 text-sm text-[color:var(--yep-text)]">
                {(() => {
                  const notice = inviteNotice(reg);
                  const Icon = NOTICE_ICON[notice.kind];
                  return (
                    <p className={`flex items-start gap-2 rounded-xl px-3 py-2 text-sm ${notice.kind === 'warn' ? 'border border-[color:var(--yep-err)] text-[color:var(--yep-err)]' : 'bg-[var(--yep-panel)] text-[color:var(--yep-text)]'}`}>
                      <Icon className={`h-5 w-5 shrink-0 ${notice.kind === 'warn' ? '' : 'text-[color:var(--yep-icon)]'}`} />
                      <span>{notice.text}</span>
                    </p>
                  );
                })()}
                <p>Số may mắn: <b className="text-2xl font-extrabold text-[color:var(--yep-gold-text)] tracking-widest align-middle">{reg.lucky_number}</b></p>
                <p>{reg.region_label} · <b>{reg.participation === 'yes' ? 'Tham gia YEP' : 'Không tham gia YEP'}</b></p>
                {regOpen ? (
                  <button onClick={() => setEditing(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[color:var(--yep-line)] text-sm font-semibold text-[color:var(--yep-text)] hover:bg-[var(--yep-panel)]">
                    <PencilSquareIcon className="h-4 w-4" /> Sửa đăng ký
                  </button>
                ) : <p className="text-xs text-[color:var(--yep-muted)]">Đã đóng đăng ký — muốn đổi thông tin thì liên hệ HCNS.</p>}
              </div>
            ) : (
              <p className="text-sm text-[color:var(--yep-text)]">Đã đóng đăng ký tham dự. Liên hệ HCNS nếu bạn cần đăng ký.</p>
            )}
          </Card>

          <Card id="ve-cua-ban" icon={TicketIcon} title="Vé của bạn">
            <YepTicket event={event} me={me} previewParticipation={showForm ? participation : null} />
          </Card>
        </div>

        {/* ── Lợi ích ─────────────────────────────────────────────────── */}
        <Card icon={StarIcon} title="Lợi ích khi tham gia">
          <div className="grid gap-3 sm:grid-cols-3">
            {([[GiftIcon, 'Quà tặng độc đáo', 'Nhận quà lưu niệm đặc biệt khi tham gia sự kiện'],
              [TrophyIcon, 'Giải thưởng giá trị', 'Cơ hội trúng thưởng giá trị cao với nhiều hạng mục'],
              [UsersIcon, 'Giao lưu đồng nghiệp', 'Kết nối và giao lưu với mọi người trong công ty']] as [React.ElementType, string, string][]).map(([Icon, t, d]) => (
              <div key={t} className="rounded-2xl bg-[var(--yep-panel)] p-5 text-center transition hover:-translate-y-1">
                <span className="yep-gold mx-auto mb-3 h-12 w-12 rounded-2xl flex items-center justify-center"><Icon className="h-6 w-6" /></span>
                <h3 className="font-bold text-[color:var(--yep-strong)]">{t}</h3>
                <p className="text-sm text-[color:var(--yep-text)]">{d}</p>
              </div>
            ))}
          </div>
        </Card>

        {/* ── Văn nghệ ────────────────────────────────────────────────── */}
        <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] items-start">
          <Card id="van-nghe" icon={MusicalNoteIcon} title="Đăng ký tham gia văn nghệ">
            <p className="text-sm text-[color:var(--yep-text)] mb-4">Nếu bạn muốn tham gia biểu diễn văn nghệ tại {event.short_name}, vui lòng đăng ký ở đây.</p>
            {me && me.can_register && regOpen ? (
              <form onSubmit={submitPerformance} className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block text-sm font-semibold text-[color:var(--yep-text)]">Tên tiết mục
                    <input className={input} value={program} maxLength={choices.program_max_length} required
                      onChange={(e) => setProgram(e.target.value)} placeholder="Nhập tên tiết mục" />
                  </label>
                  <label className="block text-sm font-semibold text-[color:var(--yep-text)]">Loại tiết mục
                    <select className={input} value={perfType} required onChange={(e) => setPerfType(e.target.value)}>
                      <option value="">-- Chọn loại tiết mục --</option>
                      {choices.performance_types.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                  </label>
                </div>
                <p className="text-xs text-[color:var(--yep-muted)]">Người đăng ký: <b>{me.full_name}</b> ({me.employee_code}{me.department ? ` · ${me.department}` : ''})</p>
                {perfMsg && <p className={`text-sm ${perfMsg.ok ? 'text-[color:var(--yep-ok)]' : 'text-[color:var(--yep-err)]'}`}>{perfMsg.text}</p>}
                <button type="submit" disabled={perfBusy} className={primaryBtn}>
                  <MusicalNoteIcon className="h-5 w-5" /> {perfBusy ? 'Đang gửi...' : 'Đăng ký văn nghệ'}
                </button>
              </form>
            ) : (
              <p className="text-sm text-[color:var(--yep-muted)]">{!regOpen ? 'Đã đóng đăng ký văn nghệ.' : 'Tài khoản của bạn không đăng ký được.'}</p>
            )}
            {me && me.performances.length > 0 && (
              <div className="mt-5">
                <div className="text-sm font-bold text-[color:var(--yep-strong)] mb-2">Tiết mục bạn đã đăng ký</div>
                <ul className="divide-y divide-[color:var(--yep-line)] rounded-2xl ring-1 ring-[color:var(--yep-line)]">
                  {me.performances.map((p) => (
                    <li key={p.id} className="flex items-center gap-3 px-4 py-2.5">
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-semibold text-[color:var(--yep-strong)] truncate">{p.program_name}</div>
                        <div className="text-xs text-[color:var(--yep-muted)]">{p.type_label}</div>
                      </div>
                      <button title="Huỷ tiết mục" onClick={() => removePerformance(p.id, p.program_name)} className="p-1.5 rounded-lg hover:bg-red-500/10">
                        <TrashIcon className="h-4 w-4 text-red-500" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          <Card icon={TrophyIcon} title="Giải thưởng văn nghệ">
            <div className="grid gap-3 grid-cols-2">
              {event.prizes.map((p) => (
                <div key={p.type} className="rounded-2xl bg-[var(--yep-panel)] p-4 text-center">
                  <span className="yep-gold mx-auto mb-2 h-10 w-10 rounded-xl flex items-center justify-center"><TrophyIcon className="h-5 w-5" /></span>
                  <h3 className="text-sm font-bold text-[color:var(--yep-strong)]">{p.label}</h3>
                  <p className={`text-sm font-extrabold ${p.amount ? 'text-[color:var(--yep-gold-text)]' : 'text-[color:var(--yep-muted)]'}`}>{p.amount || TBA}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* ── Chia sẻ + word cloud ────────────────────────────────────── */}
        <Card id="binh-luan" icon={ChatBubbleLeftRightIcon} title="Bình luận">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <form onSubmit={submitComment} className="space-y-3">
              <div className="text-sm font-bold text-[color:var(--yep-strong)]">Nói điều gì đó bạn tự hào, hoặc nuối tiếc, trong năm vừa qua</div>
              <label className="block text-sm font-semibold text-[color:var(--yep-text)]">Biệt danh
                <input className={input} value={nickname} maxLength={choices.nickname_max_length} required
                  onChange={(e) => setNickname(e.target.value)} placeholder="Nhập biệt danh của bạn" />
              </label>
              <label className="block text-sm font-semibold text-[color:var(--yep-text)]">Chia sẻ của bạn
                <textarea className={input} rows={4} value={comment} maxLength={choices.comment_max_length} required
                  onChange={(e) => setComment(e.target.value)} placeholder="Chia sẻ điều bạn tự hào hoặc nuối tiếc trong năm vừa qua..." />
              </label>
              <p className="text-xs text-[color:var(--yep-muted)]">Chỉ hiện biệt danh — hệ thống không lưu tên người gửi.</p>
              {commentHasLink && <p className="text-sm text-[color:var(--yep-err)]">Bình luận không được chứa đường link.</p>}
              {cmtError && <p className="text-sm text-[color:var(--yep-err)]">{cmtError}</p>}
              <button type="submit" disabled={cmtBusy || commentHasLink || !me?.can_register} className={primaryBtn}>
                <ChatBubbleLeftRightIcon className="h-5 w-5" /> {cmtBusy ? 'Đang gửi...' : 'Gửi chia sẻ'}
              </button>
            </form>
            <div>
              <div className="text-sm font-bold text-[color:var(--yep-strong)] mb-2">Bình luận gần đây</div>
              {data.comments.length === 0 ? (
                <p className="text-sm text-[color:var(--yep-muted)] py-6 text-center">Chưa có bình luận nào. Hãy là người đầu tiên!</p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 items-start max-h-[560px] overflow-y-auto pr-1">
                  {data.comments.map((c) => (
                    <YepCommentCard key={c.id} c={c} choices={choices.reactions || []} canDelete={isManager}
                      canInteract={!!me?.can_register} nickname={nickname} onNickname={setNickname}
                      nicknameMax={choices.nickname_max_length} commentMax={choices.comment_max_length}
                      onDelete={removeComment} onReact={reactComment} onReply={replyComment} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </Card>

        <Card icon={SparklesIcon} title="Word Cloud từ bình luận">
          <YepWordCloud comments={data.comments} />
        </Card>

        <footer className="text-center text-white/85 pt-4">
          <img src={YEP_ASSETS.logoWhite} alt={event.company_name} className="h-12 w-auto mx-auto mb-3 opacity-90" />
          <p className="text-sm font-semibold">{event.company_name.toUpperCase()}{event.company_address ? `, ${event.company_address}` : ''}</p>
          <p className="text-xs text-white/60">{event.name} · Cả năm làm hết mình – Year End chơi hết nấc!</p>
        </footer>
      </div>

      {showManager && (
        <YepManager event={event} onClose={(changed) => {
          setShowManager(false);
          if (changed) load();
        }} />
      )}
    </div>
  );
};

export default Yep;
