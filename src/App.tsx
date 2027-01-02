import React, { useCallback, useEffect, useState } from 'react';
import { RotateCw } from 'lucide-react';
import {
  OrigamiModelId,
  PLAN_A_WASHI_COLORS,
} from './data/origamiCatalog';
import {
  ACTIVE_EDITION,
  ACTIVE_MODEL_ORDER,
  isActiveModelId,
} from './data/catalogEdition';
import { origamiBgm } from './utils/bgm';
import { setSpeechDuckHandler, stopSpeech } from './utils/speech';
import { NavTab } from './components/BottomNav';
import { HomeScreen } from './screens/HomeScreen';
import { FoldClassroomScreen } from './screens/FoldClassroomScreen';
import { GalleryPhoto, GalleryScreen } from './screens/GalleryScreen';
import { TutorialPlayer } from './screens/TutorialPlayer';

type RouteState =
  | { kind: 'tab'; tab: NavTab }
  | { kind: 'player'; modelId: OrigamiModelId; stepIdx: number };

const EDITION_SUFFIX = ACTIVE_EDITION === 'archive' ? '_archive' : '';
const STORAGE_COLOR_KEY = 'washi_origami_color_v1';
const STORAGE_WATCHED_KEY = `washi_origami_watched_v2${EDITION_SUFFIX}`;
const STORAGE_PHOTOS_KEY = `washi_origami_photos_v1${EDITION_SUFFIX}`;
const STORAGE_LAST_MODEL_KEY = `washi_origami_last_model_v1${EDITION_SUFFIX}`;
const STORAGE_VOICE_MUTED_KEY = 'washi_origami_voice_muted_v1';

function loadVoiceMuted(): boolean {
  try {
    return window.localStorage.getItem(STORAGE_VOICE_MUTED_KEY) === '1';
  } catch {
    return false;
  }
}

function loadLastModel(): OrigamiModelId | null {
  try {
    const val = window.localStorage.getItem(STORAGE_LAST_MODEL_KEY);
    if (val && isActiveModelId(val)) return val;
  } catch {
    // Ignore storage access errors
  }
  return null;
}

function loadColor(): string {
  try {
    const val = window.localStorage.getItem(STORAGE_COLOR_KEY);
    if (val && /^#[0-9a-fA-F]{6}$/.test(val)) return val;
  } catch {
    // Ignore storage access errors
  }
  return PLAN_A_WASHI_COLORS[0].hex; // Terracotta #E06D43 default
}

function loadWatched(): OrigamiModelId[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_WATCHED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isActiveModelId);
  } catch {
    return [];
  }
}

function loadPhotos(): GalleryPhoto[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_PHOTOS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (p): p is GalleryPhoto =>
          Boolean(p) &&
          typeof p.id === 'string' &&
          isActiveModelId(p.modelId) &&
          typeof p.title === 'string' &&
          typeof p.dataUrl === 'string' &&
          p.dataUrl.startsWith('data:image/') &&
          typeof p.at === 'number'
      )
      .slice(0, 60);
  } catch {
    return [];
  }
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<RouteState>({ kind: 'tab', tab: 'library' });
  const [paperHex, setPaperHex] = useState<string>(loadColor);
  const [watchedModels, setWatchedModels] = useState<OrigamiModelId[]>(loadWatched);
  const [photos, setPhotos] = useState<GalleryPhoto[]>(loadPhotos);
  const [lastSelectedModelId, setLastSelectedModelId] = useState<OrigamiModelId | null>(
    loadLastModel
  );
  const [bgmMuted, setBgmMuted] = useState<boolean>(() => origamiBgm.muted);
  const [voiceMuted, setVoiceMuted] = useState<boolean>(loadVoiceMuted);

  useEffect(() => {
    if (ACTIVE_EDITION === 'archive') {
      document.title = '摺摺小紙屋・封存展示館 — 自創・改編・延伸作品';
    }
  }, []);

  useEffect(() => {
    setSpeechDuckHandler((active) => origamiBgm.duckForTTS(active));
    const detachUnlock = origamiBgm.attachFirstGestureUnlock();
    return () => {
      detachUnlock();
      setSpeechDuckHandler(null);
    };
  }, []);

  const handleToggleBgm = useCallback(() => {
    const nextMuted = origamiBgm.toggleMute();
    setBgmMuted(nextMuted);
  }, []);

  const handleToggleVoice = useCallback(() => {
    setVoiceMuted((prev) => {
      const next = !prev;
      if (next) stopSpeech();
      try {
        window.localStorage.setItem(STORAGE_VOICE_MUTED_KEY, next ? '1' : '0');
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  }, []);

  const handleColorChange = useCallback((hex: string) => {
    setPaperHex(hex);
    try {
      window.localStorage.setItem(STORAGE_COLOR_KEY, hex);
    } catch {
      // Ignore quota errors
    }
  }, []);

  const handleCompleteModel = useCallback((modelId: OrigamiModelId) => {
    setWatchedModels((prev) => {
      if (prev.includes(modelId)) return prev;
      const next = [...prev, modelId];
      try {
        window.localStorage.setItem(STORAGE_WATCHED_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  }, []);

  const handleAddPhoto = useCallback((photo: GalleryPhoto) => {
    setPhotos((prev) => {
      const next = [photo, ...prev].slice(0, 60);
      try {
        window.localStorage.setItem(STORAGE_PHOTOS_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  }, []);

  const handleDeletePhoto = useCallback((id: string) => {
    setPhotos((prev) => {
      const next = prev.filter((p) => p.id !== id);
      try {
        window.localStorage.setItem(STORAGE_PHOTOS_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  }, []);

  const photographedModels: OrigamiModelId[] = ACTIVE_MODEL_ORDER.filter((id) =>
    photos.some((p) => p.modelId === id)
  );
  const totalStars = watchedModels.length + photographedModels.length;

  const openModel = (modelId: OrigamiModelId, stepIdx = 0) => {
    setLastSelectedModelId(modelId);
    try {
      window.localStorage.setItem(STORAGE_LAST_MODEL_KEY, modelId);
    } catch {
      // Ignore quota errors
    }
    setRoute({ kind: 'player', modelId, stepIdx });
  };

  const navigateTab = (tab: NavTab) => {
    setRoute({ kind: 'tab', tab });
  };

  return (
    <>
      {route.kind === 'tab' && route.tab === 'library' && (
        <HomeScreen
          totalStars={totalStars}
          watchedModels={watchedModels}
          photographedModels={photographedModels}
          lastSelectedModelId={lastSelectedModelId}
          bgmMuted={bgmMuted}
          voiceMuted={voiceMuted}
          onToggleBgm={handleToggleBgm}
          onToggleVoice={handleToggleVoice}
          onStartModel={(id) => openModel(id, 0)}
          onNavigateTab={navigateTab}
        />
      )}

      {route.kind === 'tab' && route.tab === 'classroom' && (
        <FoldClassroomScreen
          paperHex={paperHex}
          onChangeColor={handleColorChange}
          totalStars={totalStars}
          bgmMuted={bgmMuted}
          voiceMuted={voiceMuted}
          onToggleBgm={handleToggleBgm}
          onToggleVoice={handleToggleVoice}
          onNavigateTab={navigateTab}
        />
      )}

      {route.kind === 'tab' && route.tab === 'gallery' && (
        <GalleryScreen
          watchedModels={watchedModels}
          photographedModels={photographedModels}
          photos={photos}
          onAddPhoto={handleAddPhoto}
          onDeletePhoto={handleDeletePhoto}
          totalStars={totalStars}
          defaultModelId={lastSelectedModelId ?? ACTIVE_MODEL_ORDER[0]}
          bgmMuted={bgmMuted}
          voiceMuted={voiceMuted}
          onToggleBgm={handleToggleBgm}
          onToggleVoice={handleToggleVoice}
          onStartModel={(id) => openModel(id, 0)}
          onNavigateTab={navigateTab}
        />
      )}

      {route.kind === 'player' && (
        <TutorialPlayer
          modelId={route.modelId}
          initialStepIndex={route.stepIdx}
          paperHex={paperHex}
          bgmMuted={bgmMuted}
          voiceMuted={voiceMuted}
          onToggleBgm={handleToggleBgm}
          onToggleVoice={handleToggleVoice}
          onBackHome={() => navigateTab('library')}
          onSwitchModel={(id) => openModel(id, 0)}
          onCompleteModel={handleCompleteModel}
          onOpenGallery={() => navigateTab('gallery')}
        />
      )}

      {/* Landscape phone orientation lock */}
      <div id="phone-portrait-lock" role="alert">
        <div className="washi-card p-5 max-w-[300px] flex flex-col items-center gap-2">
          <RotateCw className="w-8 h-8 text-[#E06D43]" />
          <div className="font-black text-base text-[#3B281E]">請將手機轉回直向</div>
          <p className="text-xs font-bold text-[#7C5E4B] m-0">
            直向畫面能完整顯示 3D 色紙與底部大按鈕喔！
          </p>
        </div>
      </div>
    </>
  );
};

export default App;
