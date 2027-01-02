import React, { useEffect, useState } from 'react';
import { type EggConfig, type EggLeaderboard as Board, type EggPlayer, eggGameService } from '../../../services/eggGame.service';
import { minigameErrorMessage } from '../../../services/minigame';

/**
 * Bảng xếp hạng: nhân viên thấy top N (config.leaderboard_size) + hạng của mình, không lộ ai bị bỏ đói.
 * Admin / HCNS bấm "Xem cả bảng" để thấy toàn bộ kèm số ngày đói / nghỉ không phép, điều kiện giải.
 */

const MEDAL = ['🥇', '🥈', '🥉'];

const Row: React.FC<{ p: EggPlayer; me: boolean; full: boolean; onPick?: (p: EggPlayer) => void }> = ({ p, me, full, onPick }) => (
  <tr className={`${me ? 'bg-primary-50' : ''} ${onPick ? 'cursor-pointer hover:bg-gray-50' : ''}`} onClick={() => onPick?.(p)}>
    <td className="py-2 pl-3 pr-1 text-sm font-bold text-gray-700 tabular-nums whitespace-nowrap">
      {p.rank != null && p.rank <= 3 ? MEDAL[p.rank - 1] : p.rank}{p.tied ? <span className="text-xs text-gray-400">=</span> : ''}
    </td>
    <td className="py-2 px-2 min-w-0">
      <div className="text-sm font-semibold text-gray-900 truncate">{p.full_name}{me ? ' (bạn)' : ''} {p.golden ? '🏅' : ''}</div>
      <div className="text-xs text-gray-500 truncate">{p.employee_code}{p.department ? ` · ${p.department}` : ''}</div>
    </td>
    <td className="py-2 px-2 text-center text-lg" title={p.level.name}>{p.level.emoji}</td>
    <td className="py-2 px-2 text-right text-sm font-bold text-gray-900 tabular-nums">{p.seeds}</td>
    <td className="py-2 px-2 text-right text-xs text-gray-600 tabular-nums max-sm:hidden">{p.fed_days}</td>
    {full && (
      <>
        <td className="py-2 px-2 text-right text-xs text-amber-700 tabular-nums">{p.hungry_days}</td>
        <td className="py-2 px-2 text-right text-xs text-rose-700 tabular-nums">{p.absent_days}</td>
        <td className="py-2 pr-3 pl-2 text-center text-xs">{p.prize_eligible ? '✓' : <span className="text-gray-400" title={p.broken_count ? 'Trứng đã hỏng' : 'Chưa đủ ngày có ca'}>—</span>}</td>
      </>
    )}
  </tr>
);

interface Props {
  seasonId: number;
  config: EggConfig;
  myCode: string | null;
  isManager: boolean;
  refreshKey: number;
  onPick?: (p: EggPlayer) => void;
}

const EggLeaderboard: React.FC<Props> = ({ seasonId, config, myCode, isManager, refreshKey, onPick }) => {
  const [board, setBoard] = useState<Board | null>(null);
  const [all, setAll] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    eggGameService.leaderboard(seasonId, all)
      .then((b) => { setBoard(b); setError(null); })
      .catch((err) => setError(minigameErrorMessage(err, 'Không tải được bảng xếp hạng')));
  }, [seasonId, all, refreshKey]);

  const full = isManager && all;
  const rows = board?.rows || [];
  const meInRows = rows.some((r) => r.employee_code === myCode);
  const top = board?.prizes?.top || [];
  const golden = board?.prizes?.golden || [];
  const final = board?.status === 'finalized';

  return (
    <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-gray-900">
          Bảng xếp hạng {final ? '· đã chốt' : '· tạm tính'}
          {board ? <span className="font-normal text-gray-500"> ({board.total} người)</span> : null}
        </h2>
        {isManager && (
          <button onClick={() => setAll((v) => !v)} className="text-xs font-semibold text-primary-600 hover:underline">
            {all ? `Chỉ top ${config.leaderboard_size}` : 'Xem cả bảng'}
          </button>
        )}
      </div>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!board && !error && <p className="text-sm text-gray-500">Đang tải...</p>}
      {board && !rows.length && <p className="text-sm text-gray-500">Chưa có kết quả — số liệu được tính lại sau mỗi lần đồng bộ máy chấm công.</p>}

      {rows.length > 0 && (
        <div className="-mx-4 sm:mx-0 overflow-x-auto">
          <table className="w-full table-fixed sm:table-auto">
            <thead>
              <tr className="text-[11px] uppercase tracking-wide text-gray-400 text-left">
                <th className="pl-3 pr-1 py-1 w-10">#</th>
                <th className="px-2 py-1">Nhân viên</th>
                <th className="px-2 py-1 w-10 text-center">Cấp</th>
                <th className="px-2 py-1 w-14 text-right">Hạt</th>
                <th className="px-2 py-1 w-14 text-right max-sm:hidden">Ngày ăn</th>
                {full && <><th className="px-2 py-1 w-12 text-right">Đói</th><th className="px-2 py-1 w-12 text-right">KP</th><th className="pr-3 pl-2 py-1 w-12 text-center">Giải</th></>}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {rows.map((p) => <Row key={p.employee} p={p} me={p.employee_code === myCode} full={full} onPick={isManager ? onPick : undefined} />)}
              {!meInRows && board?.me && (
                <>
                  <tr><td colSpan={full ? 8 : 5} className="text-center text-xs text-gray-400 py-1">…</td></tr>
                  <Row p={board.me} me full={full} />
                </>
              )}
            </tbody>
          </table>
        </div>
      )}

      {(top.length > 0 || golden.length > 0) && (
        <div className="grid gap-3 sm:grid-cols-2 pt-1">
          <div className="rounded-xl bg-amber-50 border border-amber-100 p-3">
            <div className="text-xs font-bold text-amber-800 mb-1">🏆 Giải Top {config.prize_top} {final ? '' : '(tạm tính)'}</div>
            {top.length ? (
              <ol className="text-sm text-gray-800 space-y-0.5">
                {top.map((p) => <li key={p.employee}>{p.rank}{p.tied ? '=' : ''}. {p.full_name} — {p.seeds} hạt</li>)}
              </ol>
            ) : <div className="text-xs text-gray-500">Chưa ai đủ điều kiện.</div>}
            {top.some((p) => p.tied) && <div className="mt-1 text-[11px] text-amber-700">Có người đồng hạng — HCNS bốc thăm công khai.</div>}
          </div>
          <div className="rounded-xl bg-yellow-50 border border-yellow-100 p-3">
            <div className="text-xs font-bold text-yellow-800 mb-1">🏅 Trứng vàng ({golden.length})</div>
            {golden.length ? (
              <div className="text-sm text-gray-800">{golden.map((p) => p.full_name).join(', ')}</div>
            ) : <div className="text-xs text-gray-500">Chưa có ai.</div>}
          </div>
        </div>
      )}
    </section>
  );
};

export default EggLeaderboard;
