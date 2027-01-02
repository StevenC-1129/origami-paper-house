export interface SpeakOptions {
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
}

export interface VoiceLike {
  lang?: string;
  name?: string;
  default?: boolean;
  localService?: boolean;
  voiceURI?: string;
}

let activeTimer: number | null = null;
let activeOnEnd: ((keepDuck?: boolean) => void) | null = null;
let activeVoiceWaitCleanup: (() => void) | null = null;
let duckHandler: ((active: boolean) => void) | null = null;
let duckActive = false;

export function setSpeechDuckHandler(handler: ((active: boolean) => void) | null): void {
  duckHandler = handler;
  if (!handler) {
    duckActive = false;
  }
}

function notifyDuck(active: boolean): void {
  if (duckActive === active) return;
  duckActive = active;
  duckHandler?.(active);
}

function clearSafetyTimer() {
  if (activeTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(activeTimer);
    activeTimer = null;
  }
}

function clearVoiceWait() {
  const cleanup = activeVoiceWaitCleanup;
  activeVoiceWaitCleanup = null;
  cleanup?.();
}

/**
 * Normalize Traditional Chinese step narration so TTS sounds natural and never reads UI symbols literally.
 */
export function normalizeSpeechText(text: string): string {
  return text
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}★☆✓✔›‹→←↑↓↔⇄•·]+/gu, (m) =>
      m.includes('⇄') ? '和' : ' '
    )
    .replace(/360\s*°/g, '360度')
    .replace(/(\d+(?:\.\d+)?)\s*°/g, '$1度')
    .replace(/°/g, '度')
    .replace(/×/g, '乘以')
    .replace(/([摺折變壓平收做剪])成長(方形|菱形|方體|三角|橢圓)/g, '$1成一個長$2')
    .replace(/([摺折變壓平收做剪])成長條/g, '$1成細長條')
    .replace(/橫長方形/g, '橫向的長方形')
    .replace(/扇扇涼風/g, '搧搧涼風')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Pick the most natural Taiwanese Mandarin (zh-TW) female voice available on the current OS/browser.
 * - Strongly prefers known Taiwanese female voices (Meijia/美佳, Siri, HsiaoChen/曉臻, HsiaoYu/曉雨, Yating/雅婷, HanHan/涵涵, Google 國語（臺灣）).
 * - Strongly penalizes male/novelty/Eloquence robotic voices (Eddy, Reed, Grandpa, Grandma, Sandy, Shelley, Flo, YunJhe, Zhiwei, Danny, etc.).
 * - Strongly penalizes Mainland China / Hong Kong / Singapore accents (zh-CN, zh-HK, Tingting, Sinji, etc.).
 */
export function pickTaiwanFemaleVoice<T extends VoiceLike>(voices: T[]): T | null {
  if (!voices || voices.length === 0) return null;

  let bestVoice: T | null = null;
  let bestScore = 0;

  for (const v of voices) {
    const lang = (v.lang || '').toLowerCase().replace(/_/g, '-');
    const name = (v.name || '').toLowerCase();
    let score = 0;

    const isTaiwanLocale =
      lang === 'zh-tw' ||
      lang.startsWith('zh-tw-') ||
      lang.includes('zh-hant-tw') ||
      /taiwan|臺灣|台灣/.test(name);

    const isNonTaiwanAccent =
      lang.startsWith('zh-cn') ||
      lang.startsWith('zh-hk') ||
      lang.startsWith('zh-sg') ||
      lang.includes('hans') ||
      /ting-?ting|sin-?ji|xiaoxiao|yunxi|yunjian|xiaoyi|kangkang|yaoyao|huihui|lili|zhiyu|shanshan|li-?mu|yu-?shu|普通话|中国|中國|粵語|cantonese|hong kong|mainland/.test(
        name
      );

    const isMaleOrNovelty =
      /\b(eddy|reed|grandpa|grandma|sandy|shelley|flo|rocko|albert|fred|junior|ralph|jester|zarvox|trinoids|whisper|bubbles|bad news|good news|wobble|organ|cello|bells|boing|bahh|danny|zhiwei|yunjhe)\b|siri.*(?:voice\s*[24]|聲音\s*[24]|男)|雲哲|志威|男聲|\bmale\b|zh-tw-x-tdb|zh-tw-x-cte/.test(
        name
      );

    const isTwSiriFemale = isTaiwanLocale && !isMaleOrNovelty && !isNonTaiwanAccent && /\bsiri\b/.test(name);

    const isKnownTwFemale =
      isTwSiriFemale ||
      /meijia|美佳|hsiaochen|曉臻|hsiaoyu|曉雨|yating|雅婷|hanhan|涵涵|google\s*國語|google\s*mandarin|zh-tw-x-tda|zh-tw-x-ctd|zh-tw-x-tde|zh-tw-x-hfm/.test(
        name
      );

    if (isNonTaiwanAccent) {
      score -= 1000;
    }
    if (isMaleOrNovelty) {
      score -= 700;
    }

    if (isTaiwanLocale && isKnownTwFemale) {
      score += 1000;
      if (/premium|enhanced|natural|online|neural|network|google|優化|進階|自然|神經|高音質|\bsiri\b/.test(name)) {
        score += 120;
      }
      if (/premium|enhanced|natural|neural|優化|進階|自然|神經|高音質|\bsiri\b/.test(name)) {
        score += 40;
      }
      if (/meijia|美佳|hsiaochen|曉臻|hsiaoyu|曉雨|\bsiri\b/.test(name)) {
        score += 80;
      }
    } else if (isTaiwanLocale && !isMaleOrNovelty && !isNonTaiwanAccent) {
      score += 350;
      if (/female|女|natural|enhanced|premium|優化|進階|自然|神經|高音質/.test(name)) {
        score += 60;
      }
    } else if (
      lang.includes('zh-hant') &&
      !isNonTaiwanAccent &&
      !isMaleOrNovelty
    ) {
      score += 120;
    }

    if (score > bestScore) {
      bestScore = score;
      bestVoice = v;
    }
  }

  return bestScore > 0 ? bestVoice : null;
}

// Pre-warm voices list on module load so Step 1 has Taiwan voices ready sooner.
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  try {
    window.speechSynthesis.getVoices?.();
  } catch {
    // Ignore restricted Web Speech implementations
  }
}

function stopSpeechInternal(keepDuck = false): void {
  clearVoiceWait();
  clearSafetyTimer();
  const endCb = activeOnEnd;
  activeOnEnd = null;
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.pause?.();
      window.speechSynthesis.cancel();
    }
  } catch {
    // Gracefully ignore restricted Web Speech implementations
  }
  if (!keepDuck) {
    notifyDuck(false);
  }
  endCb?.(keepDuck);
}

export function stopSpeech(): void {
  stopSpeechInternal(false);
}

/**
 * Kid-proof zh-TW Web Speech API TTS helper with Taiwanese female voice preference:
 * - Pre-warms and waits briefly (~220ms) for `voiceschanged` if initial voice list is empty.
 * - Calls pause() then cancel() immediately so Android Chrome & desktop silence reliably.
 * - Always invokes active onEnd callback on stop so React UI never stays stuck in speaking state.
 * - Uses a safety fallback timer so UI never freezes waiting on `onend`.
 */
export function speakZhTW(text: string, opts: SpeakOptions = {}): void {
  const clean = normalizeSpeechText(text);
  if (!clean || typeof window === 'undefined') {
    notifyDuck(false);
    opts.onEnd?.();
    return;
  }

  stopSpeechInternal(true);
  notifyDuck(true);
  opts.onStart?.();

  const fallbackMs = Math.max(3000, clean.length * 360);
  let finished = false;
  const finish = (skipDuck = false) => {
    if (finished) return;
    finished = true;
    clearVoiceWait();
    if (activeOnEnd === finish) {
      activeOnEnd = null;
    }
    clearSafetyTimer();
    if (!skipDuck) {
      notifyDuck(false);
    }
    opts.onEnd?.();
  };

  activeOnEnd = finish;
  activeTimer = window.setTimeout(() => finish(false), fallbackMs);

  const emitSpeech = (voices: SpeechSynthesisVoice[]) => {
    if (finished) return;
    try {
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.lang = 'zh-TW';
      utterance.rate = opts.rate ?? 0.94;
      utterance.pitch = 1.0;
      utterance.volume = 0.58;

      const twFemaleVoice = pickTaiwanFemaleVoice(voices);
      if (twFemaleVoice) {
        utterance.voice = twFemaleVoice;
      }

      utterance.onend = () => finish(false);
      utterance.onerror = () => finish(false);
      window.speechSynthesis.speak(utterance);
    } catch {
      // Keep silent and let fallback timer reset UI cleanly
    }
  };

  try {
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
      return;
    }

    const synth = window.speechSynthesis;
    const initialVoices = synth.getVoices?.() || [];
    if (initialVoices.length === 0 && typeof synth.addEventListener === 'function') {
      let dispatched = false;
      let waitTimer: number | null = null;
      const dispatchOnce = () => {
        if (dispatched) return;
        dispatched = true;
        clearVoiceWait();
        const latestVoices = synth.getVoices?.() || [];
        emitSpeech(latestVoices);
      };
      const onVoicesChanged = () => dispatchOnce();
      activeVoiceWaitCleanup = () => {
        if (waitTimer !== null) {
          window.clearTimeout(waitTimer);
          waitTimer = null;
        }
        try {
          synth.removeEventListener?.('voiceschanged', onVoicesChanged);
        } catch {
          // Ignore cleanup errors
        }
      };
      synth.addEventListener('voiceschanged', onVoicesChanged);
      waitTimer = window.setTimeout(dispatchOnce, 220);
      return;
    }

    emitSpeech(initialVoices);
  } catch {
    // Keep silent and let fallback timer reset UI cleanly
  }
}
