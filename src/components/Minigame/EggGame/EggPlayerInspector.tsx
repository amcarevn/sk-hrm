import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { XMarkIcon } from '@heroicons/react/24/outline';
import {
  type EggConfig,
  type EggOutcome,
  type EggPlayerDetail,
  type EggSeasonInfo,
  eggGameService,
  formatStamp,
} from '../../../services/eggGame.service';
import { minigameErrorMessage } from '../../../services/minigame';
import EggCalendar from './EggCalendar';

/**
 * Admin / HCNS: lịch từng ngày của 1 nhân viên + điều chỉnh kết quả 1 ngày (bắt buộc ghi lý do, lưu người sửa) —
 * vd đi muộn vì việc công ty có xác nhận → Đóng băng. Bỏ điều chỉnh thì ngày đó tính lại theo bảng công.
 */

const CHOICES: EggOutcome[] = ['FROZEN', 'FED', 'HUNGRY', 'ABSENT'];

interface Props {
  season: EggSeasonInfo;
  employee: { id: number; employee_code: string; full_name: string };
  config: EggConfig;
  today: string;
  onClose: (changed: boolean) => void;
}

const EggPlayerInspector: React.FC<Props> = ({ season, employee, config, today, onClose }) => {
  const [detail, setDetail] = useState<EggPlayerDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [changed, setChanged] = useState(false);
  const [form, setForm] = useState<{ outcome: EggOutcome; note: string }>({ outcome: 'FROZEN', note: '' });
  const locked = !!season.finalized_at;

  const load = useCallback(() => {
    eggGameService.player(season.id, employee.id)
      .then((d) => { setDetail(d); setError(null); })
      .catch((err) => setError(minigameErrorMessage(err, 'Không tải được lịch của nhân viên')));
  }, [season.id, employee.id]);
  useEffect(load, [load]);

  const run = async (fn: () => Promise<unknown>, fallback: string) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setChanged(true);
      setForm({ outcome: 'FROZEN', note: '' });
      load();
    } catch (err) {
      setError(minigameErrorMessage(err, fallback));
    } finally {
      setBusy(false);
    }
  };

  const p = detail?.player;
  const overrideOf = (date: string) => detail?.overrides.find((o) => o.date === date);

  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={() => onClose(changed)}>
      <div className="bg-white w-full sm:max-w-2xl rounded-t-2xl sm:rounded-2xl shadow-xl max-h-[92vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 z-10 bg-white flex items-center gap-2 px-5 py-4 border-b border-gray-100">
          <div className="flex-1 min-w-0">
            <h2 className="text-base font-bold text-gray-900 truncate">{employee.full_name} ({employee.employee_code})</h2>
            {p && (
              <div className="text-xs text-gray-500">
                {p.level.emoji} {p.level.name} · {p.seeds} hạt · hạng {p.rank ?? '—'} · ăn {p.fed_days} / đói {p.hungry_days} / KP {p.absent_days}
                {' '}· {p.shift_days} ngày có ca · tính lúc {formatStamp(p.computed_at)}
              </div>
            )}
          </div>
          <button onClick={() => onClose(changed)} className="p-1 rounded-lg hover:bg-gray-100"><XMarkIcon className="h-5 w-5 text-gray-500" /></button>
        </div>
        <div className="p-5 space-y-3">
          {error && <p className="text-sm text-red-600">{error}</p>}
          {detail && !detail.playing && <p className="text-sm text-amber-700">Nhân viên này không thuộc danh sách tham gia mùa này.</p>}
          {detail && detail.playing && !locked && (
            <button disabled={busy} onClick={() => run(() => eggGameService.refresh(season.id, employee.id), 'Không tính lại được')}
              className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50">
              Tính lại ngay cho người này
            </button>
          )}
          {detail && (
            <EggCalendar year={season.year} month={season.month} days={detail.days} config={config} today={today}
              renderActions={(date) => {
                if (date > today || !detail.playing) return null;
                const ov = overrideOf(date);
                return (
                  <div className="pt-2 mt-2 border-t border-gray-200 space-y-2">
                    {ov && (
                      <div className="text-xs text-violet-700">
                        Đang điều chỉnh → <b>{config.outcomes[ov.outcome]}</b>: {ov.note} ({ov.by || '—'}, {formatStamp(ov.updated_at)})
                        {!locked && (
                          <button disabled={busy} onClick={() => run(() => eggGameService.removeOverride(season.id, employee.id, date), 'Không bỏ được điều chỉnh')}
                            className="ml-2 font-semibold text-red-600 hover:underline">Bỏ điều chỉnh</button>
                        )}
                      </div>
                    )}
                    {locked ? <div className="text-xs text-gray-500">Mùa đã chốt — mở lại để điều chỉnh.</div> : (
                      <div className="flex flex-col sm:flex-row gap-2">
                        <select value={form.outcome} onChange={(e) => setForm({ ...form, outcome: e.target.value as EggOutcome })}
                          className="px-2 py-1.5 border border-gray-200 rounded-lg text-sm bg-white">
                          {CHOICES.map((o) => <option key={o} value={o}>{config.outcomes[o]}</option>)}
                        </select>
                        <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })}
                          placeholder="Lý do (bắt buộc), vd: đi gặp đối tác theo lịch công ty"
                          className="flex-1 px-2 py-1.5 border border-gray-200 rounded-lg text-sm" />
                        <button disabled={busy || !form.note.trim()}
                          onClick={() => run(() => eggGameService.override(season.id, employee.id, date, form.outcome, form.note.trim()), 'Không lưu được điều chỉnh')}
                          className="px-3 py-1.5 rounded-lg bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700 disabled:opacity-50">
                          Lưu
                        </button>
                      </div>
                    )}
                  </div>
                );
              }} />
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default EggPlayerInspector;
