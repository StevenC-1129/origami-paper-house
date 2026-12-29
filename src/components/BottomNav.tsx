import React from 'react';
import { BookOpen, Home, Image as ImageIcon } from 'lucide-react';

export type NavTab = 'library' | 'classroom' | 'gallery';

interface BottomNavProps {
  activeTab: NavTab;
  onSelect: (tab: NavTab) => void;
  totalStars?: number;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; Icon: React.FC<{ className?: string }> }> = [
  { id: 'library', label: '作品庫', Icon: Home },
  { id: 'classroom', label: '折法教室', Icon: BookOpen },
  { id: 'gallery', label: '作品櫃', Icon: ImageIcon },
];

export const BottomNav: React.FC<BottomNavProps> = ({
  activeTab,
  onSelect,
  totalStars = 0,
}) => {
  return (
    <nav className="washi-bottom-nav max-w-[640px] w-[calc(100%-24px)] mx-auto" aria-label="主要導覽">
      {NAV_ITEMS.map(({ id, label, Icon }) => {
        const isActive = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            className={isActive ? 'active' : undefined}
            aria-current={isActive ? 'page' : undefined}
            onClick={() => onSelect(id)}
          >
            <div className="relative inline-flex items-center justify-center">
              <Icon className="w-[19px] h-[19px]" />
              {id === 'gallery' && totalStars > 0 && (
                <span
                  aria-label={`已獲得 ${totalStars} 顆星星`}
                  className="absolute -top-1.5 -right-3.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#E8A838] text-[#3B281E] text-[9px] font-black leading-[16px] text-center tabular-nums"
                >
                  {totalStars}
                </span>
              )}
            </div>
            <span>{label}</span>
          </button>
        );
      })}
    </nav>
  );
};
