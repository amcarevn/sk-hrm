import React from 'react';
import type { EggConfig, EggPlayer } from '../../../services/eggGame.service';

/** Quả trứng của người chơi: hình theo cấp (0–2 là trứng, 3–5 đã nở), thanh tiến độ tới cấp sau, chuỗi + chăn ấm. */

const EGG_PALETTE = [
  { shell: ['#fffaf0', '#f3e3c3'], glow: 'rgba(0,0,0,0)' },           // Trứng mới
  { shell: ['#fff3e0', '#ffcc80'], glow: 'rgba(255,167,38,0.45)' },   // Trứng ấm
  { shell: ['#fff8e1', '#ffd54f'], glow: 'rgba(255,193,7,0.5)' },     // Trứng nứt
];

const EggShape: React.FC<{ level: number }> = ({ level }) => {
  const p = EGG_PALETTE[Math.min(level, 2)];
  const id = `egg-grad-${level}`;
  return (
    <svg viewBox="0 0 120 150" className="h-36 w-28 drop-shadow-md" aria-hidden>
      <defs>
        <radialGradient id={id} cx="38%" cy="32%" r="75%">
          <stop offset="0%" stopColor={p.shell[0]} />
          <stop offset="100%" stopColor={p.shell[1]} />
        </radialGradient>
      </defs>
      <path d="M60 6 C 92 6 114 62 114 94 C 114 126 90 146 60 146 C 30 146 6 126 6 94 C 6 62 28 6 60 6 Z"
        fill={`url(#${id})`} stroke="#e0c9a0" strokeWidth="2" />
      <ellipse cx="42" cy="42" rx="10" ry="16" fill="white" opacity="0.55" />
      {level >= 1 && (
        <g fill="#f5a623" opacity="0.5">
          <circle cx="78" cy="96" r="5" /><circle cx="50" cy="112" r="4" /><circle cx="84" cy="66" r="3" />
        </g>
      )}
      {level === 2 && (
        <path d="M22 86 L36 78 L46 90 L58 76 L70 92 L82 80 L96 90" fill="none" stroke="#8d6e63" strokeWidth="3"
          strokeLinejoin="round" strokeLinecap="round" />
      )}
    </svg>
  );
};

const EggHero: React.FC<{ player: EggPlayer; config: EggConfig; seasonActive: boolean }> = ({ player, config, seasonActive }) => {
  const lv = player.level;
  const glow = EGG_PALETTE[Math.min(lv.level, 2)].glow;
  const span = lv.next_threshold != null ? lv.next_threshold - lv.threshold : 0;
  const pct = lv.next_threshold != null && span > 0 ? Math.min(100, Math.round(((player.seeds - lv.threshold) / span) * 100)) : 100;
  const nextSeeds = config.seeds_by_streak[Math.min(player.streak, config.seeds_by_streak.length - 1)];

  return (
    <section className="rounded-2xl bg-gradient-to-br from-amber-50 via-white to-orange-50 border border-amber-100 shadow-sm p-4 sm:p-5">
      <style>{`@keyframes egg-wobble{0%,100%{transform:rotate(0)}20%{transform:rotate(-4deg)}40%{transform:rotate(3deg)}60%{transform:rotate(-2deg)}80%{transform:rotate(1deg)}}
        .egg-wobble{animation:egg-wobble 2.8s ease-in-out infinite;transform-origin:50% 90%}
        @media (prefers-reduced-motion: reduce){.egg-wobble{animation:none}}`}</style>
      <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-6">
        <div className="relative flex h-44 w-44 shrink-0 items-center justify-center rounded-full"
          style={{ background: `radial-gradient(circle, ${lv.level >= 3 ? 'rgba(255,214,0,0.35)' : glow} 0%, rgba(255,255,255,0) 70%)` }}>
          <div className={seasonActive ? 'egg-wobble' : ''}>
            {lv.level <= 2 ? <EggShape level={lv.level} /> : <span className="text-8xl leading-none select-none">{lv.emoji}</span>}
          </div>
          {player.golden && <span className="absolute -top-1 right-2 text-3xl" title="Trứng vàng: chưa bỏ lỡ bữa nào">🏅</span>}
        </div>

        <div className="flex-1 w-full space-y-3">
          <div className="text-center sm:text-left">
            <div className="text-xs font-semibold uppercase tracking-wide text-amber-700">Cấp {lv.level} · {lv.emoji} {lv.name}</div>
            <div className="text-3xl font-extrabold text-gray-900 tabular-nums">{player.seeds} <span className="text-base font-semibold text-gray-500">hạt</span></div>
            {player.rank != null && (
              <div className="text-sm text-gray-600">Hạng <b>{player.rank}</b>{player.tied ? ' (đồng hạng)' : ''}</div>
            )}
          </div>

          <div>
            <div className="h-3 rounded-full bg-amber-100 overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <div className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all" style={{ width: `${pct}%` }} />
            </div>
            <div className="mt-1 text-xs text-gray-600">
              {lv.next_threshold != null
                ? <>Còn <b>{lv.next_threshold - player.seeds}</b> hạt nữa lên {lv.next_emoji} {lv.next_name}</>
                : 'Đã đạt cấp cao nhất — giữ chuỗi để giữ vững hạng!'}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-white border border-amber-100 px-2 py-2">
              <div className="text-lg font-bold text-gray-900 tabular-nums">🔥 {player.streak}</div>
              <div className="text-[11px] text-gray-500">Chuỗi hiện tại</div>
            </div>
            <div className="rounded-xl bg-white border border-amber-100 px-2 py-2">
              <div className="text-lg font-bold text-gray-900 tabular-nums">🍚 {player.fed_days}</div>
              <div className="text-[11px] text-gray-500">Ngày được ăn</div>
            </div>
            <div className="rounded-xl bg-white border border-amber-100 px-2 py-2">
              <div className="text-lg font-bold text-gray-900">{player.blankets ? '🧣 Có' : '—'}</div>
              <div className="text-[11px] text-gray-500">Chăn ấm</div>
            </div>
          </div>

          {seasonActive && (
            <p className="text-xs text-gray-500">
              Đúng giờ ngày có ca tới sẽ được <b>+{nextSeeds} hạt</b>
              {player.blankets ? '. Chăn ấm sẽ tự đỡ lần bỏ đói tiếp theo.' : `. Giữ chuỗi ${config.blanket_every} ngày để nhận Chăn ấm.`}
            </p>
          )}
          {!!player.broken_count && (
            <p className="text-xs text-rose-600">Trứng đã hỏng {player.broken_count} lần trong tháng — vẫn chơi tiếp nhưng không xét giải Top.</p>
          )}
        </div>
      </div>
    </section>
  );
};

export default EggHero;
