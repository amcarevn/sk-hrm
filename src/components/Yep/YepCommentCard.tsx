import React, { useState } from 'react';
import { ArrowUturnLeftIcon, FaceSmileIcon, PaperAirplaneIcon, TrashIcon } from '@heroicons/react/24/outline';
import { type YepComment, type YepReactionChoice, type YepReply, yepErrorMessage } from '../../services/yep.service';

/**
 * Thẻ bình luận YEP + thả cảm xúc + trả lời (HCNS SK 2026-12-11). Luật ở backend (hrm/yep.py): mỗi người 1 cảm xúc /
 * bình luận (bấm lại cảm xúc đang chọn là gỡ), trả lời cũng ẩn danh bằng biệt danh, chỉ 1 tầng — trả lời một câu
 * trả lời vẫn nằm dưới bình luận gốc (tự chèn "@biệt danh").
 */

export const YEP_LINK_RE = /(https?:\/\/|www\.)\S+/i;

const REPLIES_COLLAPSED = 2;

const when = (iso: string) => new Date(iso).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });

const ClampText: React.FC<{ text: string; limit: number; small?: boolean }> = ({ text, limit, small }) => {
  const [open, setOpen] = useState(false);
  const long = text.length > limit;
  return (
    <>
      <p className={`${small ? 'text-[13px]' : 'text-sm'} text-[color:var(--yep-text)] break-words ${long && !open ? 'line-clamp-3' : ''}`}>{text}</p>
      {long && (
        <button type="button" onClick={() => setOpen(!open)} className="mt-1 text-xs font-semibold text-[color:var(--yep-icon)] hover:underline">
          {open ? 'Thu gọn' : 'Xem thêm'}
        </button>
      )}
    </>
  );
};

const Avatar: React.FC<{ name: string; small?: boolean }> = ({ name, small }) => (
  <div className={`${small ? 'h-6 w-6 text-[11px]' : 'h-8 w-8 text-sm'} shrink-0 rounded-full bg-[#2E7A2E] text-white flex items-center justify-center font-bold`}>
    {name.charAt(0).toUpperCase()}
  </div>
);

/**
 * Hàng thao tác kiểu Facebook: [Cảm xúc] [Trả lời] bên trái — nút cảm xúc hiện luôn cảm xúc mình đã thả; số lượt
 * từng cảm xúc dồn sang phải (bấm vào để thả / gỡ đúng cảm xúc đó).
 */
const ReactionBar: React.FC<{
  target: YepReply;
  choices: YepReactionChoice[];
  canInteract: boolean;
  onReact: (value: string) => void;
  onReply: () => void;
}> = ({ target, choices, canInteract, onReact, onReply }) => {
  const [picking, setPicking] = useState(false);
  const counts = target.reactions || {}; // backend cũ (chưa có cảm xúc) không trả trường này
  const used = choices.filter((ch) => (counts[ch.value] || 0) > 0);
  const mine = choices.find((ch) => ch.value === target.my_reaction);
  const pick = (value: string) => {
    setPicking(false);
    onReact(value);
  };
  if (!canInteract && !used.length) return null;
  const chip = 'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums whitespace-nowrap transition';
  const action = `${chip} px-1.5 text-[color:var(--yep-muted)] hover:text-[color:var(--yep-icon)]`;
  return (
    <div className="mt-2">
      <div className="flex flex-wrap items-center gap-x-1 gap-y-1.5">
        {canInteract && (
          <>
            <button type="button" onClick={() => setPicking(!picking)} aria-expanded={picking}
              title={mine ? `Bạn đã thả "${mine.label}" — bấm để đổi / gỡ` : 'Thả cảm xúc'}
              className={`${action} -ml-1.5 ${mine || picking ? '!text-[color:var(--yep-icon)]' : ''}`}>
              {mine ? <span className="text-sm leading-none">{mine.emoji}</span> : <FaceSmileIcon className="h-4 w-4" />}
              {mine ? mine.label : 'Cảm xúc'}
            </button>
            <button type="button" onClick={onReply} className={action}>
              <ArrowUturnLeftIcon className="h-3.5 w-3.5" /> Trả lời
            </button>
          </>
        )}
        {used.length > 0 && (
          <div className={`flex flex-wrap gap-1 ${canInteract ? 'ml-auto' : ''}`}>
            {used.map((ch) => {
              const isMine = target.my_reaction === ch.value;
              const look = `${chip} bg-[var(--yep-field)] ${isMine
                ? 'ring-2 ring-[color:var(--yep-icon)] text-[color:var(--yep-strong)]'
                : 'ring-1 ring-[color:var(--yep-line)] text-[color:var(--yep-text)]'}`;
              return canInteract ? (
                <button key={ch.value} type="button" title={isMine ? `Gỡ "${ch.label}"` : ch.label} onClick={() => pick(ch.value)}
                  className={`${look} hover:brightness-95`}>
                  <span className="text-sm leading-none">{ch.emoji}</span>{counts[ch.value]}
                </button>
              ) : (
                <span key={ch.value} title={ch.label} className={look}>
                  <span className="text-sm leading-none">{ch.emoji}</span>{counts[ch.value]}
                </span>
              );
            })}
          </div>
        )}
      </div>
      {picking && (
        <div role="group" aria-label="Chọn cảm xúc"
          className="mt-1.5 inline-flex flex-wrap gap-0.5 rounded-full bg-[var(--yep-field)] px-1.5 py-1 shadow-md ring-1 ring-[color:var(--yep-line)]">
          {choices.map((ch) => (
            <button key={ch.value} type="button" title={target.my_reaction === ch.value ? `Gỡ "${ch.label}"` : ch.label}
              onClick={() => pick(ch.value)}
              className={`h-8 w-8 rounded-full text-lg leading-none transition hover:scale-125 ${target.my_reaction === ch.value ? 'bg-[var(--yep-panel)] ring-2 ring-[color:var(--yep-icon)]' : ''}`}>
              {ch.emoji}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

interface Props {
  c: YepComment;
  choices: YepReactionChoice[];
  /** Admin / HCNS: xoá bình luận / câu trả lời. */
  canDelete: boolean;
  /** Nhân viên đang làm việc: thả cảm xúc, trả lời (như gửi chia sẻ). */
  canInteract: boolean;
  /** Biệt danh dùng chung với ô gửi chia sẻ. */
  nickname: string;
  onNickname: (v: string) => void;
  nicknameMax: number;
  commentMax: number;
  onDelete: (target: YepReply, replyCount: number) => void;
  /** Thả / đổi / gỡ — Yep.tsx tự quyết gỡ khi bấm lại cảm xúc đang chọn. Lỗi thì reject để thẻ báo. */
  onReact: (target: YepReply, value: string) => Promise<void>;
  onReply: (parentId: number, text: string) => Promise<void>;
}

const YepCommentCard: React.FC<Props> = ({
  c, choices, canDelete, canInteract, nickname, onNickname, nicknameMax, commentMax, onDelete, onReact, onReply,
}) => {
  const [showAll, setShowAll] = useState(false);
  const [replying, setReplying] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const react = (target: YepReply) => (value: string) => {
    setError(null);
    onReact(target, value).catch((err) => setError(yepErrorMessage(err, 'Không thả được cảm xúc')));
  };
  const startReply = (mention?: string) => {
    setReplying(true);
    setError(null);
    if (mention && !text.trim()) setText(`@${mention} `);
  };
  const hasLink = YEP_LINK_RE.test(text) || YEP_LINK_RE.test(nickname);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (hasLink || busy) return;
    setBusy(true);
    setError(null);
    try {
      await onReply(c.id, text);
      setText('');
      setReplying(false);
    } catch (err) {
      setError(yepErrorMessage(err, 'Không gửi được câu trả lời'));
    } finally {
      setBusy(false);
    }
  };

  const all = c.replies || [];
  const hidden = showAll ? 0 : Math.max(0, all.length - REPLIES_COLLAPSED);
  const replies = all.slice(hidden);
  const field = 'w-full px-2.5 py-1.5 border border-[color:var(--yep-line)] rounded-lg text-[13px] bg-[var(--yep-field)] text-[color:var(--yep-strong)] placeholder:text-[color:var(--yep-muted)] focus:outline-none focus:ring-2 focus:ring-[#2E7A2E]';

  return (
    <div className="rounded-2xl bg-[var(--yep-panel)] p-4">
      <div className="flex items-center gap-2 mb-2">
        <Avatar name={c.nickname} />
        <div className="flex-1 min-w-0">
          <div className="text-sm font-bold text-[color:var(--yep-strong)] truncate">{c.nickname}</div>
          <div className="text-[11px] text-[color:var(--yep-muted)]">{when(c.created_at)}</div>
        </div>
        {canDelete && (
          <button type="button" title="Xoá chia sẻ" onClick={() => onDelete(c, all.length)} className="p-1.5 rounded-lg hover:bg-red-500/10">
            <TrashIcon className="h-4 w-4 text-red-500" />
          </button>
        )}
      </div>
      <ClampText text={c.comment} limit={150} />
      <ReactionBar target={c} choices={choices} canInteract={canInteract} onReact={react(c)} onReply={() => startReply()} />

      {all.length > 0 && (
        <div className="mt-3 space-y-3 border-l-2 border-[color:var(--yep-line)] pl-3">
          {hidden > 0 && (
            <button type="button" onClick={() => setShowAll(true)} className="text-xs font-semibold text-[color:var(--yep-icon)] hover:underline">
              Xem thêm {hidden} câu trả lời
            </button>
          )}
          {replies.map((r) => (
            <div key={r.id}>
              <div className="flex items-center gap-2 mb-1">
                <Avatar name={r.nickname} small />
                <div className="flex-1 min-w-0 leading-tight">
                  <span className="text-[13px] font-bold text-[color:var(--yep-strong)] break-words">{r.nickname}</span>
                  <span className="ml-1.5 text-[11px] text-[color:var(--yep-muted)] whitespace-nowrap">{when(r.created_at)}</span>
                </div>
                {canDelete && (
                  <button type="button" title="Xoá câu trả lời" onClick={() => onDelete(r, 0)} className="p-1 rounded-lg hover:bg-red-500/10">
                    <TrashIcon className="h-3.5 w-3.5 text-red-500" />
                  </button>
                )}
              </div>
              <ClampText text={r.comment} limit={120} small />
              <ReactionBar target={r} choices={choices} canInteract={canInteract} onReact={react(r)} onReply={() => startReply(r.nickname)} />
            </div>
          ))}
        </div>
      )}

      {replying && canInteract && (
        <form onSubmit={submit} className="mt-3 space-y-2">
          <input className={field} value={nickname} maxLength={nicknameMax} required aria-label="Biệt danh"
            onChange={(e) => onNickname(e.target.value)} placeholder="Biệt danh của bạn" />
          <div className="flex gap-2">
            <input className={field} value={text} maxLength={commentMax} required autoFocus aria-label="Câu trả lời"
              onChange={(e) => setText(e.target.value)} placeholder={`Trả lời ${c.nickname}...`} />
            <button type="submit" disabled={busy || hasLink || !text.trim() || !nickname.trim()} title="Gửi trả lời"
              className="shrink-0 h-[34px] w-[34px] rounded-lg bg-gradient-to-br from-[#2E7A2E] to-[#1D4E1D] text-white flex items-center justify-center hover:brightness-110 disabled:opacity-50">
              <PaperAirplaneIcon className="h-4 w-4" />
            </button>
          </div>
          <div className="flex items-center justify-between gap-2">
            {hasLink
              ? <p className="text-xs text-[color:var(--yep-err)]">Trả lời không được chứa đường link.</p>
              : <p className="text-[11px] text-[color:var(--yep-muted)]">Chỉ hiện biệt danh.</p>}
            <button type="button" onClick={() => { setReplying(false); setText(''); setError(null); }}
              className="text-xs font-semibold text-[color:var(--yep-muted)] hover:underline">Huỷ</button>
          </div>
        </form>
      )}
      {error && <p className="mt-2 text-xs text-[color:var(--yep-err)]">{error}</p>}
    </div>
  );
};

export default YepCommentCard;
