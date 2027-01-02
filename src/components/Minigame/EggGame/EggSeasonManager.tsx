import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { PencilSquareIcon, PlusIcon, TrashIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { type EggSeasonInput, type EggSeasonRow, SEASON_STATUS_TEXT, eggGameService, formatStamp } from '../../../services/eggGame.service';
import { minigameErrorMessage } from '../../../services/minigame';
import EmployeeSearch, { type PickedEmployee } from './EmployeeSearch';

/** Admin / HCNS: tạo / sửa / xoá mùa (1 mùa = 1 tháng), bật cho nhân viên thấy, danh sách không tham gia. */

const now = new Date();
const EMPTY: EggSeasonInput = {
  name: '', year: now.getFullYear(), month: now.getMonth() + 1, open_to_staff: false, note: '', excluded_employee_ids: [],
};

const EggSeasonManager: React.FC<{ onClose: (changed: boolean) => void }> = ({ onClose }) => {
  const [seasons, setSeasons] = useState<EggSeasonRow[]>([]);
  const [editing, setEditing] = useState<{ id?: number; form: EggSeasonInput; excluded: PickedEmployee[] } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [changed, setChanged] = useState(false);

  const load = () => {
    eggGameService.seasons().then(setSeasons).catch((err) => setError(minigameErrorMessage(err, 'Không tải được danh sách mùa')));
  };
  useEffect(load, []);

  const save = async () => {
    if (!editing) return;
    setBusy(true);
    setError(null);
    try {
      await eggGameService.saveSeason({ ...editing.form, excluded_employee_ids: editing.excluded.map((e) => e.id) }, editing.id);
      setEditing(null);
      setChanged(true);
      load();
    } catch (err) {
      setError(minigameErrorMessage(err, 'Không lưu được mùa'));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (s: EggSeasonRow) => {
    const typed = window.prompt(
      `Xoá mùa "${s.name}" sẽ xoá luôn kết quả đã tính và các ngày HCNS đã điều chỉnh, không khôi phục được.\n\n`
      + 'Gõ đúng tên mùa để xác nhận xoá:',
    );
    if (typed == null) return;
    if (typed.trim() !== s.name.trim()) {
      setError('Tên mùa gõ chưa đúng — chưa xoá gì.');
      return;
    }
    try {
      await eggGameService.deleteSeason(s.id, typed.trim());
      setChanged(true);
      load();
    } catch (err) {
      setError(minigameErrorMessage(err, 'Không xoá được mùa'));
    }
  };

  const set = (patch: Partial<EggSeasonInput>) => editing && setEditing({ ...editing, form: { ...editing.form, ...patch } });
  const field = 'w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500';

  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => onClose(changed)}>
      <div className="bg-white w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl shadow-xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 bg-white flex items-center gap-2 px-5 py-4 border-b border-gray-100">
          <h2 className="flex-1 text-base font-bold text-gray-900">Quản lý mùa — Trứng ơi, nở đi!</h2>
          <button onClick={() => onClose(changed)} className="p-1 rounded-lg hover:bg-gray-100"><XMarkIcon className="h-5 w-5 text-gray-500" /></button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-xs text-gray-500">
            Mỗi mùa là 1 tháng. Kết quả từng ngày được tính tự động từ bảng công (máy chấm công, ca đã duyệt, đơn từ) khoảng 30 phút / lần.
            Mùa chưa bật "Mở cho nhân viên" thì chỉ Admin / HCNS thấy — dùng để chạy thử trước khi công bố.
          </p>
          {error && <p className="text-sm text-red-600">{error}</p>}

          {editing ? (
            <div className="space-y-3 rounded-xl border border-gray-100 bg-gray-50 p-4">
              <label className="block text-sm">
                <span className="font-semibold text-gray-700">Tên mùa</span>
                <input className={field} value={editing.form.name} placeholder="VD: Trứng ơi, nở đi! — Tháng 1/2027"
                  onChange={(e) => set({ name: e.target.value })} />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm">
                  <span className="font-semibold text-gray-700">Tháng</span>
                  <select className={field} value={editing.form.month} onChange={(e) => set({ month: Number(e.target.value) })}>
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => <option key={m} value={m}>Tháng {m}</option>)}
                  </select>
                </label>
                <label className="block text-sm">
                  <span className="font-semibold text-gray-700">Năm</span>
                  <input type="number" className={field} value={editing.form.year} onChange={(e) => set({ year: Number(e.target.value) })} />
                </label>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={editing.form.open_to_staff} onChange={(e) => set({ open_to_staff: e.target.checked })} />
                <span className="font-semibold text-gray-700">Mở cho nhân viên</span>
              </label>
              <label className="block text-sm">
                <span className="font-semibold text-gray-700">Giải thưởng / ghi chú (hiện cho mọi người)</span>
                <textarea rows={2} className={field} value={editing.form.note} onChange={(e) => set({ note: e.target.value })} />
              </label>
              <div className="text-sm">
                <div className="font-semibold text-gray-700 mb-1">Không tham gia (ban giám đốc, người được miễn chấm công…)</div>
                <EmployeeSearch placeholder="Tìm nhân viên để thêm..." onPick={(e) => {
                  if (!editing.excluded.some((x) => x.id === e.id)) setEditing({ ...editing, excluded: [...editing.excluded, e] });
                }} />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {editing.excluded.map((e) => (
                    <span key={e.id} className="inline-flex items-center gap-1 rounded-full bg-white border border-gray-200 px-2 py-0.5 text-xs">
                      {e.full_name} ({e.employee_code})
                      <button onClick={() => setEditing({ ...editing, excluded: editing.excluded.filter((x) => x.id !== e.id) })}
                        className="text-gray-400 hover:text-red-500"><XMarkIcon className="h-3.5 w-3.5" /></button>
                    </span>
                  ))}
                  {!editing.excluded.length && <span className="text-xs text-gray-400">Chưa có ai — mọi nhân viên đang làm việc đều tham gia.</span>}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button onClick={() => { setEditing(null); setError(null); }}
                  className="px-4 py-2 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50">Huỷ</button>
                <button onClick={save} disabled={busy}
                  className="px-4 py-2 rounded-xl bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700 disabled:opacity-50">
                  {busy ? 'Đang lưu...' : 'Lưu'}
                </button>
              </div>
            </div>
          ) : (
            <button onClick={() => { setEditing({ form: { ...EMPTY }, excluded: [] }); setError(null); }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700">
              <PlusIcon className="h-4 w-4" /> Tạo mùa mới
            </button>
          )}

          <div className="divide-y divide-gray-100 border border-gray-100 rounded-xl">
            {seasons.length === 0 && <p className="p-4 text-sm text-gray-500">Chưa có mùa nào.</p>}
            {seasons.map((s) => (
              <div key={s.id} className="flex items-center gap-3 px-4 py-3">
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm text-gray-900 truncate">
                    {s.name} {!s.open_to_staff && <span className="ml-1 rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-gray-500">Chưa mở cho NV</span>}
                  </div>
                  <div className="text-xs text-gray-500">
                    Tháng {s.month}/{s.year} · {SEASON_STATUS_TEXT[s.status]} · {s.player_count} người · tính lúc {formatStamp(s.computed_at)}
                    {s.excluded.length ? ` · ${s.excluded.length} không tham gia` : ''}
                  </div>
                </div>
                <button title="Sửa" onClick={() => {
                  setEditing({
                    id: s.id,
                    form: { name: s.name, year: s.year, month: s.month, open_to_staff: s.open_to_staff, note: s.note, excluded_employee_ids: [] },
                    excluded: s.excluded.map((e) => ({ id: e.id, employee_code: e.employee_code, full_name: e.full_name })),
                  });
                  setError(null);
                }} className="p-1.5 rounded-lg hover:bg-gray-100"><PencilSquareIcon className="h-4 w-4 text-gray-500" /></button>
                <button title="Xoá mùa" onClick={() => remove(s)} className="p-1.5 rounded-lg hover:bg-red-50"><TrashIcon className="h-4 w-4 text-red-500" /></button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default EggSeasonManager;
