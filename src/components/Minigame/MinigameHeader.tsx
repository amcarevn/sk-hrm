import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeftIcon } from '@heroicons/react/24/outline';
import { MINIGAME_HOME } from './paths';

/** Đầu trang dùng chung cho trang Minigame và trang từng game: nút về trang chung, biểu tượng, tiêu đề, nút thao tác. */

interface Props {
  title: string;
  subtitle?: React.ReactNode;
  /** Emoji hoặc icon trong ô vuông bên trái. */
  icon: React.ReactNode;
  /** Nút / ô chọn bên phải (chọn đợt, quản lý đợt...). */
  actions?: React.ReactNode;
  /** Hiện "‹ Minigame" để quay về trang chung (trang của từng game). */
  backToHub?: boolean;
}

const MinigameHeader: React.FC<Props> = ({ title, subtitle, icon, actions, backToHub }) => (
  <div className="space-y-2">
    {backToHub && (
      <Link to={MINIGAME_HOME} className="inline-flex items-center gap-0.5 text-xs font-semibold text-gray-500 hover:text-primary-600">
        <ChevronLeftIcon className="h-4 w-4" /> Minigame
      </Link>
    )}
    <div className="flex flex-wrap items-center gap-3">
      <div className="h-10 w-10 shrink-0 bg-primary-100 text-primary-600 rounded-xl flex items-center justify-center text-2xl">
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <h1 className="text-xl font-bold text-gray-900">{title}</h1>
        {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
      </div>
      {/* Điện thoại: nút / ô chọn xuống hàng riêng để tiêu đề không bị ép thành cột hẹp */}
      {actions && <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">{actions}</div>}
    </div>
  </div>
);

export default MinigameHeader;
