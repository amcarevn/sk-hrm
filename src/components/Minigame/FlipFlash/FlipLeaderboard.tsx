import React, { useEffect, useRef, useState } from 'react';
import { TrophyIcon } from '@heroicons/react/24/solid';
import {
  type FlipRound,
  type FlipRules,
  type Leaderboard,
  flipFlashService,
} from '../../../services/flipFlash.service';
import { formatDuration, formatRange, minigameErrorMessage } from '../../../services/minigame';
import Pagination from '../../Pagination';

/** Bảng xếp hạng từng vòng (các tuần + Chung kết, theo luật của đợt). HCNS SK 2026-11-30: không cho loại / xoá kết quả (bỏ nút Loại;
 *  thời gian hoàn thành sửa trong Django admin). Admin / HCNS vẫn thấy + "Khôi phục" kết quả đã bị loại từ trước. */

interface Props {
  seasonId: number;
  rounds: FlipRound[];
  rules: FlipRules;
  initialRound: number;
  myCode: string | null;
  isManager: boolean;
  refreshKey: number;
  onChanged: () => void;
}

/** Số dòng mỗi trang. BE trả cả bảng trong 1 lần gọi → phân trang ngay ở FE (2026-12-01). */
const PAGE_SIZE = 20;

const medal = (rank: number | null) => (rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : null);

const FlipLeaderboard: React.FC<Props> = ({ seasonId, rounds, rules, initialRound, myCode, isManager, refreshKey, onChanged }) => {
  const [round, setRound] = useState(initialRound);
  const [data, setData] = useState<Leaderboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => setRound(initialRound), [initialRound, seasonId]);
  // Đổi vòng / mùa → về trang 1. Tải lại cùng vòng (refreshKey) thì giữ trang đang xem.
  useEffect(() => setPage(1), [round, seasonId]);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    flipFlashService.leaderboard(seasonId, round)
      .then((d) => {
        if (!alive) return;
        setData(d);
        setError(null);
      })
      .catch((err) => {
        if (alive) setError(minigameErrorMessage(err, 'Không tải được bảng xếp hạng'));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => { alive = false; };
  }, [seasonId, round, refreshKey]);

  const reinstate = async (attemptId: number) => {
    try {
      await flipFlashService.reinstate(attemptId);
      onChanged();
    } catch (err) {
      window.alert(minigameErrorMessage(err, 'Không khôi phục được'));
    }
  };

  const rows = data?.rows ?? [];
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = rows.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const myIndex = myCode ? rows.findIndex((r) => r.employee_code === myCode) : -1;
  const myPage = myIndex >= 0 ? Math.floor(myIndex / PAGE_SIZE) + 1 : null;

  const goToPage = (p: number) => {
    setPage(Math.min(Math.max(1, p), totalPages));
    // Bấm chuyển trang ở cuối bảng → đưa đầu bảng xếp hạng về trong màn hình.
    const el = sectionRef.current;
    if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };

  const current = rounds.find((r) => r.round_no === round);
  // Cột thao tác chỉ còn nút "Khôi phục" cho kết quả đã bị loại từ trước → không có thì ẩn cột.
  const showActions = isManager && !!data?.rows.some((r) => r.status === 'DISQUALIFIED');
  const isFinal = round === rules.final_round;
  // Luật 2: các tuần vòng loại đánh dấu những người giữ suất chung kết (final_slot) thay cho "Đang dẫn đầu".
  const slotWeek = !rules.weekly_prize && !isFinal;
  // Vòng đang chạy: người sẽ nhận giải nếu vòng kết thúc lúc này (đã bỏ qua người thắng các tuần trước).
  const leaderAttempt = current?.status === 'ongoing' && !slotWeek ? current.leader?.attempt_id : undefined;

  return (
    <section ref={sectionRef} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5 space-y-3 scroll-mt-4">
      <div className="flex items-center gap-2">
        <TrophyIcon className="h-5 w-5 text-amber-500" />
        <h2 className="text-base font-bold text-gray-900">Bảng xếp hạng</h2>
      </div>

      <div className="flex gap-1 overflow-x-auto -mx-1 px-1 pb-1">
        {rounds.map((r) => (
          <button key={r.round_no} onClick={() => setRound(r.round_no)}
            className={`shrink-0 px-3 py-1.5 rounded-lg text-xs font-semibold border ${round === r.round_no
              ? 'bg-primary-600 border-primary-600 text-white'
              : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
            {r.label}
            {r.status === 'ongoing' && <span className="ml-1 inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 align-middle" />}
          </button>
        ))}
      </div>

      {current && (
        <p className="text-xs text-gray-500">
          {formatRange(current.start, current.end, true)} ·{' '}
          {current.status === 'ongoing' ? 'Đang diễn ra' : current.status === 'upcoming' ? 'Chưa bắt đầu' : 'Đã kết thúc'}
          {!isFinal && (rules.weekly_prize ? ' · Giải tuần dành cho người nhanh nhất chưa thắng tuần nào trước đó'
            : ` · ${rules.slots_per_week} người nhanh nhất chưa có suất sẽ vào chung kết`)}
        </p>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
      {loading && !data && <p className="text-sm text-gray-500">Đang tải...</p>}
      {data && data.rows.length === 0 && !loading && (
        <p className="text-sm text-gray-500 py-6 text-center">Chưa có ai hoàn thành vòng này.</p>
      )}

      {myPage !== null && myPage !== safePage && (
        <button onClick={() => goToPage(myPage)} className="text-xs font-semibold text-primary-600 hover:underline">
          Xem vị trí của bạn (trang {myPage})
        </button>
      )}

      {data && data.rows.length > 0 && (
        <div className="overflow-x-auto -mx-4 sm:mx-0">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-gray-400 border-b border-gray-100">
                <th className="py-2 pl-4 sm:pl-2 pr-2 w-12">Hạng</th>
                <th className="py-2 pr-2">Nhân sự</th>
                <th className="py-2 pr-2 text-right">Thời gian</th>
                <th className="py-2 pr-4 sm:pr-2 text-right">Lượt</th>
                {showActions && <th className="py-2 pr-4 sm:pr-2" />}
              </tr>
            </thead>
            <tbody>
              {pageRows.map((r) => {
                const mine = !!myCode && r.employee_code === myCode;
                const out = r.status === 'DISQUALIFIED';
                return (
                  <tr key={r.attempt_id}
                    className={`border-b border-gray-50 ${mine ? 'bg-primary-50' : ''} ${r.is_winner ? 'bg-amber-50' : ''} ${out ? 'opacity-60' : ''}`}>
                    <td className="py-2 pl-4 sm:pl-2 pr-2 font-bold text-gray-700 tabular-nums">
                      {out ? '—' : (medal(r.rank) || r.rank)}
                    </td>
                    <td className="py-2 pr-2">
                      <div className="font-semibold text-gray-900 flex flex-wrap items-center gap-1">
                        {r.full_name}
                        {r.is_winner && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-amber-700 bg-amber-100 rounded px-1.5 py-0.5">
                            <TrophyIcon className="h-3 w-3" /> {isFinal ? 'Vô địch' : 'Giải tuần'}
                          </span>
                        )}
                        {slotWeek && r.final_slot && (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 rounded px-1.5 py-0.5">
                            {current?.status === 'ended' ? 'Vào chung kết' : 'Đang giữ suất'}
                          </span>
                        )}
                        {r.attempt_id === leaderAttempt && (
                          <span className="text-[10px] font-bold text-amber-700 border border-amber-300 rounded px-1.5 py-0.5">Đang dẫn đầu</span>
                        )}
                        {r.is_previous_winner && (
                          <span className="text-[10px] font-semibold text-gray-500 bg-gray-100 rounded px-1.5 py-0.5">
                            {rules.weekly_prize ? 'Đã thắng tuần trước' : 'Đã có suất chung kết'}
                          </span>
                        )}
                        {mine && <span className="text-[10px] font-semibold text-primary-700 bg-primary-100 rounded px-1.5 py-0.5">Bạn</span>}
                      </div>
                      <div className="text-xs text-gray-500">
                        {r.employee_code}{r.department ? ` · ${r.department}` : ''}
                      </div>
                      {out && <div className="text-xs text-red-600">Bị loại: {r.disqualified_reason}</div>}
                    </td>
                    <td className="py-2 pr-2 text-right font-mono font-semibold tabular-nums text-gray-900">{formatDuration(r.duration_ms)}</td>
                    <td className="py-2 pr-4 sm:pr-2 text-right tabular-nums text-gray-600">{r.moves}</td>
                    {showActions && (
                      <td className="py-2 pr-4 sm:pr-2 text-right whitespace-nowrap">
                        {out && (
                          <button onClick={() => reinstate(r.attempt_id)} className="text-xs font-semibold text-primary-600 hover:underline">Khôi phục</button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <Pagination currentPage={safePage} totalPages={totalPages} totalItems={rows.length}
        itemsPerPage={PAGE_SIZE} onPageChange={goToPage} showItemsPerPage={false} className="pt-1" />
    </section>
  );
};

export default FlipLeaderboard;
