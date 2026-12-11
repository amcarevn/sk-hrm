import React, { useMemo } from 'react';
import { CloudIcon } from '@heroicons/react/24/outline';
import type { YepComment, YepReactionChoice } from '../../services/yep.service';

/**
 * Word cloud từ các chia sẻ (chuyển từ generateWordCloud/renderWordCloud của repo yep): mỗi câu là 1 "viên"
 * trong khung flex-wrap nên không chồng nhau. Từ 2026-12-11 (HCNS SK): chia sẻ được thả cảm xúc nhiều hơn thì to
 * hơn và nằm giữa (câu giống hệt nhau gộp lại, cộng dồn cảm xúc); chưa ai thả thì nhỏ nhất.
 */

// Bảng màu SK: xanh thương hiệu, xanh ngọc, vàng đất (đủ đậm để đọc trên nền nhạt)
const COLORS = ['#2E7A2E', '#4C8925', '#1D4E1D', '#2F8F6B', '#B7791F', '#5A7D1E', '#266426', '#A86B12'];

/** Băm đơn giản để mỗi câu luôn giữ cùng màu / cỡ giữa các lần tải trang */
const hash = (text: string) => {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
};

const reactionTotal = (c: YepComment) => Object.values(c.reactions || {}).reduce((sum, n) => sum + n, 0);

const YepWordCloud: React.FC<{ comments: YepComment[]; reactions?: YepReactionChoice[] }> = ({ comments, reactions = [] }) => {
  const { chips, total, totalReactions, top } = useMemo(() => {
    // Gộp câu giống hệt nhau, cộng dồn số lượt từng cảm xúc
    const groups = new Map<string, { frequency: number; byReaction: Record<string, number> }>();
    comments.forEach((c) => {
      const text = c.comment.trim().replace(/\s+/g, ' ');
      if (!text) return;
      const g = groups.get(text) || { frequency: 0, byReaction: {} };
      g.frequency += 1;
      Object.entries(c.reactions || {}).forEach(([k, n]) => { g.byReaction[k] = (g.byReaction[k] || 0) + n; });
      groups.set(text, g);
    });
    const entries = [...groups.entries()].map(([text, g]) => {
      const counts = Object.entries(g.byReaction).sort((a, b) => b[1] - a[1]);
      return { text, frequency: g.frequency, reactions: counts.reduce((sum, [, n]) => sum + n, 0), mainReaction: counts[0]?.[0] };
    });
    const limit = typeof window !== 'undefined' && window.innerWidth < 768 ? 20 : 40;
    entries.sort((a, b) => b.reactions - a.reactions || b.frequency - a.frequency);
    const shown = entries.slice(0, limit);
    const maxR = Math.max(0, ...shown.map((e) => e.reactions));
    const sized = shown.map((e) => {
      const h = hash(e.text);
      // Chưa ai thả: cỡ 1 (câu ngắn cỡ 2); có cảm xúc: 2..5 theo tỉ lệ so với câu được thả nhiều nhất
      const size = e.reactions > 0
        ? 2 + Math.round((e.reactions / maxR) * 3)
        : (e.text.length > 40 ? 1 : 2);
      return { ...e, size: Math.min(5, size), color: COLORS[h % COLORS.length] };
    });
    // Câu to nhất ở giữa, nhỏ dần ra hai bên
    sized.sort((a, b) => b.size - a.size || b.reactions - a.reactions);
    const ordered: typeof sized = [];
    sized.forEach((c, i) => (i % 2 === 0 ? ordered.push(c) : ordered.unshift(c)));
    return {
      chips: ordered,
      total: comments.length,
      totalReactions: comments.reduce((sum, c) => sum + reactionTotal(c), 0),
      top: entries[0]?.reactions ? entries[0].text : '---',
    };
  }, [comments]);
  const emojiOf = (value?: string) => reactions.find((r) => r.value === value)?.emoji || '';

  return (
    <div className="space-y-3">
      <p className="text-sm text-[color:var(--yep-muted)]">
        Những chia sẻ của mọi người trong năm qua. Chia sẻ được thả cảm xúc nhiều hơn sẽ to hơn và nằm ở giữa.
      </p>
      <div className="yep-wc-canvas">
        {chips.length === 0 ? (
          <div className="text-sm text-[color:var(--yep-muted)] flex flex-col items-center gap-2">
            <CloudIcon className="h-10 w-10" /> Chưa có chia sẻ để tạo word cloud
          </div>
        ) : chips.map((c, i) => (
          <span key={c.text}
            title={[c.reactions ? `${c.reactions} lượt cảm xúc` : 'Chưa có cảm xúc', c.frequency > 1 ? `${c.frequency} người cùng chia sẻ` : '']
              .filter(Boolean).join(' · ')}
            className={`yep-wc-chip yep-wc-${c.size}`}
            style={{ '--chip-color': c.color, '--delay': `${Math.min(i * 0.03, 0.9)}s` } as React.CSSProperties}>
            {c.text}
            {c.reactions > 0 && <span className="yep-wc-count">{emojiOf(c.mainReaction)}{c.reactions}</span>}
          </span>
        ))}
      </div>
      <div className="grid gap-2 sm:grid-cols-3 text-sm">
        <div className="rounded-xl bg-[var(--yep-raised)] ring-1 ring-[color:var(--yep-line)] px-3 py-2">Tổng chia sẻ: <b>{total}</b></div>
        <div className="rounded-xl bg-[var(--yep-raised)] ring-1 ring-[color:var(--yep-line)] px-3 py-2 truncate" title={top}>Nổi bật nhất: <b>{top}</b></div>
        <div className="rounded-xl bg-[var(--yep-raised)] ring-1 ring-[color:var(--yep-line)] px-3 py-2">Lượt cảm xúc: <b>{totalReactions}</b></div>
      </div>
    </div>
  );
};

export default YepWordCloud;
