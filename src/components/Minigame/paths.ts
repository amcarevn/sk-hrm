/** Đường dẫn trang Minigame (tách riêng để trang của từng game dùng được mà không import danh sách game). */
export const MINIGAME_HOME = '/dashboard/minigame';

export const minigamePath = (slug: string) => `${MINIGAME_HOME}/${slug}`;
