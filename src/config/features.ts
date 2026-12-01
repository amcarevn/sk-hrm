/**
 * Công tắc bật/tắt tạm thời các trang của HRM SK.
 *
 * SALARY_ADVANCE_PAGE_ENABLED — trang "Tạm ứng lương" (/dashboard/salary-advance), nơi DUY NHẤT tạo đơn tạm ứng lương.
 * 2026-12-01: tạm ẩn theo yêu cầu → ẩn mục menu với mọi tài khoản (kể cả Admin) và mở đường dẫn thì về /home.
 * Bật lại: đổi thành true. Dữ liệu tạm ứng ở trang Dữ liệu lương / Bảng lương không bị ảnh hưởng.
 */
export const SALARY_ADVANCE_PAGE_ENABLED = false;
