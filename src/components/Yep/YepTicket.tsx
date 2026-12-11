import React from 'react';
import {
  BuildingOfficeIcon,
  CalendarDaysIcon,
  CheckBadgeIcon,
  ClockIcon,
  IdentificationIcon,
  MapPinIcon,
  QrCodeIcon,
  ShareIcon,
  TicketIcon,
  UserIcon,
} from '@heroicons/react/24/outline';
import {
  TBA,
  formatEventDate,
  type YepEvent,
  type YepMe,
} from '../../services/yep.service';

/**
 * Vé tham dự YEP (chuyển từ #ticketDesign của repo yep).
 * Từ 2026-12-11 (HCNS SK) ảnh vé do backend vẽ (hrm/yep_ticket.py) và gửi qua email ngay khi đăng ký "Tham gia" —
 * nhân viên không còn nút Tải / In vé; Admin / HCNS tải vé từng người / cả ZIP trong "Quản lý YEP".
 */

interface Props {
  event: YepEvent;
  me: YepMe | null;
  /** Lựa chọn đang chọn trên form khi chưa đăng ký — vé xem trước chạy theo form như trang cũ. */
  previewParticipation?: string | null;
}

const statusText = (participation?: string | null) =>
  participation === 'yes' ? 'Đã đăng ký tham gia' : participation === 'no' ? 'Đã đăng ký không tham gia' : 'Chưa đăng ký';

const Row: React.FC<{ icon: React.ElementType; label: string; value: string; strong?: boolean }> = ({ icon: Icon, label, value, strong }) => (
  <div className="flex items-center justify-between gap-3 py-2 border-b border-dashed border-[color:var(--yep-ticket-line)] last:border-0">
    <span className="flex items-center gap-1.5 text-xs font-semibold text-[color:var(--yep-muted)] shrink-0">
      <Icon className="h-4 w-4 text-[color:var(--yep-icon)]" /> {label}
    </span>
    <span className={`text-right ${strong ? 'text-xl font-extrabold text-[color:var(--yep-gold-text)] tracking-widest' : 'text-sm font-bold text-[color:var(--yep-strong)]'}`}>{value}</span>
  </div>
);

const YepTicket: React.FC<Props> = ({ event, me, previewParticipation }) => {
  const reg = me?.registration || null;
  const status = statusText(reg ? reg.participation : previewParticipation);
  const lucky = reg?.lucky_number || '---';

  const share = async () => {
    if (!reg) return;
    const text = `Tôi vừa đăng ký tham gia ${event.short_name}! Số may mắn: ${reg.lucky_number}`;
    if (navigator.share) {
      await navigator.share({ title: `Vé tham dự ${event.short_name}`, text }).catch(() => undefined);
    } else {
      window.alert('Chức năng chia sẻ chỉ khả dụng trên các trình duyệt hỗ trợ chia sẻ (thường là điện thoại).');
    }
  };

  const btn = 'inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed';

  return (
    <div className="space-y-4">
      <div className="mx-auto max-w-md rounded-2xl overflow-hidden yep-ticket shadow-xl bg-white ring-1 ring-emerald-100">
        <div className="flex items-center gap-3 px-5 py-4 bg-gradient-to-br from-[#2E7A2E] to-[#1D4E1D] text-white">
          <div className="h-11 w-11 rounded-full bg-white/15 flex items-center justify-center text-2xl">🦷</div>
          <div className="flex-1 min-w-0">
            <div className="text-lg font-extrabold tracking-wide">VÉ THAM DỰ</div>
            <div className="text-xs text-white/80 tracking-wider">MINI GAME {event.short_name.toUpperCase()}</div>
          </div>
          <div className="h-12 w-12 rounded-lg bg-[var(--yep-field)] flex items-center justify-center">
            <QrCodeIcon className="h-8 w-8 text-[color:var(--yep-title)]" />
          </div>
        </div>
        <div className="px-5 py-3">
          <Row icon={IdentificationIcon} label="Mã nhân viên" value={me?.employee_code || '---'} />
          <Row icon={UserIcon} label="Họ và tên" value={me?.full_name || '---'} />
          <Row icon={BuildingOfficeIcon} label="Phòng ban" value={me?.department || '---'} />
          <Row icon={TicketIcon} label="Số may mắn" value={lucky} strong />
          <Row icon={CheckBadgeIcon} label="Trạng thái" value={status} />
        </div>
        <div className="px-5 py-3 bg-[var(--yep-panel)] text-xs text-[color:var(--yep-text)] grid gap-1">
          {([[CalendarDaysIcon, 'Ngày', formatEventDate(event.event_date) || TBA], [ClockIcon, 'Giờ', event.event_time || TBA],
            [MapPinIcon, 'Địa điểm', event.venue_name || TBA]] as [React.ElementType, string, string][]).map(([Icon, label, value]) => (
            <div key={label} className="flex items-start gap-1.5">
              <Icon className="h-4 w-4 text-[color:var(--yep-icon)] shrink-0 mt-px" />
              <span>{label}: <b>{value}</b></span>
            </div>
          ))}
        </div>
        <div className="border-t-2 border-dashed border-[color:var(--yep-ticket-line)] px-5 py-2 text-center text-[11px] font-bold tracking-[0.3em] text-[color:var(--yep-icon)]">
          {event.company_name.toUpperCase()}
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <button onClick={share} disabled={!reg} className={`${btn} bg-[var(--yep-raised)] text-[color:var(--yep-text)] ring-1 ring-[color:var(--yep-line)] hover:bg-[var(--yep-panel)]`}>
          <ShareIcon className="h-4 w-4" /> Chia sẻ
        </button>
      </div>
    </div>
  );
};

export default YepTicket;
