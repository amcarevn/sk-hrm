import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { hrmAPI, departmentsAPI, positionsAPI } from '../utils/api';
import type { Department, Position } from '../utils/api/types';
import { useAuth } from '../contexts/AuthContext';
import { SelectBox } from '../components/LandingLayout/SelectBox';
import MultiSelect, { MultiSelectOption } from '../components/MultiSelect';
import ConfirmDialog from '../components/ConfirmDialog';
import FeedbackDialog from '../components/FeedbackDialog';
import FilePreviewModal from '../components/Common/FilePreviewModal';
import {
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  XMarkIcon,
  PaperClipIcon,
  MegaphoneIcon,
  CalendarDaysIcon,
  UserIcon,
  UserGroupIcon,
  ArrowUpTrayIcon,
} from '@heroicons/react/24/outline';

// ─── Constants ───────────────────────────────────────────────────────────────

const TYPE_OPTIONS = [
  { value: '', label: 'Tất cả loại' },
  { value: 'ANNOUNCEMENT', label: 'Thông báo' },
  { value: 'DECISION', label: 'Quyết định' },
  { value: 'OTHER', label: 'Khác' },
];

const TYPE_FORM_OPTIONS = TYPE_OPTIONS.slice(1);

const PRIORITY_OPTIONS = [
  { value: '', label: 'Tất cả mức độ' },
  { value: 'LOW', label: 'Thấp' },
  { value: 'MEDIUM', label: 'Trung bình' },
  { value: 'HIGH', label: 'Cao' },
  { value: 'URGENT', label: 'Khẩn cấp' },
];

const PRIORITY_FORM_OPTIONS = PRIORITY_OPTIONS.slice(1);

const STATUS_OPTIONS = [
  { value: '', label: 'Tất cả trạng thái' },
  { value: 'true', label: 'Đang hoạt động' },
  { value: 'false', label: 'Không hoạt động' },
];

const CURRENT_OPTIONS = [
  { value: '', label: 'Tất cả hiệu lực' },
  { value: 'true', label: 'Đang hiệu lực' },
  { value: 'false', label: 'Hết hiệu lực' },
];

const PRIORITY_BORDER: Record<string, string> = {
  URGENT: 'border-red-500',
  HIGH:   'border-amber-400',
  MEDIUM: 'border-primary-400',
  LOW:    'border-gray-300',
};

const PRIORITY_BADGE: Record<string, string> = {
  URGENT: 'bg-red-100 text-red-600',
  HIGH:   'bg-amber-100 text-amber-600',
  MEDIUM: 'bg-emerald-100 text-emerald-600',
  LOW:    'bg-gray-100 text-gray-600',
};

const TYPE_BADGE: Record<string, string> = {
  ANNOUNCEMENT: 'bg-primary-100 text-primary-600',
  DECISION:     'bg-violet-100 text-violet-600',
  NOTICE:       'bg-emerald-100 text-emerald-600',
  CIRCULAR:     'bg-primary-100 text-primary-600',
  DIRECTIVE:    'bg-amber-100 text-amber-600',
  OTHER:        'bg-gray-100 text-gray-600',
};

type RecipientMode = 'all' | 'departments';
type PositionMode = 'all' | 'positions';

const EMPTY_FORM = {
  title: '',
  content: '',
  announcement_type: 'ANNOUNCEMENT',
  priority: 'MEDIUM',
  effective_from: '',
  effective_to: '',
  is_active: 'true',
  // Phòng ban nhận thông báo: mặc định tất cả phòng ban
  recipient_mode: 'all' as RecipientMode,
  department_ids: [] as string[],
  // Vị trí nhận thông báo — quan hệ VÀ với phòng ban; mặc định tất cả vị trí
  position_mode: 'all' as PositionMode,
  position_ids: [] as string[],
};

/** Phòng ban xếp theo cây (phòng ban → bộ phận con thụt vào) để chọn nơi nhận thông báo. */
const buildDepartmentOptions = (departments: Department[]): MultiSelectOption[] => {
  const ids = new Set(departments.map(d => d.id));
  const children = new Map<number | null, Department[]>();
  departments.forEach(d => {
    const parent = d.parent_department && ids.has(d.parent_department) ? d.parent_department : null;
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent)!.push(d);
  });
  const options: MultiSelectOption[] = [];
  const visited = new Set<number>();
  const walk = (parent: number | null, depth: number) => {
    (children.get(parent) || [])
      .sort((a, b) => a.name.localeCompare(b.name, 'vi'))
      .forEach(d => {
        if (visited.has(d.id)) return;
        visited.add(d.id);
        options.push({ value: String(d.id), label: `${'— '.repeat(depth)}${d.name}` });
        walk(d.id, depth + 1);
      });
  };
  walk(null, 0);
  return options;
};

/** Vị trí xếp theo tên; trùng tên thì kèm mã vị trí để phân biệt. */
const buildPositionOptions = (positions: Position[]): MultiSelectOption[] => {
  const count = new Map<string, number>();
  positions.forEach(p => count.set(p.title, (count.get(p.title) || 0) + 1));
  return [...positions]
    .sort((a, b) => a.title.localeCompare(b.title, 'vi'))
    .map(p => ({ value: String(p.id), label: (count.get(p.title) || 0) > 1 ? `${p.title} (${p.code})` : p.title }));
};

/** Nơi nhận hiển thị trên thẻ / chi tiết thông báo: phòng ban VÀ vị trí. */
const recipientText = (item: any) => {
  if (item.apply_to_all) return 'Tất cả phòng ban';
  const departments: string[] = item.department_names || [];
  const positions: string[] = item.position_names || [];
  if (departments.length === 0 && positions.length === 0) return 'Phạm vi giới hạn';
  const deptText = departments.length > 0 ? departments.join(', ') : 'Tất cả phòng ban';
  return positions.length > 0 ? `${deptText} · Vị trí: ${positions.join(', ')}` : deptText;
};

const formatDate = (d: string | null) => {
  if (!d) return '';
  const date = new Date(d);
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
};

// ─── Component ───────────────────────────────────────────────────────────────

const AnnouncementList: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const userRole = (user?.role || '').toUpperCase();
  const canManage = userRole === 'ADMIN' || userRole === 'HR' || user?.is_super_admin;

  // ── List state ──
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);

  // ── Filter state ──
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterPriority, setFilterPriority] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterCurrent, setFilterCurrent] = useState('');

  // ── Modal state ──
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [formData, setFormData] = useState({ ...EMPTY_FORM });
  const [attachmentFiles, setAttachmentFiles] = useState<File[]>([]);
  const [existingAttachments, setExistingAttachments] = useState<{ id: number; file_name: string; file_url: string }[]>([]);
  const [removedAttachmentIds, setRemovedAttachmentIds] = useState<number[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [departmentOptions, setDepartmentOptions] = useState<MultiSelectOption[]>([]);
  const [departmentsLoading, setDepartmentsLoading] = useState(false);
  const [departmentError, setDepartmentError] = useState<string | null>(null);
  const [positionOptions, setPositionOptions] = useState<MultiSelectOption[]>([]);
  const [positionsLoading, setPositionsLoading] = useState(false);
  const [positionError, setPositionError] = useState<string | null>(null);

  // ── Detail modal ──
  const [detailItem, setDetailItem] = useState<any | null>(null);

  // ── Attachment preview dialog ──
  const [attachmentPreview, setAttachmentPreview] = useState<{ file_name: string; file_url: string } | null>(null);

  // ── Dialogs ──
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [feedback, setFeedback] = useState<{
    open: boolean; variant: 'success' | 'error'; title: string; message?: string;
  }>({ open: false, variant: 'success', title: '' });

  // ── Fetch ──────────────────────────────────────────────────────────────────

  const PAGE_SIZE = 20;

  const fetchPage = useCallback(async (pageNum: number, replace: boolean) => {
    try {
      if (pageNum === 1) setLoading(true);
      else setLoadingMore(true);
      const params: any = { page: pageNum, page_size: PAGE_SIZE, ordering: '-created_at' };
      if (search) params.search = search;
      if (filterType) params.announcement_type = filterType;
      if (filterPriority) params.priority = filterPriority;
      if (filterStatus !== '') params.is_active = filterStatus === 'true';
      if (filterCurrent !== '') params.is_current = filterCurrent === 'true';
      const res = await hrmAPI.getCompanyAnnouncements(params);
      const results = res.results || [];
      if (replace) setAnnouncements(results);
      else setAnnouncements(prev => [...prev, ...results]);
      setHasMore(!!res.next);
      setError(null);
    } catch (err: any) {
      setError(err.message || 'Không thể tải danh sách thông báo');
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, [search, filterType, filterPriority, filterStatus, filterCurrent]);

  useEffect(() => {
    setPage(1);
    const t = setTimeout(() => fetchPage(1, true), 300);
    return () => clearTimeout(t);
  }, [fetchPage]);

  useEffect(() => {
    if (page === 1) return;
    fetchPage(page, false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && hasMore && !loadingMore && !loading) {
          setPage(prev => prev + 1);
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, loadingMore, loading]);

  useEffect(() => {
    const isOpen = showModal || !!detailItem;
    document.body.style.overflow = isOpen ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [showModal, detailItem]);

  // Danh sách phòng ban để chọn nơi nhận — chỉ tải khi mở form đăng / sửa (Admin, HCNS)
  useEffect(() => {
    if (!showModal || departmentOptions.length > 0) return;
    let cancelled = false;
    setDepartmentsLoading(true);
    departmentsAPI
      .list({ page_size: 500 })
      .then(res => { if (!cancelled) setDepartmentOptions(buildDepartmentOptions(res.results || [])); })
      .catch(() => { /* để trống: người dùng vẫn đăng được cho tất cả phòng ban */ })
      .finally(() => setDepartmentsLoading(false));
    return () => { cancelled = true; };
  }, [showModal, departmentOptions.length]);

  // Danh sách vị trí để chọn người nhận theo vị trí — cũng chỉ tải khi mở form
  useEffect(() => {
    if (!showModal || positionOptions.length > 0) return;
    let cancelled = false;
    setPositionsLoading(true);
    positionsAPI
      .list({ page_size: 1000 })
      .then(res => { if (!cancelled) setPositionOptions(buildPositionOptions(res.results || [])); })
      .catch(() => { /* để trống: vẫn đăng được cho tất cả vị trí */ })
      .finally(() => setPositionsLoading(false));
    return () => { cancelled = true; };
  }, [showModal, positionOptions.length]);

  // ── Modal helpers ──────────────────────────────────────────────────────────

  const openCreate = () => {
    setEditingItem(null);
    setFormData({ ...EMPTY_FORM });
    setDepartmentError(null);
    setPositionError(null);
    setAttachmentFiles([]);
    setExistingAttachments([]);
    setRemovedAttachmentIds([]);
    setShowModal(true);
  };

  const openEdit = (item: any) => {
    setEditingItem(item);
    const deptIds: string[] = item.apply_to_all ? [] : (item.departments || []).map((id: number) => String(id));
    const positionIds: string[] = item.apply_to_all ? [] : (item.positions || []).map((id: number) => String(id));
    setFormData({
      title: item.title || '',
      content: item.content || '',
      announcement_type: item.announcement_type || 'ANNOUNCEMENT',
      priority: item.priority || 'MEDIUM',
      effective_from: item.effective_from ? item.effective_from.slice(0, 10) : '',
      effective_to: item.effective_to ? item.effective_to.slice(0, 10) : '',
      is_active: item.is_active ? 'true' : 'false',
      // Thông báo cũ chỉ gửi nhân viên đích danh (trang quản trị): giữ ô "Chọn phòng ban" để không thành gửi tất cả
      recipient_mode: !item.apply_to_all && (deptIds.length > 0 || positionIds.length === 0) ? 'departments' : 'all',
      department_ids: deptIds,
      position_mode: positionIds.length > 0 ? 'positions' : 'all',
      position_ids: positionIds,
    });
    setDepartmentError(null);
    setPositionError(null);
    setAttachmentFiles([]);
    setExistingAttachments(item.attachments || []);
    setRemovedAttachmentIds([]);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditingItem(null);
    setAttachmentFiles([]);
    setExistingAttachments([]);
    setRemovedAttachmentIds([]);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    setAttachmentFiles(prev => [...prev, ...selected]);
    e.target.value = '';
  };

  const removeNewFile = (index: number) => {
    setAttachmentFiles(prev => prev.filter((_, i) => i !== index));
  };

  const removeExistingAttachment = (id: number) => {
    setExistingAttachments(prev => prev.filter(a => a.id !== id));
    setRemovedAttachmentIds(prev => [...prev, id]);
  };

  // ── Submit ─────────────────────────────────────────────────────────────────

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim() || !formData.content.trim() || !formData.effective_from) return;
    const toDepartments = formData.recipient_mode === 'departments';
    const toPositions = formData.position_mode === 'positions';
    // Thông báo cũ chỉ gửi nhân viên đích danh (đặt ở trang quản trị), chưa có phòng ban / vị trí → backend tự kiểm tra
    const legacyScope = !!editingItem && !editingItem.apply_to_all
      && !(editingItem.departments || []).length && !(editingItem.positions || []).length;
    let invalid = false;
    if (toDepartments && formData.department_ids.length === 0 && (toPositions || !legacyScope)) {
      setDepartmentError('Chọn ít nhất 1 phòng ban nhận thông báo, hoặc chọn "Tất cả phòng ban".');
      invalid = true;
    }
    if (toPositions && formData.position_ids.length === 0) {
      setPositionError('Chọn ít nhất 1 vị trí nhận thông báo, hoặc chọn "Tất cả vị trí".');
      invalid = true;
    }
    if (invalid) return;
    try {
      setSubmitting(true);
      const fd = new FormData();
      fd.append('title', formData.title.trim());
      fd.append('content', formData.content.trim());
      fd.append('announcement_type', formData.announcement_type);
      fd.append('priority', formData.priority);
      fd.append('effective_from', formData.effective_from);
      if (formData.effective_to) fd.append('effective_to', formData.effective_to);
      fd.append('is_active', formData.is_active);
      // Phòng ban VÀ vị trí; form luôn gửi đủ phạm vi — ô nào để "Tất cả" thì không gửi (backend hiểu là bỏ chọn)
      fd.append('apply_to_all', toDepartments || toPositions ? 'false' : 'true');
      if (toDepartments) formData.department_ids.forEach(id => fd.append('departments', id));
      if (toPositions) formData.position_ids.forEach(id => fd.append('positions', id));
      attachmentFiles.forEach(f => fd.append('attachments', f));
      removedAttachmentIds.forEach(id => fd.append('remove_attachment_ids', String(id)));

      if (editingItem) {
        await hrmAPI.updateAnnouncement(editingItem.id, fd);
      } else {
        await hrmAPI.createAnnouncement(fd);
      }

      closeModal();
      fetchPage(1, true);
      setFeedback({
        open: true, variant: 'success',
        title: editingItem ? 'Cập nhật thông báo thành công!' : 'Đăng thông báo thành công!',
      });
    } catch (err: any) {
      const data = err.response?.data;
      const deptMsg = Array.isArray(data?.departments) ? data.departments[0] : data?.departments;
      if (deptMsg) setDepartmentError(String(deptMsg));
      const positionMsg = Array.isArray(data?.positions) ? data.positions[0] : data?.positions;
      if (positionMsg) setPositionError(String(positionMsg));
      setFeedback({
        open: true, variant: 'error',
        title: 'Có lỗi xảy ra',
        message: data?.detail || deptMsg || positionMsg || err.message || 'Lỗi không xác định',
      });
    } finally {
      setSubmitting(false);
    }
  };

  // ── Delete ─────────────────────────────────────────────────────────────────

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await hrmAPI.deleteAnnouncement(deleteTarget.id);
      setDeleteTarget(null);
      fetchPage(1, true);
      setFeedback({ open: true, variant: 'success', title: 'Đã xóa thông báo thành công!' });
    } catch (err: any) {
      setDeleteTarget(null);
      setFeedback({ open: true, variant: 'error', title: 'Xóa thất bại', message: err.message });
    } finally {
      setDeleting(false);
    }
  };

  const toggleExpand = (id: number) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5">

      {/* ── Header ── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center">
          <div>
            <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">Bảng thông báo</h1>
            <p className="text-sm text-gray-900 mt-0.5">Thông báo nội bộ từ ban lãnh đạo và phòng HCNS</p>
          </div>
        </div>
        {canManage && (
          <button onClick={openCreate} className="btn-primary flex items-center gap-2 self-start sm:self-auto whitespace-nowrap">
            <PlusIcon className="h-4 w-4" />
            Đăng thông báo
          </button>
        )}
      </div>

      {/* ── Bộ lọc ── */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label className="block text-sm font-medium mb-1 text-gray-700">Tìm kiếm</label>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo tiêu đề..."
              className="relative w-full cursor-text rounded-lg border border-gray-300 bg-white py-2 pl-3 pr-3 text-sm text-gray-900 placeholder-gray-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
          <SelectBox<string> label="Loại thông báo" value={filterType} options={TYPE_OPTIONS} onChange={setFilterType} />
          <SelectBox<string> label="Mức độ ưu tiên" value={filterPriority} options={PRIORITY_OPTIONS} onChange={setFilterPriority} />
          <SelectBox<string> label="Trạng thái" value={filterStatus} options={STATUS_OPTIONS} onChange={setFilterStatus} />
          <SelectBox<string> label="Hiệu lực" value={filterCurrent} options={CURRENT_OPTIONS} onChange={setFilterCurrent} />
        </div>
      </div>

      {/* ── Feed ── */}
      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto" />
            <p className="mt-4 text-gray-600">Đang tải danh sách thông báo...</p>
          </div>
        </div>
      ) : error ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-16 text-center">
          <p className="text-sm font-semibold text-red-500 mb-2">{error}</p>
          <button onClick={() => fetchPage(1, true)} className="text-xs text-primary-600 hover:underline">Thử lại</button>
        </div>
      ) : announcements.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-16 text-center">
          <div className="h-12 w-12 bg-primary-100 text-primary-600 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <MegaphoneIcon className="h-6 w-6" />
          </div>
          <p className="text-sm font-semibold text-gray-500">Chưa có thông báo nào</p>
          {canManage && (
            <button onClick={openCreate} className="mt-3 text-xs text-primary-600 hover:underline">
              Đăng thông báo đầu tiên
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {announcements.map((item) => {
            const expanded = expandedIds.has(item.id);
            const expired = !item.is_current;
            const borderColor = expired ? 'border-gray-300' : (PRIORITY_BORDER[item.priority] || 'border-gray-300');
            return (
              <div
                key={item.id}
                className={`rounded-2xl border border-gray-100 shadow-sm border-l-4 ${borderColor} p-4 sm:p-5 transition-all ${expired ? 'bg-gray-50' : 'bg-white'}`}
              >
                {/* Card header — buttons luôn full opacity */}
                <div className="flex items-start justify-between gap-3">
                  <div className={`flex items-center gap-2 flex-wrap ${expired ? 'opacity-50' : ''}`}>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${TYPE_BADGE[item.announcement_type] || 'bg-gray-100 text-gray-600'}`}>
                      {item.announcement_type_display || item.announcement_type}
                    </span>
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${PRIORITY_BADGE[item.priority] || 'bg-gray-100 text-gray-600'}`}>
                      {item.priority_display || item.priority}
                    </span>
                    {expired && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-200 text-gray-500">
                        Hết hiệu lực
                      </span>
                    )}
                    {!item.is_active && !expired && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-400">
                        Không hoạt động
                      </span>
                    )}
                  </div>
                  {canManage && (
                    <div className="flex gap-1.5 flex-shrink-0">
                      <button
                        onClick={() => openEdit(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-primary-700 bg-primary-50 hover:bg-primary-100 border border-primary-200 rounded-lg transition-colors"
                      >
                        <PencilSquareIcon className="h-3.5 w-3.5" />
                        Sửa
                      </button>
                      <button
                        onClick={() => setDeleteTarget(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg transition-colors"
                      >
                        <TrashIcon className="h-3.5 w-3.5" />
                        Xóa
                      </button>
                    </div>
                  )}
                </div>

                {/* Title + Content + Footer — dim khi hết hiệu lực */}
                <div className={expired ? 'opacity-50' : ''}>
                  <h3
                    className="mt-2.5 text-sm font-bold text-gray-900 cursor-pointer hover:text-primary-600 transition-colors"
                    onClick={() => setDetailItem(item)}
                  >
                    {item.title}
                  </h3>

                  <div className={`mt-1.5 text-sm text-gray-700 whitespace-pre-line leading-relaxed ${!expanded ? 'line-clamp-3' : ''}`}>
                    {item.content}
                  </div>
                  {item.content && item.content.length > 200 && (
                    <button onClick={() => toggleExpand(item.id)} className="mt-1 text-xs text-primary-600 hover:underline">
                      {expanded ? 'Thu gọn' : 'Xem thêm'}
                    </button>
                  )}

                  <div className="mt-3 pt-3 border-t border-gray-100 flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-x-4 gap-y-1 flex-wrap min-w-0 text-xs text-gray-400">
                      <span className="flex items-center gap-1">
                        <CalendarDaysIcon className="h-3.5 w-3.5" />
                        {formatDate(item.effective_from)}{item.effective_to ? ` – ${formatDate(item.effective_to)}` : ''}
                      </span>
                      {item.created_by_name && (
                        <span className="flex items-center gap-1">
                          <UserIcon className="h-3.5 w-3.5" />
                          {item.created_by_name}
                        </span>
                      )}
                      {!item.apply_to_all && (
                        <span className="flex items-center gap-1 min-w-0" title={`Nơi nhận: ${recipientText(item)}`}>
                          <UserGroupIcon className="h-3.5 w-3.5 flex-shrink-0" />
                          <span className="truncate max-w-[16rem]">{recipientText(item)}</span>
                        </span>
                      )}
                    </div>
                    {item.attachments && item.attachments.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {item.attachments.map((att: any) => (
                          <button
                            key={att.id}
                            type="button"
                            onClick={() => setAttachmentPreview(att)}
                            className="inline-flex items-center gap-1.5 text-xs text-primary-600 hover:underline max-w-full text-left [overflow-wrap:anywhere]"
                          >
                            <PaperClipIcon className="h-3.5 w-3.5 flex-shrink-0" />
                            {att.file_name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Infinite scroll sentinel */}
          <div ref={sentinelRef} className="py-4 flex justify-center">
            {loadingMore && (
              <div className="animate-spin h-5 w-5 border-2 border-primary-500 border-t-transparent rounded-full" />
            )}
          </div>
          {!hasMore && announcements.length > 0 && (
            <p className="text-center text-xs text-gray-400 py-2">Đã hiển thị tất cả thông báo</p>
          )}
        </div>
      )}

      {/* ── Detail Modal ── */}
      {detailItem && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={() => setDetailItem(null)} />
            <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-2xl">
              {/* Header */}
              <div className={`flex items-start justify-between gap-3 px-4 sm:px-6 py-5 border-b-4 ${PRIORITY_BORDER[detailItem.priority] || 'border-gray-300'} border border-gray-100 rounded-t-2xl`}>
                <div className="flex items-start gap-3 flex-1 min-w-0">
                  <div className="h-9 w-9 bg-primary-100 text-primary-600 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5">
                    <MegaphoneIcon className="h-5 w-5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap mb-2">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${TYPE_BADGE[detailItem.announcement_type] || 'bg-gray-100 text-gray-600'}`}>
                        {detailItem.announcement_type_display || detailItem.announcement_type}
                      </span>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${PRIORITY_BADGE[detailItem.priority] || 'bg-gray-100 text-gray-600'}`}>
                        {detailItem.priority_display || detailItem.priority}
                      </span>
                      {!detailItem.is_active && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-400">
                          Không hoạt động
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-gray-900 leading-snug">{detailItem.title}</h3>
                  </div>
                </div>
                <button onClick={() => setDetailItem(null)} className="flex-shrink-0 p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors">
                  <XMarkIcon className="h-5 w-5" />
                </button>
              </div>

              {/* Body */}
              <div className="px-4 sm:px-6 py-5 max-h-[60vh] overflow-y-auto space-y-4">
                {/* Metadata */}
                <div className="bg-gray-50 rounded-xl px-4 py-3 text-sm space-y-2">
                  <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-gray-700">
                    <div>
                      <span className="text-[11px] font-medium text-gray-400 uppercase tracking-wide">Mã thông báo</span>
                      <p className="font-mono text-xs bg-white border border-gray-200 px-1.5 py-0.5 rounded-md mt-0.5 w-fit">{detailItem.announcement_code}</p>
                    </div>
                    <div>
                      <span className="text-[11px] font-medium text-gray-400 uppercase tracking-wide">Trạng thái</span>
                      <p className="mt-0.5">
                        {detailItem.is_active ? (
                          detailItem.is_current
                            ? <span className="text-emerald-600 font-semibold text-xs">Đang hiệu lực</span>
                            : <span className="text-amber-600 font-semibold text-xs">Hoạt động (ngoài khoảng)</span>
                        ) : (
                          <span className="text-gray-600 font-semibold text-xs">Không hoạt động</span>
                        )}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] font-medium text-gray-400 uppercase tracking-wide">Ngày hiệu lực</span>
                      <p className="text-sm font-semibold text-gray-900 mt-0.5">
                        {formatDate(detailItem.effective_from)}
                        {detailItem.effective_to ? ` – ${formatDate(detailItem.effective_to)}` : ' (không hết hạn)'}
                      </p>
                    </div>
                    <div>
                      <span className="text-[11px] font-medium text-gray-400 uppercase tracking-wide">Nơi nhận</span>
                      <p className="text-sm font-semibold text-gray-900 mt-0.5">{recipientText(detailItem)}</p>
                    </div>
                    {detailItem.created_by_name && (
                      <div>
                        <span className="text-[11px] font-medium text-gray-400 uppercase tracking-wide">Người tạo</span>
                        <p className="text-sm font-semibold text-gray-900 mt-0.5">{detailItem.created_by_name}</p>
                      </div>
                    )}
                    {detailItem.approved_by_name && (
                      <div>
                        <span className="text-[11px] font-medium text-gray-400 uppercase tracking-wide">Người phê duyệt</span>
                        <p className="text-sm font-semibold text-gray-900 mt-0.5">{detailItem.approved_by_name}</p>
                      </div>
                    )}
                    {detailItem.published_at && (
                      <div>
                        <span className="text-[11px] font-medium text-gray-400 uppercase tracking-wide">Ngày công bố</span>
                        <p className="text-sm font-semibold text-gray-900 mt-0.5">{formatDate(detailItem.published_at)}</p>
                      </div>
                    )}
                    {detailItem.created_at && (
                      <div>
                        <span className="text-[11px] font-medium text-gray-400 uppercase tracking-wide">Ngày tạo</span>
                        <p className="text-sm font-semibold text-gray-900 mt-0.5">{formatDate(detailItem.created_at)}</p>
                      </div>
                    )}
                  </div>
                </div>

                {/* Content */}
                <div>
                  <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wide mb-2">Nội dung</p>
                  <div className="text-sm text-gray-800 whitespace-pre-line leading-relaxed border border-gray-100 rounded-xl px-4 py-3 bg-white">
                    {detailItem.content}
                  </div>
                </div>

                {/* Attachments */}
                {detailItem.attachments && detailItem.attachments.length > 0 && (
                  <div>
                    <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wide mb-2">
                      File đính kèm ({detailItem.attachments.length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {detailItem.attachments.map((att: any) => (
                        <button
                          key={att.id}
                          type="button"
                          onClick={() => setAttachmentPreview(att)}
                          className="inline-flex items-center gap-2 px-3 py-2 bg-primary-50 text-primary-600 border border-primary-200 rounded-xl text-xs font-medium hover:bg-primary-100 transition-colors max-w-full text-left [overflow-wrap:anywhere]"
                        >
                          <PaperClipIcon className="h-3.5 w-3.5 flex-shrink-0" />
                          {att.file_name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="flex justify-end gap-2 px-4 sm:px-6 py-4 border-t border-gray-100">
                {canManage && (
                  <button
                    onClick={() => { setDetailItem(null); openEdit(detailItem); }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-primary-600 bg-primary-50 border border-primary-200 rounded-xl hover:bg-primary-100 transition-colors"
                  >
                    <PencilSquareIcon className="h-3.5 w-3.5" />
                    Chỉnh sửa
                  </button>
                )}
                <button
                  onClick={() => setDetailItem(null)}
                  className="btn-secondary text-xs px-4 py-2"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Create / Edit Modal ── */}
      {showModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto">
          <div className="flex min-h-full items-center justify-center p-4">
            <div className="fixed inset-0 bg-gray-900/60 backdrop-blur-sm" onClick={closeModal} />
            <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-2xl">
              {/* Modal header */}
              <div className="flex items-center justify-between px-4 sm:px-6 py-4 border-b border-gray-100">
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 bg-primary-100 text-primary-600 rounded-xl flex items-center justify-center flex-shrink-0">
                    <MegaphoneIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-gray-900">
                      {editingItem ? 'Chỉnh sửa thông báo' : 'Đăng thông báo mới'}
                    </h3>
                    <p className="text-xs text-gray-400">
                      {editingItem ? 'Cập nhật nội dung thông báo' : 'Tạo thông báo nội bộ mới'}
                    </p>
                  </div>
                </div>
                <button onClick={closeModal} className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors">
                  <XMarkIcon className="h-5 w-5" />
                </button>
              </div>

              {/* Modal body */}
              <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4 max-h-[80vh] overflow-y-auto">

                {/* Title */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">Tiêu đề <span className="text-red-500">*</span></label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData(p => ({ ...p, title: e.target.value }))}
                    className="input-field w-full"
                    placeholder="Nhập tiêu đề thông báo..."
                    required
                  />
                </div>

                {/* Content */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">Nội dung <span className="text-red-500">*</span></label>
                  <textarea
                    value={formData.content}
                    onChange={(e) => setFormData(p => ({ ...p, content: e.target.value }))}
                    rows={6}
                    className="input-field w-full resize-none"
                    placeholder="Nhập nội dung thông báo..."
                    required
                  />
                </div>

                {/* Type + Priority */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <SelectBox<string> label="Loại thông báo" value={formData.announcement_type} options={TYPE_FORM_OPTIONS}
                    onChange={(v) => setFormData(p => ({ ...p, announcement_type: v }))} />
                  <SelectBox<string> label="Mức độ ưu tiên" value={formData.priority} options={PRIORITY_FORM_OPTIONS}
                    onChange={(v) => setFormData(p => ({ ...p, priority: v }))} />
                </div>

                {/* Recipients — phòng ban nhận thông báo */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">Phòng ban nhận thông báo</label>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      { value: 'all', label: 'Tất cả phòng ban' },
                      { value: 'departments', label: 'Chọn phòng ban' },
                    ] as { value: RecipientMode; label: string }[]).map(opt => {
                      const active = formData.recipient_mode === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setFormData(p => ({ ...p, recipient_mode: opt.value }));
                            setDepartmentError(null);
                          }}
                          className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                            active
                              ? 'border-primary-500 bg-primary-50 text-primary-700'
                              : 'border-gray-200 bg-white text-gray-600 hover:border-primary-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  {formData.recipient_mode === 'departments' && (
                    <div className="mt-2">
                      <MultiSelect
                        options={departmentOptions}
                        value={formData.department_ids}
                        onChange={(values) => {
                          setFormData(p => ({ ...p, department_ids: values }));
                          if (values.length > 0) setDepartmentError(null);
                        }}
                        placeholder="Chọn phòng ban nhận thông báo..."
                        searchPlaceholder="Tìm phòng ban..."
                        loading={departmentsLoading}
                        maxDisplayItems={4}
                        className="w-full text-sm"
                      />
                      {departmentError ? (
                        <p className="text-xs text-red-500 mt-1.5">{departmentError}</p>
                      ) : (
                        <p className="text-xs text-gray-400 mt-1.5">
                          Chỉ nhân viên thuộc các phòng ban đã chọn (kể cả bộ phận trực thuộc) mới xem được thông báo.
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Recipients — vị trí nhận thông báo (VÀ với phòng ban) */}
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">Vị trí nhận thông báo</label>
                  <div className="grid grid-cols-2 gap-2">
                    {([
                      { value: 'all', label: 'Tất cả vị trí' },
                      { value: 'positions', label: 'Chọn vị trí' },
                    ] as { value: PositionMode; label: string }[]).map(opt => {
                      const active = formData.position_mode === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setFormData(p => ({ ...p, position_mode: opt.value }));
                            setPositionError(null);
                          }}
                          className={`px-3 py-2 rounded-xl border text-xs font-semibold transition-colors ${
                            active
                              ? 'border-primary-500 bg-primary-50 text-primary-700'
                              : 'border-gray-200 bg-white text-gray-600 hover:border-primary-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                  {formData.position_mode === 'positions' && (
                    <div className="mt-2">
                      <MultiSelect
                        options={positionOptions}
                        value={formData.position_ids}
                        onChange={(values) => {
                          setFormData(p => ({ ...p, position_ids: values }));
                          if (values.length > 0) setPositionError(null);
                        }}
                        placeholder="Chọn vị trí nhận thông báo..."
                        searchPlaceholder="Tìm vị trí..."
                        loading={positionsLoading}
                        maxDisplayItems={4}
                        className="w-full text-sm"
                      />
                      {positionError ? (
                        <p className="text-xs text-red-500 mt-1.5">{positionError}</p>
                      ) : (
                        <p className="text-xs text-gray-400 mt-1.5">
                          {formData.recipient_mode === 'departments'
                            ? 'Chỉ nhân viên vừa thuộc phòng ban đã chọn vừa giữ một trong các vị trí đã chọn mới xem được thông báo.'
                            : 'Chỉ nhân viên giữ một trong các vị trí đã chọn (ở mọi phòng ban) mới xem được thông báo.'}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Status */}
                <SelectBox<string>
                  label="Trạng thái"
                  value={formData.is_active}
                  options={[
                    { value: 'true', label: 'Đang hoạt động' },
                    { value: 'false', label: 'Bản nháp (không hiển thị)' },
                  ]}
                  onChange={(v) => setFormData(p => ({ ...p, is_active: v }))}
                />

                {/* Dates */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">Ngày hiệu lực <span className="text-red-500">*</span></label>
                    <input
                      type="date"
                      value={formData.effective_from}
                      onChange={(e) => setFormData(p => ({ ...p, effective_from: e.target.value }))}
                      className="input-field w-full"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">Ngày kết thúc</label>
                    <input
                      type="date"
                      value={formData.effective_to}
                      onChange={(e) => setFormData(p => ({ ...p, effective_to: e.target.value }))}
                      min={formData.effective_from || undefined}
                      className="input-field w-full"
                    />
                  </div>
                </div>

                {/* File attachment */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs font-semibold text-gray-700">Đính kèm file</label>
                    {(existingAttachments.length + attachmentFiles.length) > 0 && (
                      <span className="text-xs text-gray-400">{existingAttachments.length + attachmentFiles.length} file</span>
                    )}
                  </div>
                  <input ref={fileInputRef} type="file" accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" multiple onChange={handleFileChange} className="hidden" />

                  {/* Existing attachments */}
                  {existingAttachments.length > 0 && (
                    <div className="space-y-1.5 mb-2">
                      {existingAttachments.map(att => (
                        <div key={att.id} className="flex items-center gap-2 px-3 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm">
                          <PaperClipIcon className="h-4 w-4 text-gray-400 flex-shrink-0" />
                          <a href={att.file_url} target="_blank" rel="noopener noreferrer" className="flex-1 truncate text-primary-600 hover:underline text-xs">
                            {att.file_name}
                          </a>
                          <button type="button" onClick={() => removeExistingAttachment(att.id)} className="text-gray-400 hover:text-red-500 transition-colors">
                            <XMarkIcon className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* New files */}
                  {attachmentFiles.length > 0 && (
                    <div className="space-y-1.5 mb-2">
                      {attachmentFiles.map((f, i) => (
                        <div key={i} className="flex items-center gap-2 px-3 py-2 bg-primary-50 border border-primary-200 rounded-xl text-sm">
                          <PaperClipIcon className="h-4 w-4 text-primary-500 flex-shrink-0" />
                          <span className="flex-1 truncate text-primary-700 text-xs">{f.name}</span>
                          <button type="button" onClick={() => removeNewFile(i)} className="text-gray-400 hover:text-red-500 transition-colors">
                            <XMarkIcon className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed border-gray-200 rounded-xl text-xs text-gray-500 hover:border-primary-400 hover:text-primary-600 transition-colors"
                  >
                    <ArrowUpTrayIcon className="h-4 w-4" />
                    Thêm file đính kèm
                  </button>
                  <p className="text-xs text-gray-400 mt-1.5">PDF, DOC, DOCX, XLS, XLSX, PNG, JPG · Tối đa 10MB/file</p>
                </div>

                {/* Actions */}
                <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                  <button type="button" onClick={closeModal} className="btn-secondary text-xs px-4 py-2">
                    Hủy
                  </button>
                  <button type="submit" disabled={submitting} className="btn-primary text-xs px-4 py-2 disabled:opacity-50">
                    {submitting ? 'Đang lưu...' : editingItem ? 'Lưu thay đổi' : 'Đăng thông báo'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* ── Attachment Preview ── */}
      <FilePreviewModal
        open={!!attachmentPreview}
        file_name={attachmentPreview?.file_name ?? ''}
        file_url={attachmentPreview?.file_url ?? ''}
        onClose={() => setAttachmentPreview(null)}
      />

      {/* ── Confirm Delete ── */}
      <ConfirmDialog
        open={deleteTarget !== null}
        variant="danger"
        title="Xóa thông báo"
        message={deleteTarget ? `Bạn có chắc chắn muốn xóa thông báo "${deleteTarget.title}"?` : ''}
        confirmLabel="Xóa"
        loading={deleting}
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeleteTarget(null)}
      />

      {/* ── Feedback ── */}
      <FeedbackDialog
        open={feedback.open}
        variant={feedback.variant}
        title={feedback.title}
        message={feedback.message}
        onClose={() => setFeedback(p => ({ ...p, open: false }))}
      />
    </div>
  );
};

export default AnnouncementList;
