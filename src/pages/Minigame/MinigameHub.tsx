import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRightIcon, PuzzlePieceIcon } from '@heroicons/react/24/outline';
import MinigameHeader from '../../components/Minigame/MinigameHeader';
import { MINIGAMES, type MinigameDef, minigamePath } from '../../components/Minigame/games';
import { MINIGAME_STATUS_TEXT, type MinigameStatus, type MinigameSummary } from '../../services/minigame';

/**
 * Trang Minigame (/dashboard/minigame — HCNS SK 2026-12-28): thẻ cho từng game trong components/Minigame/games.ts,
 * mỗi thẻ hiện đợt đang hiển thị + người xem còn lượt không; bấm vào mở trang của game.
 */

const STATUS_CLASS: Record<MinigameStatus, string> = {
  ongoing: 'bg-emerald-100 text-emerald-700',
  upcoming: 'bg-sky-50 text-sky-700',
  ended: 'bg-gray-100 text-gray-600',
  none: 'bg-gray-100 text-gray-500',
};

type SummaryState = MinigameSummary | 'error' | undefined;

const GameCard: React.FC<{ game: MinigameDef; summary: SummaryState }> = ({ game, summary }) => {
  const loading = !!game.loadSummary && summary === undefined;
  const s = summary && summary !== 'error' ? summary : null;
  return (
    <Link to={minigamePath(game.slug)}
      className="group flex flex-col bg-white rounded-2xl border border-gray-100 shadow-sm p-4 sm:p-5 hover:border-primary-300 hover:shadow-md transition">
      <div className="flex items-start gap-3">
        <div className="h-12 w-12 shrink-0 rounded-xl bg-primary-50 flex items-center justify-center text-3xl">{game.emoji}</div>
        <div className="flex-1 min-w-0">
          <h2 className="text-base font-bold text-gray-900 group-hover:text-primary-700">{game.name}</h2>
          <p className="text-sm text-gray-500">{game.tagline}</p>
        </div>
      </div>

      <div className="mt-4 flex-1 rounded-xl bg-gray-50 px-3 py-2.5 min-h-[64px]">
        {loading && (
          <div className="space-y-2 animate-pulse" aria-label="Đang tải">
            <div className="h-3 w-24 rounded bg-gray-200" />
            <div className="h-3 w-40 rounded bg-gray-200" />
          </div>
        )}
        {summary === 'error' && <p className="text-xs text-gray-500">Chưa tải được thông tin đợt — bấm để mở game.</p>}
        {s && (
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className={`text-[10px] font-semibold rounded px-1.5 py-0.5 ${STATUS_CLASS[s.status]}`}>{MINIGAME_STATUS_TEXT[s.status]}</span>
              {s.title && <span className="text-sm font-semibold text-gray-800 truncate">{s.title}</span>}
            </div>
            {s.detail && <p className="text-xs text-gray-600">{s.detail}</p>}
          </div>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between gap-2">
        {s?.badge ? (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> {s.badge}
          </span>
        ) : <span />}
        <span className="inline-flex items-center gap-0.5 text-sm font-semibold text-primary-600">
          {s?.badge ? 'Vào chơi' : 'Xem'} <ChevronRightIcon className="h-4 w-4" />
        </span>
      </div>
    </Link>
  );
};

const MinigameHub: React.FC = () => {
  const [summaries, setSummaries] = useState<Record<string, SummaryState>>({});

  useEffect(() => {
    let alive = true;
    MINIGAMES.forEach((g) => {
      g.loadSummary?.()
        .then((s) => alive && setSummaries((p) => ({ ...p, [g.slug]: s })))
        .catch(() => alive && setSummaries((p) => ({ ...p, [g.slug]: 'error' })));
    });
    return () => { alive = false; };
  }, []);

  return (
    <div className="space-y-5">
      <MinigameHeader icon={<PuzzlePieceIcon className="h-6 w-6" />} title="Minigame"
        subtitle="Trò chơi nội bộ do HCNS tổ chức — chọn một game để chơi và xem bảng xếp hạng." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {MINIGAMES.map((g) => <GameCard key={g.slug} game={g} summary={summaries[g.slug]} />)}
      </div>
    </div>
  );
};

export default MinigameHub;
