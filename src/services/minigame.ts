/**
 * Phần dùng chung của các minigame (trang /dashboard/minigame — HCNS SK 2026-12-28: sắp có thêm game ngoài Flip Flash).
 * Mỗi game giữ service + luật riêng ở backend; ở đây chỉ có kiểu tóm tắt cho thẻ ở trang chung và các hàm định dạng.
 */

export type MinigameStatus = 'ongoing' | 'upcoming' | 'ended' | 'none';

/** Tóm tắt 1 game cho thẻ ở trang Minigame (mỗi game tự dựng từ API của mình). */
export interface MinigameSummary {
  status: MinigameStatus;
  /** Tên đợt / mùa đang hiển thị. */
  title?: string;
  /** 1 dòng mô tả trạng thái: vòng đang diễn ra, ngày bắt đầu, vô địch... */
  detail?: string;
  /** Nhãn nổi bật cho người đang xem, vd. "Bạn còn lượt". */
  badge?: string;
}

export const MINIGAME_STATUS_TEXT: Record<MinigameStatus, string> = {
  ongoing: 'Đang diễn ra',
  upcoming: 'Sắp tới',
  ended: 'Đã kết thúc',
  none: 'Chưa mở',
};

/** Lỗi DRF: {detail} hoặc {field: [msg]} → 1 câu. */
export const minigameErrorMessage = (err: any, fallback: string): string => {
  const data = err?.response?.data;
  if (data?.detail) return data.detail;
  if (data && typeof data === 'object') {
    const first = Object.values(data)[0];
    if (Array.isArray(first) && first.length) return String(first[0]);
    if (typeof first === 'string') return first;
  }
  return err?.message || fallback;
};

/** 83456 ms → "01:23.45" */
export const formatDuration = (ms: number | null | undefined): string => {
  if (ms == null) return '—';
  const total = Math.max(0, Math.floor(ms / 10));
  const cs = total % 100;
  const s = Math.floor(total / 100) % 60;
  const m = Math.floor(total / 6000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
};

/** "2026-11-30" → "30/11" (kèm năm nếu withYear) */
export const formatDay = (iso: string, withYear = false): string => {
  const [y, m, d] = iso.split('-');
  return withYear ? `${d}/${m}/${y}` : `${d}/${m}`;
};

const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

/** Khoảng ngày của 1 vòng: "23/11 – 28/11"; vòng 1 ngày → "CN 29/11". */
export const formatRange = (start: string, end: string, withYear = false): string => {
  if (start !== end) return `${formatDay(start)} – ${formatDay(end, withYear)}`;
  const [y, m, d] = start.split('-').map(Number);
  return `${WEEKDAYS[new Date(y, m - 1, d).getDay()]} ${formatDay(start, withYear)}`;
};
