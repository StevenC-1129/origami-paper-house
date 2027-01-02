import React, { useRef, useState } from 'react';
import { Camera, Star, Trash2 } from 'lucide-react';
import {
  ORIGAMI_MODELS,
  OrigamiModelId,
} from '../data/origamiCatalog';
import { ACTIVE_EDITION, ACTIVE_MODEL_ORDER } from '../data/catalogEdition';
import { TopBar } from '../components/TopBar';
import { AudioControls } from '../components/AudioControls';
import { BottomNav, NavTab } from '../components/BottomNav';

export interface GalleryPhoto {
  id: string;
  modelId: OrigamiModelId;
  title: string;
  dataUrl: string;
  at: number;
}

interface GalleryScreenProps {
  watchedModels: OrigamiModelId[];
  photographedModels: OrigamiModelId[];
  photos: GalleryPhoto[];
  onAddPhoto: (photo: GalleryPhoto) => void;
  onDeletePhoto: (id: string) => void;
  totalStars: number;
  defaultModelId?: OrigamiModelId;
  bgmMuted: boolean;
  voiceMuted: boolean;
  onToggleBgm: () => void;
  onToggleVoice: () => void;
  onStartModel: (modelId: OrigamiModelId) => void;
  onNavigateTab: (tab: NavTab) => void;
}

async function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.76));
      };
      img.onerror = () => reject(new Error('image decode failed'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('file read failed'));
    reader.readAsDataURL(file);
  });
}

export const GalleryScreen: React.FC<GalleryScreenProps> = ({
  watchedModels,
  photographedModels,
  photos,
  onAddPhoto,
  onDeletePhoto,
  totalStars,
  defaultModelId = ACTIVE_MODEL_ORDER[0],
  bgmMuted,
  voiceMuted,
  onToggleBgm,
  onToggleVoice,
  onStartModel,
  onNavigateTab,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedModel, setSelectedModel] = useState<OrigamiModelId>(defaultModelId);
  const [showOnlyEarned, setShowOnlyEarned] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const badgeModels = showOnlyEarned
    ? ACTIVE_MODEL_ORDER.filter(
        (id) => watchedModels.includes(id) || photographedModels.includes(id)
      )
    : ACTIVE_MODEL_ORDER;

  const groupedIds = {
    easy: ACTIVE_MODEL_ORDER.filter((id) => ORIGAMI_MODELS[id].difficulty === 'easy'),
    medium: ACTIVE_MODEL_ORDER.filter((id) => ORIGAMI_MODELS[id].difficulty === 'medium'),
    hard: ACTIVE_MODEL_ORDER.filter((id) => ORIGAMI_MODELS[id].difficulty === 'hard'),
    modular: ACTIVE_MODEL_ORDER.filter((id) => ORIGAMI_MODELS[id].difficulty === 'modular'),
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const alreadyPhotographed = photographedModels.includes(selectedModel);
      const dataUrl = await compressImage(file);
      onAddPhoto({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        modelId: selectedModel,
        title: ORIGAMI_MODELS[selectedModel].name,
        dataUrl,
        at: Date.now(),
      });
      setUploadNotice(
        alreadyPhotographed
          ? '已收藏進作品櫃 ✨（此作品拍照星星已領取）'
          : '已收藏進作品櫃，獲得拍照星星＋1 ★'
      );
      window.setTimeout(() => setUploadNotice(null), 2600);
    } catch {
      setUploadNotice('這張照片暫時無法讀取，請再試一次。');
    }
  };

  return (
    <div className="app-shell">
      <TopBar
        title={ACTIVE_EDITION === 'archive' ? '我的作品櫃・封存館' : '我的作品櫃'}
        rightExtra={
          <AudioControls
            bgmMuted={bgmMuted}
            voiceMuted={voiceMuted}
            onToggleBgm={onToggleBgm}
            onToggleVoice={onToggleVoice}
          />
        }
      />

      <main className="flex-1 min-h-0 home-scroll-safe w-full max-w-[780px] mx-auto px-[15px] sm:px-6 pt-3 pb-3 flex flex-col gap-3">
        {/* Stars summary banner */}
        <section className="washi-hero-card p-3.5 sm:p-4 flex flex-col gap-2.5">
          <span className="washi-tape" aria-hidden="true" />
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-11 h-11 rounded-[14px] bg-[#FCECE2] border border-[#DD9A74] flex items-center justify-center shrink-0">
                <Star className="w-6 h-6 fill-[#E8A838] text-[#B54A24]" />
              </div>
              <div className="min-w-0">
                <div className="font-black text-base text-[#3B281E]">
                  已收集 {totalStars} 顆星星貼紙
                </div>
                <div className="text-[11px] sm:text-xs font-bold text-[#7C5E4B] tabular-nums">
                  看完教學 {watchedModels.length}/{ACTIVE_MODEL_ORDER.length}（+1★）・拍照收藏 {photographedModels.length}/{ACTIVE_MODEL_ORDER.length}（+1★）
                </div>
              </div>
            </div>
            <div className="inline-flex gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setShowOnlyEarned(false)}
                className={`washi-chip whitespace-nowrap ${
                  !showOnlyEarned ? 'is-active' : ''
                }`}
              >
                全部 ({ACTIVE_MODEL_ORDER.length})
              </button>
              <button
                type="button"
                onClick={() => setShowOnlyEarned(true)}
                className={`washi-chip whitespace-nowrap ${
                  showOnlyEarned ? 'is-active' : ''
                }`}
              >
                已收集
              </button>
            </div>
          </div>

          <div
            className="flex flex-nowrap overflow-x-auto gap-1.5 pb-0.5 chips-scroll"
            aria-label="作品收集狀態"
          >
            {badgeModels.length === 0 ? (
              <div className="text-xs font-bold text-[#7C5E4B] py-2">
                還沒有獲得星星的作品，先挑一件開始摺摺看吧 ✨
              </div>
            ) : (
              badgeModels.map((id) => {
                const watched = watchedModels.includes(id);
                const photographed = photographedModels.includes(id);
                const earnedCount = (watched ? 1 : 0) + (photographed ? 1 : 0);
                const starText = earnedCount === 2 ? '★★' : earnedCount === 1 ? '★☆' : '☆☆';
                const statusLabel = `${ORIGAMI_MODELS[id].name}：${watched ? '已看完教學' : '未看完教學'}、${photographed ? '已拍照收藏' : '未拍照收藏'}`;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-label={statusLabel}
                    onClick={() => onStartModel(id)}
                    className={`px-3 min-h-[48px] shrink-0 rounded-full text-xs font-extrabold border transition-colors whitespace-nowrap ${
                      earnedCount === 2
                        ? 'bg-[#FFFDF7] border-[#E8A838] text-[#7C3F21]'
                        : earnedCount === 1
                        ? 'bg-[#FFF8EC] border-[#DFB775] text-[#7C4E1B]'
                        : 'bg-[#FAF4E8] border-[#E7D8C0] text-[#7C5E4B]'
                    }`}
                  >
                    {starText} {ORIGAMI_MODELS[id].shortName}
                  </button>
                );
              })
            )}
          </div>
        </section>

        {/* Photo Upload Action */}
        <section className="washi-card p-3.5 flex flex-col gap-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <label
              htmlFor="gallery-model-select"
              className="text-xs font-black text-[#7C5E4B] shrink-0"
            >
              作品標籤：
            </label>
            <select
              id="gallery-model-select"
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value as OrigamiModelId)}
              className="flex-1 min-w-0 min-h-[48px] px-3 rounded-[12px] bg-[#FFF8EC] border-[1.5px] border-[#DFCBB0] text-[13px] font-black text-[#3B281E] focus:outline-none focus:border-[#E06D43]"
            >
              <optgroup label={`簡單（${groupedIds.easy.length}）`}>
                {groupedIds.easy.map((id) => (
                  <option key={id} value={id}>
                    {ORIGAMI_MODELS[id].name}（{ORIGAMI_MODELS[id].totalSteps} 步）
                  </option>
                ))}
              </optgroup>
              <optgroup label={`進階（${groupedIds.medium.length}）`}>
                {groupedIds.medium.map((id) => (
                  <option key={id} value={id}>
                    {ORIGAMI_MODELS[id].name}（{ORIGAMI_MODELS[id].totalSteps} 步）
                  </option>
                ))}
              </optgroup>
              <optgroup label={`挑戰（${groupedIds.hard.length}）`}>
                {groupedIds.hard.map((id) => (
                  <option key={id} value={id}>
                    {ORIGAMI_MODELS[id].name}（{ORIGAMI_MODELS[id].totalSteps} 步）
                  </option>
                ))}
              </optgroup>
              <optgroup label={`多張組合（${groupedIds.modular.length}）`}>
                {groupedIds.modular.map((id) => (
                  <option key={id} value={id}>
                    {ORIGAMI_MODELS[id].name}（{ORIGAMI_MODELS[id].sheetCount} 張・{ORIGAMI_MODELS[id].totalSteps} 步）
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFileChange}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="washi-cta text-sm w-full sm:w-auto sm:self-end shrink-0"
          >
            <Camera className="w-4 h-4" />
            <span>幫作品拍張照</span>
          </button>
        </section>

        {uploadNotice && <div className="washi-tip-bar">{uploadNotice}</div>}

        {/* Photo Grid or Friendly Empty State */}
        {photos.length === 0 ? (
          <section className="washi-card washi-card--dogear p-6 flex flex-col items-center justify-center text-center gap-2.5 flex-1">
            <img
              src="/icons/hero_fox_step.svg"
              alt="小狐狸插圖"
              width={96}
              height={96}
              className="w-24 h-24 rounded-2xl shadow-[0_4px_10px_rgba(120,82,48,0.12)]"
            />
            <div className="font-black text-base text-[#3B281E]">
              摺好第一件作品，來幫它拍張紀念照吧 ✨
            </div>
            <p className="text-xs font-bold text-[#7C5E4B] max-w-[280px] leading-snug m-0">
              照片只會安心保存在這台裝置中，不會上傳到網路，隨時都能打開欣賞。
            </p>
          </section>
        ) : (
          <section className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {photos.map((photo) => (
              <article key={photo.id} className="washi-card overflow-hidden flex flex-col">
                <img
                  src={photo.dataUrl}
                  alt={photo.title}
                  className="w-full aspect-square object-cover bg-[#FBF0DD]"
                />
                <div className="p-2 flex items-center justify-between gap-1">
                  <div className="min-w-0">
                    <div className="font-black text-xs text-[#3B281E] truncate">
                      ★ {photo.title}
                    </div>
                    <div className="text-[10px] font-bold text-[#7C5E4B]">
                      {new Date(photo.at).toLocaleDateString('zh-TW')}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="刪除這張照片"
                    onClick={() => onDeletePhoto(photo.id)}
                    className="w-12 h-12 inline-flex items-center justify-center rounded-xl text-[#A6421F] hover:bg-[#FBE6D8] shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </article>
            ))}
          </section>
        )}
      </main>

      <BottomNav
        activeTab="gallery"
        onSelect={onNavigateTab}
        totalStars={totalStars}
      />
    </div>
  );
};
