import React from 'react';
import { Music2, Volume2, VolumeX } from 'lucide-react';

interface AudioControlsProps {
  bgmMuted: boolean;
  voiceMuted: boolean;
  onToggleBgm: () => void;
  onToggleVoice: () => void;
  compactOnMobile?: boolean;
}

export const AudioControls: React.FC<AudioControlsProps> = ({
  bgmMuted,
  voiceMuted,
  onToggleBgm,
  onToggleVoice,
  compactOnMobile = false,
}) => {
  const baseClass = compactOnMobile
    ? 'washi-btn !min-h-[48px] !min-w-[48px] !px-1.5 sm:!px-2.5 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 leading-none shrink-0'
    : 'washi-btn !min-h-[48px] !min-w-[48px] !px-2.5 inline-flex items-center justify-center gap-1.5 shrink-0';

  const labelClass = compactOnMobile
    ? 'text-[10px] sm:text-xs font-extrabold whitespace-nowrap'
    : 'text-xs font-extrabold whitespace-nowrap';

  return (
    <div className="inline-flex items-center gap-1.5 shrink-0" role="group" aria-label="聲音開關">
      <button
        type="button"
        id="toggle-bgm"
        onClick={onToggleBgm}
        aria-pressed={!bgmMuted}
        aria-label={bgmMuted ? '開啟背景音樂' : '關閉背景音樂'}
        title={bgmMuted ? '開啟背景音樂' : '關閉背景音樂'}
        className={`${baseClass} ${bgmMuted ? 'opacity-80' : 'washi-btn-soft-active'}`}
      >
        <span className="relative inline-flex items-center justify-center">
          <Music2 className="w-4 h-4" strokeWidth={2.4} />
          {bgmMuted && (
            <span
              aria-hidden="true"
              className="absolute w-[18px] h-[2px] bg-[#7C5E4B] rotate-45 rounded-full"
            />
          )}
        </span>
        <span className={labelClass}>音樂</span>
      </button>

      <button
        type="button"
        id="toggle-voice"
        onClick={onToggleVoice}
        aria-pressed={!voiceMuted}
        aria-label={voiceMuted ? '開啟人聲導讀' : '關閉人聲導讀'}
        title={voiceMuted ? '開啟人聲導讀' : '關閉人聲導讀'}
        className={`${baseClass} ${voiceMuted ? 'opacity-80' : 'washi-btn-soft-active'}`}
      >
        {voiceMuted ? (
          <VolumeX className="w-4 h-4" strokeWidth={2.4} />
        ) : (
          <Volume2 className="w-4 h-4" strokeWidth={2.4} />
        )}
        <span className={labelClass}>人聲</span>
      </button>
    </div>
  );
};
