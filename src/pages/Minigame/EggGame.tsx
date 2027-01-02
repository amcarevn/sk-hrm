import React, { useCallback, useEffect, useState } from 'react';
import { Cog6ToothIcon } from '@heroicons/react/24/outline';
import EggCalendar from '../../components/Minigame/EggGame/EggCalendar';
import EggHero from '../../components/Minigame/EggGame/EggHero';
import EggLeaderboard from '../../components/Minigame/EggGame/EggLeaderboard';
import EggPlayerInspector from '../../components/Minigame/EggGame/EggPlayerInspector';
import EggSeasonManager from '../../components/Minigame/EggGame/EggSeasonManager';
import EmployeeSearch from '../../components/Minigame/EggGame/EmployeeSearch';
import MinigameHeader from '../../components/Minigame/MinigameHeader';
import type { MinigameDef } from '../../components/Minigame/games';
import { type EggConfig, type EggOverview, SEASON_STATUS_TEXT, eggGameService, formatStamp } from '../../services/eggGame.service';
import { minigameErrorMessage } from '../../services/minigame';

/**
 * Minigame "Trứng ơi, nở đi!" (HCNS SK, thể lệ 2026-12-31) — /dashboard/minigame/trung-oi-no-di.
 * Đi làm đúng giờ mỗi ngày có ca để cho trứng ăn; kết quả chấm tự động từ bảng công ở backend (hrm/egg_game.py),
 * trang chỉ hiển thị. Luật (hạt, cấp, chăn, trứng hỏng, giải) đọc từ `config`.
 */

const Rules: React.FC<{ config: EggConfig }> = ({ config: c }) => {
  const seeds = c.seeds_by_streak;
  return (
    <details className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5">
      <summary className="text-sm font-bold text-gray-900 cursor-pointer select-none">Thể lệ</summary>
      <div className="mt-3 space-y-3 text-sm text-gray-600">
        <p>Mỗi CBNV ấp 1 quả trứng trong tháng. Đi làm đúng giờ mỗi ngày có ca để cho trứng ăn — kết quả tính tự động từ máy chấm công,
          ca đã duyệt và đơn từ trên HRM.</p>
        <ul className="space-y-1.5 list-disc pl-5">
          <li>🍚 <b>Được ăn</b>: vào đúng giờ ca, chấm đủ vào và ra trên máy{c.early_leave_is_hungry ? ', không về sớm' : ''} → cộng hạt, chuỗi +1.</li>
          <li>⏸️ <b>Đóng băng</b>: ngày không có ca, nghỉ lễ, nghỉ phép / chế độ đã duyệt, công tác, làm online, lỗi máy chấm công đã duyệt,
            hoặc HCNS xác nhận việc công ty → không cộng, không trừ, không gãy chuỗi.</li>
          <li>😢 <b>Bỏ đói</b>: đi muộn (kể cả có đơn xin){c.early_leave_is_hungry ? ', về sớm' : ''}, quên / thiếu lượt chấm
            {c.forgot_punch_approved_is_hungry ? ' (kể cả giải trình đã duyệt)' : ''}, giờ do sửa tay → −{c.hungry_penalty} hạt, chuỗi về 0.</li>
          <li>🚫 <b>Nghỉ không phép</b> → −{c.absent_penalty} hạt, chuỗi về 0.</li>
          <li>Đơn từ bảo vệ bảng công, không bảo vệ quả trứng. "Đúng giờ" tính theo đúng số phút đi muộn / về sớm của bảng công HRM.</li>
          <li>Hạt theo ngày thứ mấy của chuỗi: {seeds.slice(0, -1).join(', ')}, rồi {seeds[seeds.length - 1]} hạt/ngày từ ngày thứ {seeds.length}.</li>
          <li>Cấp: {c.levels.map((l) => `${l.emoji} ${l.name}${l.threshold ? ` (${l.threshold})` : ''}`).join(' → ')}. Bị trừ hạt thì có thể tụt cấp.</li>
          <li>🧣 <b>Chăn ấm</b>: mỗi {c.blanket_every} ngày được ăn liên tiếp nhận 1 chăn (giữ tối đa {c.blanket_max}). Lần bỏ đói tiếp theo chăn tự dùng:
            không trừ hạt, không gãy chuỗi. Không dùng cho nghỉ không phép.</li>
          <li>💔 <b>Trứng hỏng</b>: {c.broken_after} ngày có ca liên tiếp bị bỏ đói / nghỉ không phép → hạt về 0, ấp lại; vẫn chơi tiếp nhưng không xét giải Top.</li>
          <li>Xếp hạng theo hạt → nhiều ngày được ăn hơn → tổng phút đến sớm (tối đa {c.early_minutes_cap}'/ngày); vẫn bằng thì HCNS bốc thăm công khai.
            Bảng hiện top {c.leaderboard_size} và hạng của bạn.</li>
          <li>🏆 Giải Top {c.prize_top}: cần ít nhất {c.prize_min_shift_days} ngày có ca và trứng không hỏng.
            🏅 Trứng vàng: được ăn 100% ngày có ca, không dùng chăn (ít nhất {c.golden_min_shift_days} ngày có ca).</li>
          <li>Ca để xét là ca đã duyệt; đơn đổi ca tạo sau giờ vào ca không cứu được bữa ăn. Ngày có 2 ca chỉ xét ca chính.
            Nghỉ / làm online nửa ngày có duyệt: xét giờ của nửa ngày đi làm.</li>
          <li>Kết quả là tạm tính, cập nhật sau mỗi lần đồng bộ máy chấm công (đơn duyệt muộn tự được tính lại). Bảng xếp hạng chốt khi HCNS chốt công tháng.</li>
        </ul>
      </div>
    </details>
  );
};

const EggGame: React.FC<{ game: MinigameDef }> = ({ game }) => {
  const [overview, setOverview] = useState<EggOverview | null>(null);
  const [seasonId, setSeasonId] = useState<number | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [showManager, setShowManager] = useState(false);
  const [inspect, setInspect] = useState<{ id: number; employee_code: string; full_name: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    eggGameService.overview(seasonId)
      .then((d) => {
        setOverview(d);
        setError(null);
        setRefreshKey((k) => k + 1);
      })
      .catch((err) => setError(minigameErrorMessage(err, 'Không tải được minigame')));
  }, [seasonId]);
  useEffect(load, [load]);

  const season = overview?.season;
  const me = overview?.me;
  const active = season?.status === 'ongoing';

  const act = async (fn: () => Promise<unknown>, ok: string, fallback: string) => {
    setBusy(true);
    setNotice(null);
    setError(null);
    try {
      await fn();
      setNotice(ok);
      load();
    } catch (err) {
      setError(minigameErrorMessage(err, fallback));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <MinigameHeader backToHub icon={game.emoji} title={game.name}
        subtitle="Đi làm đúng giờ để cho trứng ăn — giữ chuỗi thật dài, nuôi trứng thành linh vật huyền thoại!"
        actions={(
          <>
            {overview && overview.seasons.length > 1 && (
              <select value={season?.id || ''} onChange={(e) => setSeasonId(Number(e.target.value) || undefined)}
                className="px-3 py-2 border border-gray-200 rounded-xl text-sm bg-white">
                {overview.seasons.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            )}
            {overview?.is_manager && (
              <button onClick={() => setShowManager(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50">
                <Cog6ToothIcon className="h-4 w-4" /> Quản lý mùa
              </button>
            )}
          </>
        )} />

      {error && <p className="text-sm text-red-600">{error}</p>}
      {notice && <p className="text-sm text-emerald-700">{notice}</p>}
      {!overview && !error && <p className="text-sm text-gray-500">Đang tải...</p>}

      {overview && !season && (
        <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center text-sm text-gray-500">
          Chưa có mùa nào.{overview.is_manager ? ' Bấm "Quản lý mùa" để tạo mùa đầu tiên.' : ' HCNS sẽ thông báo khi mở.'}
        </div>
      )}

      {overview && season && (
        <>
          <section className="rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white p-4 sm:p-5 space-y-1">
            <div className="text-xs uppercase tracking-wide text-white/80">{SEASON_STATUS_TEXT[season.status]}</div>
            <div className="text-lg font-bold">{season.name}</div>
            <div className="text-sm text-white/85">Tháng {season.month}/{season.year} · số liệu tính lúc {formatStamp(season.computed_at)}</div>
            {season.note && <div className="text-sm text-white/95 whitespace-pre-line pt-1">🎁 {season.note}</div>}
            {overview.is_manager && !season.open_to_staff && (
              <div className="text-xs font-semibold bg-white/20 rounded-lg inline-block px-2 py-1 mt-1">Chưa mở cho nhân viên — chỉ Admin / HCNS thấy</div>
            )}
          </section>

          {overview.is_manager && (
            <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 space-y-3">
              <div className="text-sm font-bold text-gray-900">HCNS</div>
              <div className="flex flex-wrap gap-2">
                {!season.finalized_at && season.status !== 'upcoming' && (
                  <button disabled={busy} onClick={() => act(() => eggGameService.refresh(season.id),
                    'Đã yêu cầu tính lại cả bảng — kết quả cập nhật sau vài phút.', 'Không yêu cầu tính lại được')}
                    className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                    Tính lại cả bảng
                  </button>
                )}
                {season.status === 'ended' && (
                  <button disabled={busy} onClick={() => {
                    if (window.confirm('Chốt kết quả mùa này? Chỉ nên chốt sau khi HCNS đã chốt công tháng. Sau khi chốt, bảng xếp hạng không tự tính lại nữa.')) {
                      act(() => eggGameService.finalize(season.id), 'Đã chốt kết quả.', 'Không chốt được');
                    }
                  }} className="px-3 py-1.5 rounded-lg bg-primary-600 text-white text-sm font-semibold hover:bg-primary-700 disabled:opacity-50">
                    Chốt kết quả
                  </button>
                )}
                {season.finalized_at && (
                  <button disabled={busy} onClick={() => act(() => eggGameService.finalize(season.id, true), 'Đã mở lại — số liệu sẽ được tính lại.', 'Không mở lại được')}
                    className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50">
                    Mở lại kết quả
                  </button>
                )}
              </div>
              <div className="text-xs text-gray-500">Xem lịch / điều chỉnh ngày của 1 nhân viên (bấm vào dòng trên bảng xếp hạng cũng được):</div>
              <EmployeeSearch onPick={setInspect} />
            </section>
          )}

          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start">
            <div className="space-y-5">
              {me?.player ? (
                <>
                  <EggHero player={me.player} config={overview.config} seasonActive={active} />
                  <EggCalendar year={season.year} month={season.month} days={me.days} config={overview.config} today={overview.today} />
                </>
              ) : (
                <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 text-center space-y-2">
                  <div className="text-5xl">🥚</div>
                  <p className="text-sm text-gray-600">{me?.reason || 'Quả trứng của bạn đang được chuẩn bị — quay lại sau ít phút nhé.'}</p>
                </section>
              )}
              <Rules config={overview.config} />
            </div>
            <EggLeaderboard seasonId={season.id} config={overview.config} myCode={me?.employee_code || null}
              isManager={overview.is_manager} refreshKey={refreshKey}
              onPick={(p) => setInspect({ id: p.employee, employee_code: p.employee_code, full_name: p.full_name })} />
          </div>
        </>
      )}

      {showManager && (
        <EggSeasonManager onClose={(changed) => {
          setShowManager(false);
          if (changed) load();
        }} />
      )}
      {inspect && season && overview && (
        <EggPlayerInspector season={season} employee={inspect} config={overview.config} today={overview.today}
          onClose={(changed) => {
            setInspect(null);
            if (changed) load();
          }} />
      )}
    </div>
  );
};

export default EggGame;
