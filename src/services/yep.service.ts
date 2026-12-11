import { managementApi } from '../utils/api';

/**
 * YEP – Year End Party (HCNS SK 2026-11-27): trang yep.amcare.vn (repo trunganh-group/yep, nhánh sk) chuyển vào HRM.
 * Backend: hrm/yep*.py (nhánh sk). Nhân viên đăng nhập = người đăng ký (mã / họ tên / phòng ban lấy từ hồ sơ).
 * Lựa chọn (vùng miền, loại tiết mục...) và giới hạn độ dài đều lấy từ API.
 */

const BASE = '/api-hrm/yep';

export interface YepChoice { value: string; label: string }

export interface YepEvent {
  id: number;
  name: string;
  short_name: string;
  year: number;
  company_name: string;
  company_address: string;
  event_date: string | null; // YYYY-MM-DD
  event_time: string | null; // HH:MM
  venue_name: string;
  venue_address: string;
  venue_city: string;
  dresscode: string;
  registration_open: boolean;
  /** Tắt = chỉ Admin / HCNS thấy trang (xem trước / chạy thử). */
  open_to_staff: boolean;
  prizes: { type: string; label: string; amount: string | null }[];
}

/** Thư xác nhận kèm ảnh vé gửi qua email sau khi đăng ký "Tham gia" (backend hrm/yep_invite.py). */
export type YepInviteStatus = 'sent' | 'pending' | 'failed' | 'no_email' | 'not_needed';

export interface YepInvite {
  status: YepInviteStatus;
  status_label: string;
  /** Email đã gửi tới (đã gửi) / sẽ gửi tới (chưa gửi); rỗng = hồ sơ chưa có email. */
  email: string;
  /** Hồ sơ có email nhưng sai định dạng (vd gõ Telex ra chữ có dấu "nguyễn...@gmail.com") — HCNS sửa hồ sơ. */
  bad_email?: string;
  sent_at: string | null;
}

export interface YepRegistration {
  id: number;
  region: string;
  region_label: string;
  participation: 'yes' | 'no';
  participation_label: string;
  lucky_number: string;
  created_at: string;
  updated_at: string;
  invite: YepInvite;
}

export interface YepPerformance {
  id: number;
  program_name: string;
  performance_type: string;
  type_label: string;
  created_at: string;
  employee_code?: string;
  full_name?: string;
  department?: string;
}

export interface YepMe {
  employee_code: string;
  full_name: string;
  department: string;
  can_register: boolean;
  /** Email sẽ nhận vé (email cá nhân, không có thì email tài khoản); rỗng = hồ sơ chưa có email. */
  invite_email: string;
  /** Email đang lưu trong hồ sơ nhưng sai định dạng (khi không có email hợp lệ nào). */
  invite_email_invalid?: string;
  registration: YepRegistration | null;
  performances: YepPerformance[];
}

/** Cảm xúc thả vào bình luận (HCNS SK 2026-12-11) — danh sách lấy từ backend (choices.reactions). */
export interface YepReactionChoice { value: string; emoji: string; label: string }

/** Số lượt mỗi cảm xúc + cảm xúc của tôi — không có ai đã thả (bình luận ẩn danh). */
export interface YepReactionState { reactions: Record<string, number>; my_reaction: string | null }

export interface YepReply extends YepReactionState { id: number; nickname: string; comment: string; created_at: string }

/** Bình luận + các câu trả lời (cũ → mới, chỉ 1 tầng). */
export interface YepComment extends YepReply { replies: YepReply[] }

export interface YepStats { registered: number; participating: number; performances: number; comments: number }

export interface YepOverview {
  choices: {
    regions: YepChoice[];
    participation: YepChoice[];
    performance_types: YepChoice[];
    comment_max_length: number;
    nickname_max_length: number;
    program_max_length: number;
    reactions: YepReactionChoice[];
  };
  is_manager: boolean;
  /** Trang chưa mở cho nhân viên (chỉ trả cho người không phải Admin / HCNS). */
  closed: boolean;
  closed_message?: string;
  event: YepEvent | null;
  me: YepMe | null;
  comments: YepComment[];
  stats: YepStats | null;
}

export type YepManagedRegistration = YepRegistration & { employee_code: string; full_name: string; department: string };

export interface YepManageData {
  registrations: YepManagedRegistration[];
  performances: YepPerformance[];
  /** Số đăng ký theo trạng thái thư mời. */
  /** Đếm theo trạng thái thư mời; bad_email = trong số no_email, hồ sơ có email nhưng sai định dạng. */
  invites: Record<YepInviteStatus, number> & { bad_email?: number };
}

export type YepEventInput = Partial<Omit<YepEvent, 'id' | 'prizes'> & { cultural_prizes: Record<string, string> }>;

export const yepErrorMessage = (err: any, fallback: string): string => {
  const data = err?.response?.data;
  if (data?.detail) return data.detail;
  if (data && typeof data === 'object') {
    const first = Object.values(data)[0];
    if (Array.isArray(first) && first.length) return String(first[0]);
    if (typeof first === 'string') return first;
  }
  return err?.message || fallback;
};

/** Tải file (Excel / ảnh vé / ZIP); lỗi JSON của backend nằm trong Blob → ném Error(detail). */
async function getBlob(url: string, fallbackName: string, params?: Record<string, unknown>, timeout = 2 * 60 * 1000) {
  try {
    const res = await managementApi.get(url, { params, responseType: 'blob', timeout });
    const match = (res.headers?.['content-disposition'] || '').match(/filename="?([^";]+)"?/);
    return { blob: res.data as Blob, filename: match ? match[1] : fallbackName };
  } catch (err: any) {
    const data = err?.response?.data;
    if (data instanceof Blob) {
      let detail = '';
      try {
        detail = JSON.parse(await data.text())?.detail || '';
      } catch {
        /* không phải JSON */
      }
      if (detail) throw new Error(detail);
    }
    throw err;
  }
}

export const saveBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const yepService = {
  async overview(): Promise<YepOverview> {
    return (await managementApi.get(`${BASE}/`)).data;
  },
  async register(region: string, participation: string): Promise<{ created: boolean; me: YepMe; stats: YepStats }> {
    return (await managementApi.post(`${BASE}/register/`, { region, participation })).data;
  },
  async addPerformance(program_name: string, performance_type: string): Promise<{ me: YepMe; stats: YepStats }> {
    return (await managementApi.post(`${BASE}/performances/`, { program_name, performance_type })).data;
  },
  async deletePerformance(id: number): Promise<{ me: YepMe | null; stats: YepStats }> {
    return (await managementApi.delete(`${BASE}/performances/${id}/`)).data;
  },
  /** parent = id bình luận đang trả lời (trả lời một câu trả lời → backend gắn về bình luận gốc). */
  async addComment(nickname: string, comment: string, parent?: number): Promise<{ comments: YepComment[]; stats: YepStats }> {
    return (await managementApi.post(`${BASE}/comments/`, { nickname, comment, ...(parent ? { parent } : {}) })).data;
  },
  /** Thả / đổi cảm xúc; reaction rỗng = gỡ. */
  async reactComment(id: number, reaction: string): Promise<YepReactionState & { id: number }> {
    return (await managementApi.post(`${BASE}/comments/${id}/react/`, { reaction })).data;
  },
  async deleteComment(id: number): Promise<{ comments: YepComment[]; stats: YepStats }> {
    return (await managementApi.delete(`${BASE}/comments/${id}/`)).data;
  },
  async manage(): Promise<YepManageData> {
    return (await managementApi.get(`${BASE}/manage/`)).data;
  },
  async updateEvent(input: YepEventInput): Promise<YepEvent> {
    return (await managementApi.patch(`${BASE}/event/`, input)).data;
  },
  exportExcel(): Promise<{ blob: Blob; filename: string }> {
    return getBlob(`${BASE}/export/`, `yep_dang_ky_${new Date().toLocaleDateString('sv-SE')}.xlsx`);
  },
  /** Admin / HCNS: ảnh vé 1 người (cùng ảnh đính kèm thư xác nhận). */
  downloadTicket(registrationId: number, fallbackName: string): Promise<{ blob: Blob; filename: string }> {
    return getBlob(`${BASE}/ticket/`, fallbackName, { registration: registrationId });
  },
  /** Admin / HCNS: ZIP ảnh vé của mọi người đăng ký "Tham gia" (vài trăm vé ~ 1 phút). */
  downloadTicketsZip(fallbackName: string): Promise<{ blob: Blob; filename: string }> {
    return getBlob(`${BASE}/tickets_zip/`, fallbackName, undefined, 5 * 60 * 1000);
  },
  /** Admin / HCNS: gửi thư xác nhận cho người "Tham gia" chưa nhận (lỗi / mới bổ sung email) — backend gửi nền. */
  async sendInvites(): Promise<YepManageData & { queued: number; no_email: number }> {
    return (await managementApi.post(`${BASE}/send_invites/`)).data;
  },
};

/** Tài sản tĩnh của YEP (copy từ repo yep: templates/sk/*) — nằm ở public/yep/. */
export const YEP_ASSETS = {
  logoWhite: '/yep/logo-sk-white.png',
  heroLeft: '/yep/hero-side-left.jpg',
  heroRight: '/yep/hero-side-right.jpg',
  sparkles: '/yep/hero-sparkles.webp',
};

export const TBA = 'Sẽ thông báo sau';

/** "2027-01-16" → "16/01/2027" */
export const formatEventDate = (iso: string | null): string | null => {
  if (!iso) return null;
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

/** Dòng thời gian như trang cũ: "17:30 · 16/01/2027" (sep tuỳ chỗ), chưa có ngày → "Sẽ thông báo sau". */
export const eventWhen = (event: YepEvent, sep = ' · '): string => {
  const date = formatEventDate(event.event_date);
  if (!date) return TBA;
  return event.event_time ? `${event.event_time}${sep}${date}` : date;
};

/** Mốc đếm ngược — chỉ khi có cả ngày lẫn giờ (thiếu giờ thì đếm tới 00:00, sai nhiều tiếng). */
export const eventStart = (event: YepEvent): Date | null => {
  if (!event.event_date || !event.event_time) return null;
  const [y, m, d] = event.event_date.split('-').map(Number);
  const [hh, mm] = event.event_time.split(':').map(Number);
  return new Date(y, m - 1, d, hh || 0, mm || 0);
};
