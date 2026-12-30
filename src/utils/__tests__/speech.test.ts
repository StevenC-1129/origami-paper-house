import { afterEach, describe, expect, test } from 'bun:test';
import {
  normalizeSpeechText,
  pickTaiwanFemaleVoice,
  speakZhTW,
  stopSpeech,
} from '../speech';

const originalWindow = (globalThis as Record<string, unknown>).window;
const originalUtterance = (globalThis as Record<string, unknown>).SpeechSynthesisUtterance;

afterEach(() => {
  stopSpeech();
  if (originalWindow === undefined) {
    delete (globalThis as Record<string, unknown>).window;
  } else {
    (globalThis as Record<string, unknown>).window = originalWindow;
  }
  if (originalUtterance === undefined) {
    delete (globalThis as Record<string, unknown>).SpeechSynthesisUtterance;
  } else {
    (globalThis as Record<string, unknown>).SpeechSynthesisUtterance = originalUtterance;
  }
});

describe('pickTaiwanFemaleVoice & normalizeSpeechText', () => {
  test('prefers Meijia (Enhanced) on iOS/macOS and rejects Eddy, Reed, and Tingting', () => {
    const voices = [
      { lang: 'zh-TW', name: 'Eddy (Chinese (Taiwan))' },
      { lang: 'zh-TW', name: 'Reed (Chinese (Taiwan))' },
      { lang: 'zh-CN', name: 'Tingting' },
      { lang: 'zh-TW', name: 'Meijia' },
      { lang: 'zh-TW', name: 'Meijia (Enhanced)' },
    ];
    expect(pickTaiwanFemaleVoice(voices)?.name).toBe('Meijia (Enhanced)');
  });

  test('prefers Microsoft HsiaoChen Online (Natural) on Windows/Edge over YunJhe and Xiaoxiao', () => {
    const voices = [
      { lang: 'zh-TW', name: 'Microsoft YunJhe Online (Natural) - Chinese (Taiwan)' },
      { lang: 'zh-CN', name: 'Microsoft Xiaoxiao Online (Natural) - Chinese (Mainland)' },
      { lang: 'zh-TW', name: 'Microsoft HsiaoChen Online (Natural) - Chinese (Taiwan)' },
    ];
    expect(pickTaiwanFemaleVoice(voices)?.name).toBe(
      'Microsoft HsiaoChen Online (Natural) - Chinese (Taiwan)'
    );
  });

  test('prefers Google 國語（臺灣） on Chrome/Android over Mainland Google 普通话', () => {
    const voices = [
      { lang: 'zh-CN', name: 'Google 普通话（中国大陆）' },
      { lang: 'zh-TW', name: 'Google 國語（臺灣）' },
    ];
    expect(pickTaiwanFemaleVoice(voices)?.name).toBe('Google 國語（臺灣）');
  });

  test('returns null when only Mainland/HK or male voices exist', () => {
    expect(
      pickTaiwanFemaleVoice([
        { lang: 'zh-CN', name: 'Tingting' },
        { lang: 'zh-HK', name: 'Sinji' },
        { lang: 'zh-TW', name: 'Eddy (Chinese (Taiwan))' },
      ])
    ).toBeNull();
  });

  test('normalizes emojis, degree marks, multiplication, and bidirectional arrows', () => {
    expect(normalizeSpeechText('✨ 垂直 360° 翻轉 15×15 cm ⇄ 下一步 🎉')).toBe(
      '垂直 360度 翻轉 15乘以15 cm 和 下一步'
    );
  });
});

describe('speechZhTW & stopSpeech', () => {
  test('stopSpeech invokes pause() and cancel() and triggers active onEnd synchronously once', () => {
    const calls: string[] = [];

    class FakeUtterance {
      text: string;
      lang = '';
      rate = 1;
      pitch = 1;
      voice: unknown = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    (globalThis as Record<string, unknown>).SpeechSynthesisUtterance = FakeUtterance;
    (globalThis as Record<string, unknown>).window = {
      setTimeout: (_fn: () => void, _ms: number) => 123,
      clearTimeout: (_id: number) => {
        calls.push('clearTimeout');
      },
      speechSynthesis: {
        getVoices: () => [{ lang: 'zh-TW', name: 'Meijia' }],
        speak: (u: FakeUtterance) => {
          calls.push(`speak:${u.rate}:${u.pitch}:${(u.voice as { name?: string })?.name}`);
        },
        pause: () => {
          calls.push('pause');
        },
        cancel: () => {
          calls.push('cancel');
        },
      },
    };

    let startCount = 0;
    let endCount = 0;

    speakZhTW('兩邊尖角往上摺出耳朵。', {
      onStart: () => {
        startCount += 1;
      },
      onEnd: () => {
        endCount += 1;
      },
    });

    expect(startCount).toBe(1);
    expect(endCount).toBe(0);
    expect(calls).toContain('speak:0.96:1.06:Meijia');

    calls.length = 0;
    stopSpeech();

    expect(calls).toContain('pause');
    expect(calls).toContain('cancel');
    expect(endCount).toBe(1);

    stopSpeech();
    expect(endCount).toBe(1);
  });

  test('waits for voiceschanged when initial voice list is empty and cancels cleanly on stopSpeech', () => {
    let voicesLoaded: Array<{ lang: string; name: string }> = [];
    let listener: (() => void) | null = null;
    const spoken: Array<{ voiceName: string | null }> = [];
    const timers = new Map<number, () => void>();
    let nextTimerId = 1;

    class FakeUtterance {
      text: string;
      lang = '';
      rate = 1;
      pitch = 1;
      voice: { name?: string } | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    (globalThis as Record<string, unknown>).SpeechSynthesisUtterance = FakeUtterance;
    (globalThis as Record<string, unknown>).window = {
      setTimeout: (fn: () => void, _ms: number) => {
        const id = nextTimerId++;
        timers.set(id, fn);
        return id;
      },
      clearTimeout: (id: number) => {
        timers.delete(id);
      },
      speechSynthesis: {
        getVoices: () => voicesLoaded,
        addEventListener: (evt: string, cb: () => void) => {
          if (evt === 'voiceschanged') listener = cb;
        },
        removeEventListener: (evt: string, cb: () => void) => {
          if (evt === 'voiceschanged' && listener === cb) listener = null;
        },
        speak: (u: FakeUtterance) => {
          spoken.push({ voiceName: u.voice?.name ?? null });
        },
        pause: () => {},
        cancel: () => {},
      },
    };

    speakZhTW('第一步折好。');
    expect(spoken.length).toBe(0);
    expect(listener).not.toBeNull();

    // voiceschanged fires with Taiwanese female voice after Eddy
    voicesLoaded = [
      { lang: 'zh-TW', name: 'Eddy (Chinese (Taiwan))' },
      { lang: 'zh-TW', name: 'Meijia (Enhanced)' },
    ];
    listener?.();
    expect(spoken.length).toBe(1);
    expect(spoken[0].voiceName).toBe('Meijia (Enhanced)');

    // Pending wait cancelled by stopSpeech must never speak later
    voicesLoaded = [];
    speakZhTW('第二步。');
    const savedListener = listener;
    stopSpeech();
    voicesLoaded = [{ lang: 'zh-TW', name: 'Meijia' }];
    savedListener?.();
    for (const cb of [...timers.values()]) cb();
    expect(spoken.length).toBe(1);
  });
});
