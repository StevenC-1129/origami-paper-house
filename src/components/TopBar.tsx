import React from 'react';

interface TopBarProps {
  title?: string;
  leftAction?: React.ReactNode;
  rightExtra?: React.ReactNode;
}

export const TopBar: React.FC<TopBarProps> = ({
  title = '摺摺小紙屋',
  leftAction,
  rightExtra,
}) => {
  return (
    <header className="shrink-0 w-full max-w-[1040px] mx-auto px-3 sm:px-6 h-[58px] flex items-center justify-between gap-2">
      <div className="flex items-center gap-2 min-w-0">
        {leftAction ? (
          leftAction
        ) : (
          <img
            src="/icons/icon_512.svg"
            alt="摺摺小紙屋小狐狸圖示"
            width={30}
            height={30}
            className="w-[30px] h-[30px] rounded-[9px] shrink-0 border border-[#E7D8C0] shadow-[0_2px_6px_rgba(108,70,36,0.16)]"
          />
        )}
        <span className="font-black text-[16.5px] sm:text-lg tracking-[-0.02em] text-[#3B281E] truncate">
          {title}
        </span>
      </div>

      {rightExtra && (
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {rightExtra}
        </div>
      )}
    </header>
  );
};
