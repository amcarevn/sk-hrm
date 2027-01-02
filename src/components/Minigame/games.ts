import type { ComponentType } from 'react';
import EggGame from '../../pages/Minigame/EggGame';
import FlipFlash from '../../pages/Minigame/FlipFlash';
import { eggGameService } from '../../services/eggGame.service';
import { flipFlashService } from '../../services/flipFlash.service';
import type { MinigameSummary } from '../../services/minigame';

export { MINIGAME_HOME, minigamePath } from './paths';

/**
 * Danh sách minigame (HCNS SK 2026-12-28: trang Minigame chung, mỗi game 1 trang con).
 * Thêm game mới: viết trang (nhận prop `game`) + service của game, rồi thêm 1 dòng ở MINIGAMES —
 * menu, trang chung, đường dẫn /dashboard/minigame/<slug> và quyền truy cập tự có.
 */

export interface MinigameDef {
  /** Đường dẫn của game: /dashboard/minigame/<slug>. */
  slug: string;
  name: string;
  /** 1 câu giới thiệu trên thẻ ở trang chung. Luật chi tiết do backend trả, trang của game tự hiện. */
  tagline: string;
  emoji: string;
  /** Trang của game; nhận lại chính `game` để dựng tiêu đề / nút quay về trang chung. */
  Page: ComponentType<{ game: MinigameDef }>;
  /** Tóm tắt đợt đang hiển thị + lượt của người xem cho thẻ ở trang chung. */
  loadSummary?: () => Promise<MinigameSummary>;
}

export const MINIGAMES: MinigameDef[] = [
  {
    slug: 'flip-flash',
    name: 'Flip Flash – Memory Challenge',
    tagline: 'Lật thẻ tìm cặp nhanh nhất — thi theo tuần, vào chung kết tranh ngôi Vô địch.',
    emoji: '🃏',
    Page: FlipFlash,
    loadSummary: () => flipFlashService.summary(),
  },
  {
    slug: 'trung-oi-no-di',
    name: 'Trứng ơi, nở đi!',
    tagline: 'Đi làm đúng giờ để cho trứng ăn — giữ chuỗi, nuôi trứng qua 5 cấp, đua top cả tháng.',
    emoji: '🥚',
    Page: EggGame,
    loadSummary: () => eggGameService.summary(),
  },
];

export const findMinigame = (slug?: string) => MINIGAMES.find((g) => g.slug === slug);
