import React, { useEffect, useMemo, useState } from 'react';
import { EVENT_TEXT, type EggConfig, type EggDay, OUTCOME_STYLE } from '../../../services/eggGame.service';

/**
 * Lịch tháng của 1 người: mỗi ngày 1 kết quả (Được ăn / Đóng băng / Bỏ đói / Nghỉ không phép / Chờ) kèm lý do
 * do backend ghi (vd "Đi muộn 7 phút") để nhân viên tự kiểm tra. Bấm vào ngày để xem chi tiết.
 * `renderActions`: Admin / HCNS gắn form điều chỉnh vào ngày đang chọn.
 */

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const fmt = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

interface Props {
  year: number;
  month: number;
  days: EggDay[];
  config: EggConfig;
  today: string;
  renderActions?: (date: string, day: EggDay | undefined) => React.ReactNode;
}

const EggCalendar: React.FC<Props> = ({ year, month, days, config, today, renderActions }) => {
  const byDate = useMemo(() => Object.fromEntries(days.map((d) => [d.date, d])), [days]);
  const cells = useMemo(() => {
    const first = new Date(year, month - 1, 1);
    const count = new Date(year, month, 0).getDate();
    const lead = (first.getDay() + 6) % 7;   // thứ Hai đầu tuần
    const list: (string | null)[] = Array(lead).fill(null);
    for (let d = 1; d <= count; d += 1) {
      list.push(`${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
    while (list.length % 7) list.push(null);
    return list;
  }, [year, month]);

  const latest = [...days].reverse().find((d) => d.outcome !== 'PENDING')?.date || days[days.length - 1]?.date || null;
  const [selected, setSelected] = useState<string | null>(latest);
  useEffect(() => setSelected(latest), [year, month, latest]);
  const sel = selected ? byDate[selected] : undefined;

  const counts = days.reduce<Record<string, number>>((acc, d) => ({ ...acc, [d.outcome]: (acc[d.outcome] || 0) + 1 }), {});

  return (
    <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-gray-900">Lịch cho trứng ăn — tháng {month}/{year}</h2>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-600">
          {(['FED', 'FROZEN', 'HUNGRY', 'ABSENT'] as const).map((o) => (
            <span key={o}>{OUTCOME_STYLE[o].icon} {config.outcomes[o]} <b className="tabular-nums">{counts[o] || 0}</b></span>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((w) => <div key={w} className="text-[11px] font-semibold text-gray-400 py-1">{w}</div>)}
        {cells.map((iso, i) => {
          if (!iso) return <div key={`x${i}`} />;
          const d = byDate[iso];
          const style = d ? OUTCOME_STYLE[d.outcome] : null;
          const isSel = iso === selected;
          return (
            <button key={iso} type="button" onClick={() => setSelected(iso)}
              title={d ? `${config.outcomes[d.outcome]} — ${d.reason}` : undefined}
              className={`relative aspect-square min-h-[2.5rem] rounded-lg border text-xs flex flex-col items-center justify-center transition
                ${style ? style.cell : 'bg-white border-gray-100 text-gray-300'}
                ${isSel ? 'ring-2 ring-primary-500 ring-offset-1' : ''} ${iso === today ? 'font-bold' : ''}`}>
              <span className={`leading-none ${d ? 'text-gray-700' : ''}`}>{Number(iso.slice(8))}</span>
              {d && <span className="text-base leading-none mt-0.5">{style?.icon}</span>}
              {d?.event && <span className="absolute -top-1 -right-1 text-[11px]">{d.event === 'BROKEN' ? '💔' : '🧣'}</span>}
              {d?.overridden && <span className="absolute bottom-0.5 right-1 h-1.5 w-1.5 rounded-full bg-violet-500" />}
            </button>
          );
        })}
      </div>

      {selected && (
        <div className="rounded-xl bg-gray-50 border border-gray-100 p-3 text-sm space-y-1">
          <div className="font-semibold text-gray-900">{fmt(selected)}</div>
          {sel ? (
            <>
              <div className={OUTCOME_STYLE[sel.outcome].text}>
                {OUTCOME_STYLE[sel.outcome].icon} <b>{config.outcomes[sel.outcome]}</b> — {sel.reason}
              </div>
              {sel.outcome !== 'PENDING' && (
                <div className="text-xs text-gray-600">
                  {sel.seeds_delta > 0 ? `+${sel.seeds_delta}` : sel.seeds_delta} hạt · còn {sel.seeds_after} hạt · chuỗi {sel.streak_after}
                  {sel.shift_code ? ` · ca ${sel.shift_code}` : ''}
                  {sel.early_arrival_minutes > 0 ? ` · đến sớm ${sel.early_arrival_minutes}'` : ''}
                </div>
              )}
              {sel.event && <div className="text-xs font-semibold text-gray-700">{EVENT_TEXT[sel.event]}</div>}
              {sel.overridden && <div className="text-xs text-violet-600">Ngày này đã được HCNS điều chỉnh.</div>}
            </>
          ) : (
            <div className="text-gray-500">Chưa có kết quả (ngoài thời gian tham gia hoặc chưa tới ngày).</div>
          )}
          {renderActions?.(selected, sel)}
        </div>
      )}
    </section>
  );
};

export default EggCalendar;
