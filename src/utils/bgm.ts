// SSR-safe gapless looping BGM player for 摺摺小紙屋 (Warm Washi Craft)
// Uses Web Audio API (AudioBufferSourceNode loop=true) for sample-exact gapless loops,
// with automatic <audio loop> fallback, first-gesture unlock, localStorage mute persistence,
// visibilitychange suspend/resume, and smooth TTS auto-ducking.

export interface OrigamiBgmOptions {
  oggUrl?: string;
  m4aUrl?: string;
  mp3Url?: string;
  baseVolume?: number;
  duckVolume?: number;
  storageKey?: string;
}

export interface OrigamiBgmPlayer {
  play: () => Promise<void>;
  pause: () => void;
  setMuted: (muted: boolean) => boolean;
  toggleMute: () => boolean;
  setVolume: (vol: number) => void;
  duckForTTS: (active: boolean) => void;
  attachFirstGestureUnlock: () => () => void;
  readonly playing: boolean;
  readonly muted: boolean;
  readonly ducking: boolean;
  readonly volume: number;
  readonly effectiveVolume: number;
}

interface AudioContextLike {
  state: AudioContextState;
  currentTime: number;
  destination: AudioDestinationNode;
  resume: () => Promise<void>;
  suspend: () => Promise<void>;
  createGain: () => GainNode;
  createBiquadFilter?: () => BiquadFilterNode;
  createBufferSource: () => AudioBufferSourceNode;
  decodeAudioData: (audioData: ArrayBuffer) => Promise<AudioBuffer>;
}

export function createOrigamiBgmPlayer(options: OrigamiBgmOptions = {}): OrigamiBgmPlayer {
  const oggUrl = options.oggUrl ?? '/audio/origami_bgm_loop.ogg';
  const m4aUrl = options.m4aUrl ?? '/audio/origami_bgm_loop.m4a';
  const mp3Url = options.mp3Url ?? '/audio/origami_bgm_loop.mp3';
  const duckVolume = options.duckVolume ?? 0.24;
  const storageKey = options.storageKey ?? 'washi_origami_bgm_muted_v1';

  let baseVolume = options.baseVolume ?? 0.45;
  let ctx: AudioContextLike | null = null;
  let gainNode: GainNode | null = null;
  let vocalDipFilter: BiquadFilterNode | null = null;
  let source: AudioBufferSourceNode | null = null;
  let audioBuffer: AudioBuffer | null = null;
  let htmlAudio: HTMLAudioElement | null = null;
  let htmlAudioRestoreTimer: number | null = null;
  let loading: Promise<AudioBuffer | null> | null = null;
  let isPlaying = false;
  let isDucking = false;
  let isMuted = false;
  let htmlAudioAutoPaused = false;

  const hasWindow = typeof window !== 'undefined';
  const hasDocument = typeof document !== 'undefined';

  if (hasWindow) {
    try {
      isMuted = window.localStorage.getItem(storageKey) === '1';
    } catch {
      // Ignore storage access errors
    }
  }

  const targetVol = () => (isMuted ? 0 : isDucking ? duckVolume : baseVolume);

  function clearHtmlAudioRestoreTimer(): void {
    if (htmlAudioRestoreTimer !== null) {
      if (hasWindow && typeof window.clearTimeout === 'function') {
        window.clearTimeout(htmlAudioRestoreTimer);
      } else {
        clearTimeout(htmlAudioRestoreTimer);
      }
      htmlAudioRestoreTimer = null;
    }
  }

  function canPlayType(mime: string): boolean {
    if (!hasDocument) return false;
    try {
      const a = document.createElement('audio');
      return Boolean(a.canPlayType && a.canPlayType(mime).replace(/no/i, '') !== '');
    } catch {
      return false;
    }
  }

  function pickUrlOrder(): string[] {
    const order: string[] = [];
    if (canPlayType('audio/ogg; codecs="vorbis"')) order.push(oggUrl);
    if (canPlayType('audio/mp4; codecs="mp4a.40.2"')) order.push(m4aUrl);
    order.push(mp3Url);
    return [...new Set(order.filter(Boolean))];
  }

  function ensureContext(): AudioContextLike | null {
    if (!hasWindow) return null;
    if (!ctx) {
      const win = window as unknown as {
        AudioContext?: new () => AudioContextLike;
        webkitAudioContext?: new () => AudioContextLike;
      };
      const AC = win.AudioContext || win.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      gainNode = ctx.createGain();
      gainNode.gain.setValueAtTime(0.0001, ctx.currentTime);
      if (typeof ctx.createBiquadFilter === 'function') {
        vocalDipFilter = ctx.createBiquadFilter();
        vocalDipFilter.type = 'peaking';
        vocalDipFilter.frequency.setValueAtTime(2400, ctx.currentTime);
        vocalDipFilter.Q.setValueAtTime(0.9, ctx.currentTime);
        vocalDipFilter.gain.setValueAtTime(0, ctx.currentTime);
        vocalDipFilter.connect(gainNode);
      } else {
        vocalDipFilter = null;
      }
      gainNode.connect(ctx.destination);
    }
    return ctx;
  }

  async function loadBuffer(): Promise<AudioBuffer | null> {
    if (audioBuffer) return audioBuffer;
    if (loading) return loading;
    loading = (async () => {
      const ac = ensureContext();
      if (!ac || typeof fetch === 'undefined') return null;
      for (const url of pickUrlOrder()) {
        try {
          const res = await fetch(url);
          if (!res.ok) continue;
          const buf = await res.arrayBuffer();
          audioBuffer = await ac.decodeAudioData(buf.slice(0));
          return audioBuffer;
        } catch {
          // Try next codec fallback
        }
      }
      return null;
    })();
    return loading;
  }

  function rampGain(toVol: number, sec: number, delaySec = 0): void {
    if (!ctx || !gainNode) return;
    const now = ctx.currentTime;
    const safeTo = Math.max(0.0001, toVol);
    const cur = Math.max(0.0001, gainNode.gain.value || 0.0001);
    const startAt = now + Math.max(0, delaySec);
    gainNode.gain.cancelScheduledValues(now);
    gainNode.gain.setValueAtTime(cur, now);
    if (delaySec > 0) {
      gainNode.gain.setValueAtTime(cur, startAt);
    }
    gainNode.gain.exponentialRampToValueAtTime(safeTo, startAt + Math.max(0.04, sec));
  }

  function rampVocalDip(toDb: number, sec: number, delaySec = 0): void {
    if (!ctx || !vocalDipFilter) return;
    const now = ctx.currentTime;
    const cur = Number.isFinite(vocalDipFilter.gain.value) ? vocalDipFilter.gain.value : 0;
    const startAt = now + Math.max(0, delaySec);
    vocalDipFilter.gain.cancelScheduledValues(now);
    vocalDipFilter.gain.setValueAtTime(cur, now);
    if (delaySec > 0) {
      vocalDipFilter.gain.setValueAtTime(cur, startAt);
    }
    vocalDipFilter.gain.linearRampToValueAtTime(toDb, startAt + Math.max(0.04, sec));
  }

  function startHtmlFallback(): Promise<void> {
    if (!hasWindow || typeof Audio === 'undefined') return Promise.resolve();
    if (!htmlAudio) {
      htmlAudio = new Audio(pickUrlOrder()[0] || mp3Url);
      htmlAudio.loop = true;
      htmlAudio.preload = 'auto';
    }
    htmlAudio.volume = targetVol();
    htmlAudioAutoPaused = false;
    return htmlAudio
      .play()
      .then(() => {
        isPlaying = true;
      })
      .catch(() => {
        // Autoplay may be deferred until next gesture
      });
  }

  async function play(): Promise<void> {
    if (!hasWindow) return;
    const ac = ensureContext();
    if (!ac) {
      await startHtmlFallback();
      return;
    }
    if (ac.state === 'suspended') {
      try {
        await ac.resume();
      } catch {
        // Ignore resume failure before gesture
      }
    }
    const buf = await loadBuffer();
    if (!buf) {
      await startHtmlFallback();
      return;
    }
    if (!source) {
      source = ac.createBufferSource();
      source.buffer = buf;
      source.loop = true;
      source.connect(vocalDipFilter ?? gainNode!);
      source.start(0);
    }
    isPlaying = true;
    rampGain(targetVol(), isDucking ? 0.08 : 1.4);
    rampVocalDip(isDucking && !isMuted ? -3 : 0, 0.08);
  }

  function pause(): void {
    isPlaying = false;
    htmlAudioAutoPaused = false;
    clearHtmlAudioRestoreTimer();
    if (ctx && gainNode) {
      rampGain(0.0001, 0.35);
      rampVocalDip(0, 0.35);
      const old = source;
      source = null;
      if (old) {
        const timer = hasWindow ? window.setTimeout.bind(window) : setTimeout;
        timer(() => {
          try {
            old.stop();
          } catch {
            // Already stopped
          }
          try {
            old.disconnect();
          } catch {
            // Already disconnected
          }
        }, 380);
      }
    }
    if (htmlAudio) {
      try {
        htmlAudio.pause();
      } catch {
        // Ignore
      }
    }
  }

  function setMuted(muted: boolean): boolean {
    isMuted = Boolean(muted);
    if (isMuted) {
      htmlAudioAutoPaused = false;
      clearHtmlAudioRestoreTimer();
    }
    if (hasWindow) {
      try {
        window.localStorage.setItem(storageKey, isMuted ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
    }
    if (!isMuted && !isPlaying) {
      void play();
    } else if (ctx && gainNode && isPlaying) {
      rampGain(isMuted ? 0.0001 : targetVol(), isMuted ? 0.25 : 0.6);
      rampVocalDip(!isMuted && isDucking ? -3 : 0, isMuted ? 0.25 : 0.6);
    }
    if (htmlAudio) {
      htmlAudio.volume = targetVol();
    }
    return isMuted;
  }

  function toggleMute(): boolean {
    return setMuted(!isMuted);
  }

  function setVolume(vol: number): void {
    baseVolume = Math.max(0, Math.min(1, Number(vol)));
    if (ctx && gainNode && isPlaying && !isMuted && !isDucking) {
      rampGain(baseVolume, 0.12);
    }
    if (htmlAudio && !isMuted && !isDucking) {
      htmlAudio.volume = baseVolume;
    }
  }

  function duckForTTS(active: boolean): void {
    isDucking = Boolean(active);
    clearHtmlAudioRestoreTimer();
    if (!isPlaying || isMuted) return;
    if (isDucking) {
      if (ctx && gainNode) {
        rampGain(duckVolume, 0.08, 0);
        rampVocalDip(-3, 0.08, 0);
      }
      if (htmlAudio) {
        htmlAudio.volume = targetVol();
      }
    } else {
      if (ctx && gainNode) {
        rampGain(baseVolume, 0.55, 0.26);
        rampVocalDip(0, 0.55, 0.26);
      }
      if (htmlAudio) {
        const setT = hasWindow && typeof window.setTimeout === 'function'
          ? window.setTimeout.bind(window)
          : setTimeout;
        htmlAudioRestoreTimer = Number(
          setT(() => {
            htmlAudioRestoreTimer = null;
            if (!isMuted && !isDucking && htmlAudio) {
              htmlAudio.volume = targetVol();
            }
          }, 260)
        );
      }
    }
  }

  function attachFirstGestureUnlock(): () => void {
    if (!hasDocument) return () => {};
    const unlock = () => {
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('keydown', unlock);
      if (!isMuted && !isPlaying) {
        void play();
      }
    };
    document.addEventListener('pointerdown', unlock, { passive: true });
    document.addEventListener('keydown', unlock, { passive: true });
    return () => {
      document.removeEventListener('pointerdown', unlock);
      document.removeEventListener('keydown', unlock);
    };
  }

  if (hasDocument) {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        if (ctx && ctx.state === 'running') {
          ctx.suspend().catch(() => {});
        }
        if (htmlAudio && !htmlAudio.paused) {
          htmlAudioAutoPaused = true;
          try {
            htmlAudio.pause();
          } catch {
            // Ignore
          }
        }
      } else {
        if (isPlaying && !isMuted && ctx && ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        if (
          htmlAudioAutoPaused &&
          isPlaying &&
          !isMuted &&
          htmlAudio &&
          !source
        ) {
          htmlAudioAutoPaused = false;
          htmlAudio.volume = targetVol();
          htmlAudio.play().catch(() => {});
        } else {
          htmlAudioAutoPaused = false;
        }
      }
    });
  }

  return {
    play,
    pause,
    setMuted,
    toggleMute,
    setVolume,
    duckForTTS,
    attachFirstGestureUnlock,
    get playing() {
      return isPlaying;
    },
    get muted() {
      return isMuted;
    },
    get ducking() {
      return isDucking;
    },
    get volume() {
      return baseVolume;
    },
    get effectiveVolume() {
      return targetVol();
    },
  };
}

export const origamiBgm = createOrigamiBgmPlayer();
