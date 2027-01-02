import { managementApi } from '../utils/api';
import { type MinigameSummary } from './minigame';

/**
 * Minigame "Trứng ơi, nở đi!" (HCNS SK, thể lệ 2026-12-31). Backend: hrm/egg_game*.py (nhánh sk).
 * Kết quả từng ngày được chấm tự động từ bảng công (máy chấm công, ca đã duyệt, đơn từ) — mọi luật (hạt theo chuỗi,
 * ngưỡng cấp, chăn ấm, trứng hỏng, điều kiện giải) nằm ở backend, trang chỉ đọc qua `config`.
 */

const BASE = '/api-hrm/egg-game';
const SEASONS = '/api-hrm/egg-game-seasons';

export type EggOutcome = 'FED' | 'FROZEN' | 'HUNGRY' | 'ABSENT' | 'PENDING';
export type EggSeasonStatus = 'upcoming' | 'ongoing' | 'ended' | 'finalized';

export interface EggLevelDef { level: number; threshold: number; name: string; emoji: string }

export interface EggConfig {
  seeds_by_streak: number[];
  hungry_penalty: number;
  absent_penalty: number;
  blanket_every: number;
  blanket_max: number;
  broken_after: number;
  levels: EggLevelDef[];
  early_minutes_cap: number;
  leaderboard_size: number;
  prize_top: number;
  prize_min_shift_days: number;
  golden_min_shift_days: number;
  early_leave_is_hungry: boolean;
  forgot_punch_approved_is_hungry: boolean;
  outcomes: Record<EggOutcome, string>;
}

export interface EggLevel {
  level: number;
  name: string;
  emoji: string;
  threshold: number;
  next_threshold: number | null;
  next_name: string | null;
  next_emoji: string | null;
}

export interface EggPlayer {
  employee: number;
  employee_code: string;
  full_name: string;
  department: string;
  rank: number | null;
  tied: boolean;
  seeds: number;
  level: EggLevel;
  streak: number;
  best_streak: number;
  fed_days: number;
  golden: boolean;
  // Chỉ có với chính mình / Admin / HCNS:
  hungry_days?: number;
  absent_days?: number;
  frozen_days?: number;
  shift_days?: number;
  blankets?: number;
  blankets_used?: number;
  broken_count?: number;
  early_minutes?: number;
  prize_eligible?: boolean;
  computed_at?: string | null;
}

export interface EggDay {
  date: string;
  outcome: EggOutcome;
  reason: string;
  has_shift: boolean;
  shift_code: string;
  late_minutes: number;
  early_leave_minutes: number;
  early_arrival_minutes: number;
  seeds_delta: number;
  seeds_after: number;
  streak_after: number;
  event: '' | 'BLANKET_EARNED' | 'BLANKET_USED' | 'BROKEN';
  overridden: boolean;
}

export interface EggSeasonInfo {
  id: number;
  name: string;
  year: number;
  month: number;
  start_date: string;
  end_date: string;
  status: EggSeasonStatus;
  note: string;
  open_to_staff: boolean;
  computed_at: string | null;
  refresh_requested_at: string | null;
  finalized_at: string | null;
}

export interface EggOverview {
  config: EggConfig;
  today: string;
  is_manager: boolean;
  seasons: { id: number; name: string; year: number; month: number; status: EggSeasonStatus; open_to_staff: boolean }[];
  season: EggSeasonInfo | null;
  me: {
    employee_code: string | null;
    full_name: string | null;
    playing: boolean;
    reason: string | null;
    player: EggPlayer | null;
    days: EggDay[];
  } | null;
}

export interface EggLeaderboard {
  season: number | null;
  status?: EggSeasonStatus;
  total: number;
  rows: EggPlayer[];
  me: EggPlayer | null;
  prizes: { top: EggPlayer[]; golden: EggPlayer[] } | null;
}

export interface EggOverride { date: string; outcome: EggOutcome; note: string; by: string | null; updated_at: string }

export interface EggPlayerDetail {
  player: EggPlayer | null;
  days: EggDay[];
  overrides: EggOverride[];
  playing: boolean;
}

export interface EggSeasonRow {
  id: number;
  name: string;
  year: number;
  month: number;
  open_to_staff: boolean;
  note: string;
  excluded: { id: number; employee_code: string; full_name: string }[];
  status: EggSeasonStatus;
  player_count: number;
  computed_at: string | null;
  refresh_requested_at: string | null;
  finalized_at: string | null;
}

export interface EggSeasonInput {
  name: string;
  year: number;
  month: number;
  open_to_staff: boolean;
  note: string;
  excluded_employee_ids: number[];
}

export const OUTCOME_STYLE: Record<EggOutcome, { icon: string; cell: string; text: string }> = {
  FED: { icon: '🍚', cell: 'bg-emerald-50 border-emerald-200', text: 'text-emerald-700' },
  FROZEN: { icon: '⏸️', cell: 'bg-sky-50 border-sky-200', text: 'text-sky-700' },
  HUNGRY: { icon: '😢', cell: 'bg-amber-50 border-amber-200', text: 'text-amber-700' },
  ABSENT: { icon: '🚫', cell: 'bg-rose-50 border-rose-200', text: 'text-rose-700' },
  PENDING: { icon: '⏳', cell: 'bg-gray-50 border-gray-200 border-dashed', text: 'text-gray-500' },
};

export const EVENT_TEXT: Record<Exclude<EggDay['event'], ''>, string> = {
  BLANKET_EARNED: '🧣 Nhận Chăn ấm',
  BLANKET_USED: '🧣 Chăn ấm đỡ bữa đói',
  BROKEN: '💔 Trứng hỏng — ấp lại từ đầu',
};

export const SEASON_STATUS_TEXT: Record<EggSeasonStatus, string> = {
  upcoming: 'Sắp diễn ra',
  ongoing: 'Đang diễn ra · kết quả tạm tính',
  ended: 'Đã hết tháng · chờ HCNS chốt',
  finalized: 'Đã chốt kết quả',
};

/** "2027-01-02T08:30:00+07:00" → "08:30 02/01" */
export const formatStamp = (iso?: string | null): string => {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())} ${p(d.getDate())}/${p(d.getMonth() + 1)}`;
};

export const eggGameService = {
  async overview(seasonId?: number): Promise<EggOverview> {
    const res = await managementApi.get(`${BASE}/`, { params: seasonId ? { season: seasonId } : {} });
    return res.data;
  },

  async leaderboard(season: number, all = false): Promise<EggLeaderboard> {
    const res = await managementApi.get(`${BASE}/leaderboard/`, { params: all ? { season, all: 1 } : { season } });
    return res.data;
  },

  async player(season: number, employee: number): Promise<EggPlayerDetail> {
    const res = await managementApi.get(`${BASE}/player/`, { params: { season, employee } });
    return res.data;
  },

  async refresh(season: number, employee?: number): Promise<{ ok: boolean; queued: boolean }> {
    const res = await managementApi.post(`${BASE}/refresh/`, employee ? { season, employee } : { season });
    return res.data;
  },

  async override(season: number, employee: number, date: string, outcome: EggOutcome, note: string): Promise<void> {
    await managementApi.post(`${BASE}/override/`, { season, employee, date, outcome, note });
  },

  async removeOverride(season: number, employee: number, date: string): Promise<void> {
    await managementApi.post(`${BASE}/override-delete/`, { season, employee, date });
  },

  async finalize(season: number, undo = false): Promise<EggSeasonInfo> {
    const res = await managementApi.post(`${BASE}/finalize/`, { season, undo });
    return res.data;
  },

  async seasons(): Promise<EggSeasonRow[]> {
    const res = await managementApi.get(`${SEASONS}/`);
    return res.data;
  },

  async saveSeason(input: EggSeasonInput, id?: number): Promise<EggSeasonRow> {
    const res = id ? await managementApi.patch(`${SEASONS}/${id}/`, input) : await managementApi.post(`${SEASONS}/`, input);
    return res.data;
  },

  async deleteSeason(id: number, confirmName?: string): Promise<void> {
    await managementApi.delete(`${SEASONS}/${id}/`, { params: confirmName ? { confirm: confirmName } : {} });
  },

  /** Thẻ ở trang Minigame: mùa đang hiển thị + quả trứng của người xem. */
  async summary(): Promise<MinigameSummary> {
    const o = await eggGameService.overview();
    const s = o.season;
    if (!s) return { status: 'none', detail: 'Chưa có mùa nào — HCNS sẽ thông báo khi mở.' };
    const status = s.status === 'finalized' ? 'ended' : s.status;
    const p = o.me?.player;
    const detail = p
      ? `${p.level.emoji} ${p.level.name} · ${p.seeds} hạt${p.rank ? ` · hạng ${p.rank}` : ''}`
      : s.status === 'upcoming' ? `Bắt đầu 01/${String(s.month).padStart(2, '0')}/${s.year}` : SEASON_STATUS_TEXT[s.status];
    const badge = p && p.streak > 0 && s.status === 'ongoing' ? `Chuỗi ${p.streak} ngày` : undefined;
    return { status, title: s.name, detail, badge };
  },
};
