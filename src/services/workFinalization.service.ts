import { managementApi } from '../utils/api';

export interface DailySummaryItem {
  date: string;
  day: number;
  weekday_label: string;
  is_weekend: boolean;
  work_credit: number;
  day_type: '' | 'P' | 'OLW' | 'L';
  holiday_name?: string | null;
}

export interface WorkFinalizationRecord {
  stt: number;
  id: number;
  employee_id: number;
  ma_nv: string;
  ho_va_ten: string;
  phong_ban: string | null;
  vi_tri: string | null;
  bac_si: string | null;
  ngay_bat_dau_lam_viec: string | null;
  ngay_ket_thuc_thu_viec: string | null;
  on_off: string | null;
  ngay_nghi_viec: string | null;
  hinh_thuc_lam_viec: string | null;
  cong_thu_viec: number;
  cong_chinh_thuc: number;
  co_le: number | null;
  /** Công lễ của giai đoạn thử việc (ngày <= ngày KT thử việc). */
  co_le_thu_viec?: number | null;
  /** Công lễ của giai đoạn chính thức (ngày > ngày KT thử việc). */
  co_le_chinh_thuc?: number | null;
  cong_thuc_te: number;
  tong_cong: number;
  tong_phat: number;
  /** Phạt thiếu công — chỉ TP không lương cứng trong danh sách HCNS chọn (0 với NV khác / bản chốt cũ). */
  cong_chuan?: number | null;
  cong_thieu?: number | null;
  phat_thieu_cong?: number | null;
  tang_ca: number;
  /** Tăng ca trước 20h — nhóm Phụ tá / Lễ tân CS Xã Đàn (PB07). Đến hết 10/2026 cắt giờ ở mốc 20:00;
   *  từ 11/2026 mỗi đơn vào nguyên đơn một cột theo giờ kết thúc thực tế. Ngoài nhóm: 0. */
  tang_ca_truoc_20h?: number | null;
  /** Tăng ca sau 20h (được trả 200%) — cùng điều kiện với tang_ca_truoc_20h. */
  tang_ca_sau_20h?: number | null;
  lam_toi: number | null;
  truc_toi: number;
  /** Số buổi làm ca E13 "Trực tối tại nhà" (chỉ đếm, không cộng công — HCNS SK 2026-10-26). */
  ca_truc_toi_tai_nha?: number | null;
  lam_them_gio: number;
  /** Làm thêm giờ trước / sau 20h — nhóm Xã Đàn từ kỳ công 11/2026, cùng quy tắc với Tăng ca trước /
   *  sau 20h; kỳ công đến hết 10/2026 không tách → null (file xuất bỏ cột). */
  lam_them_gio_truoc_20h?: number | null;
  lam_them_gio_sau_20h?: number | null;
  live: number;
  phu_cap_gui_xe: number;
  nghi_phep: number;
  lam_viec_online?: number;
  /** Làm việc online của giai đoạn thử việc — chỉ có ở bản ghi đã chốt lại sau 2026-09-28. */
  lam_viec_online_thu_viec?: number | null;
  /** Làm việc online của giai đoạn chính thức — chỉ có ở bản ghi đã chốt lại sau 2026-09-28. */
  lam_viec_online_chinh_thuc?: number | null;
  year: number;
  month: number;
  finalized_at: string;
  daily_summary?: DailySummaryItem[];
}

export interface WorkFinalizationListResponse {
  year: number;
  month: number;
  total: number;
  results: WorkFinalizationRecord[];
}

export interface WorkFinalizationParams {
  year: number;
  month: number;
  employee_code?: string;
  department_id?: number;
}

export interface FinalizeRequest {
  employee_code: string;
  year: number;
  month: number;
}

export interface FinalizeResponse {
  message: string;
  created: boolean;
  data: WorkFinalizationRecord;
}

export interface FinalizeAllRequest {
  year: number;
  month: number;
}

export interface FinalizeDepartmentRequest {
  year: number;
  month: number;
  department_id?: number;
  department_code?: string;
}

export interface FinalizeDepartmentResponse {
  year: number;
  month: number;
  department_id: number | null;
  department_code: string | null;
  total_processed: number;
  total_errors: number;
  results: FinalizeAllResultItem[];
  errors: FinalizeAllErrorItem[];
}

export interface FinalizeAllResultItem {
  employee_code: string;
  ho_va_ten: string;
  created: boolean;
}

export interface FinalizeAllErrorItem {
  employee_code: string;
  ho_va_ten: string;
  error: string;
}

export interface FinalizeAllResponse {
  year: number;
  month: number;
  total_processed: number;
  total_errors: number;
  results: FinalizeAllResultItem[];
  errors: FinalizeAllErrorItem[];
}

// ─── Finalization Lock types ───

export interface LockStatusResponse {
  id?: number;
  year: number;
  month: number;
  is_locked: boolean;
  lock_start_at: string | null;
  locked_by: string | null;
  locked_by_id?: number | null;
  locked_by_role?: string | null;
  locked_at: string | null;
  unlocked_by?: string | null;
  unlocked_at?: string | null;
  note?: string;
}

export interface ToggleLockRequest {
  year: number;
  month: number;
  is_locked: boolean;
  note?: string;
  lock_start_at?: string | null;
}

export interface ToggleLockResponse extends LockStatusResponse {
  message: string;
  performed_by: string;
  performed_by_role: string;
}

export interface LockCheckResponse {
  year: number;
  month: number;
  is_locked: boolean;
  message: string | null;
  lock_start_at?: string | null;
  locked_at?: string | null;
}

export interface LockLogEntry {
  id: number;
  action: 'LOCKED' | 'UNLOCKED';
  action_display: string;
  performed_by: string | null;
  performed_by_role: string;
  note: string;
  created_at: string;
}

class WorkFinalizationService {
  async list(params: WorkFinalizationParams): Promise<WorkFinalizationListResponse> {
    const response = await managementApi.get('/api-hrm/work-finalization/', { params });
    return response.data;
  }

  async finalize(data: FinalizeRequest): Promise<FinalizeResponse> {
    const response = await managementApi.post('/api-hrm/work-finalization/finalize/', data);
    return response.data;
  }

  async finalizeAll(data: FinalizeAllRequest): Promise<FinalizeAllResponse> {
    const response = await managementApi.post('/api-hrm/work-finalization/finalize-all/', data);
    return response.data;
  }

  async finalizeDepartment(data: FinalizeDepartmentRequest): Promise<FinalizeDepartmentResponse> {
    const response = await managementApi.post('/api-hrm/work-finalization/finalize-department/', data);
    return response.data;
  }

  async getDetail(
    employeeCode: string,
    year: number,
    month: number
  ): Promise<WorkFinalizationRecord> {
    const response = await managementApi.get(
      `/api-hrm/work-finalization/${employeeCode}/${year}/${month}/`
    );
    return response.data;
  }

  // ─── Finalization Lock ───

  async getLockStatus(year: number, month: number): Promise<LockStatusResponse> {
    const response = await managementApi.get('/api-hrm/finalization-lock/status/', {
      params: { year, month },
    });
    return response.data;
  }

  async toggleLock(data: ToggleLockRequest): Promise<ToggleLockResponse> {
    const response = await managementApi.post('/api-hrm/finalization-lock/toggle/', data);
    return response.data;
  }

  async checkLock(year: number, month: number): Promise<LockCheckResponse> {
    const response = await managementApi.get('/api-hrm/finalization-lock/check/', {
      params: { year, month },
    });
    return response.data;
  }

  async getLockList(year?: number): Promise<LockStatusResponse[]> {
    const response = await managementApi.get('/api-hrm/finalization-lock/list/', {
      params: year ? { year } : {},
    });
    return response.data;
  }

  async getLockLogs(lockId: number): Promise<LockLogEntry[]> {
    const response = await managementApi.get(`/api-hrm/finalization-lock/${lockId}/logs/`);
    return response.data;
  }
}

export const workFinalizationService = new WorkFinalizationService();
export default workFinalizationService;
