export interface SpeakOptions {
  rate?: number;
  onStart?: () => void;
  onEnd?: () => void;
}

let activeTimer: number | null = null;
let activeOnEnd: (() => void) | null = null;

function clearSafetyTimer() {
  if (activeTimer !== null && typeof window !== 'undefined') {
    window.clearTimeout(activeTimer);
    activeTimer = null;
  }
}

export function stopSpeech(): void {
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
  endCb?.();
}

/**
 * Kid-proof zh-TW Web Speech API TTS helper:
 * - Calls pause() then cancel() immediately so Android Chrome & desktop silence reliably.
 * - Always invokes active onEnd callback on stop so React UI never stays stuck in speaking state.
 * - Uses a safety fallback timer so UI never freezes waiting on `onend`.
 */
export function speakZhTW(text: string, opts: SpeakOptions = {}): void {
  const clean = text.trim();
  if (!clean || typeof window === 'undefined') {
    opts.onEnd?.();
    return;
  }

  stopSpeech();
  opts.onStart?.();

  const fallbackMs = Math.max(3000, clean.length * 360);
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    if (activeOnEnd === finish) {
      activeOnEnd = null;
    }
    clearSafetyTimer();
    opts.onEnd?.();
  };

  activeOnEnd = finish;
  activeTimer = window.setTimeout(finish, fallbackMs);

  try {
    if (!('speechSynthesis' in window) || typeof SpeechSynthesisUtterance === 'undefined') {
      return;
    }

    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = 'zh-TW';
    utterance.rate = opts.rate ?? 0.94;
    utterance.pitch = 1.05;

    const voices = window.speechSynthesis.getVoices?.() || [];
    const twVoice =
      voices.find((v) => v.lang.toLowerCase().includes('zh-tw')) ||
      voices.find((v) => v.lang.toLowerCase().includes('zh-hant')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('zh'));
    if (twVoice) {
      utterance.voice = twVoice;
    }

    utterance.onend = finish;
    utterance.onerror = finish;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Keep silent and let fallback timer reset UI cleanly
  }
}
