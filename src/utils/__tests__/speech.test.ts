import { afterEach, describe, expect, test } from 'bun:test';
import {
  normalizeSpeechText,
  pickTaiwanFemaleVoice,
  setSpeechDuckHandler,
  speakZhTW,
  stopSpeech,
} from '../speech';
import { createOrigamiBgmPlayer } from '../bgm';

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
    expect(calls).toContain('speak:0.94:1:Meijia');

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

describe('BGM player & TTS auto-ducking', () => {
  test('createOrigamiBgmPlayer persists mute state and tracks base/duck effective volumes', () => {
    const store = new Map<string, string>();
    (globalThis as Record<string, unknown>).window = {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => {
          store.set(k, v);
        },
      },
    };

    const player = createOrigamiBgmPlayer({
      storageKey: 'test_bgm_muted',
      baseVolume: 0.32,
      duckVolume: 0.1,
    });
    expect(player.muted).toBe(false);
    expect(player.effectiveVolume).toBeCloseTo(0.32, 4);

    player.duckForTTS(true);
    expect(player.ducking).toBe(true);
    expect(player.effectiveVolume).toBeCloseTo(0.1, 4);

    player.duckForTTS(false);
    expect(player.ducking).toBe(false);
    expect(player.effectiveVolume).toBeCloseTo(0.32, 4);

    expect(player.setMuted(true)).toBe(true);
    expect(store.get('test_bgm_muted')).toBe('1');
    expect(player.effectiveVolume).toBe(0);

    const playerReloaded = createOrigamiBgmPlayer({ storageKey: 'test_bgm_muted' });
    expect(playerReloaded.muted).toBe(true);
    expect(playerReloaded.effectiveVolume).toBe(0);
  });

  test('setSpeechDuckHandler ducks on speakZhTW start and restores once on end/stop', () => {
    const events: boolean[] = [];
    let activeUtterance: { onend: (() => void) | null } | null = null;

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
      setTimeout: () => 999,
      clearTimeout: () => {},
      speechSynthesis: {
        getVoices: () => [{ lang: 'zh-TW', name: 'Meijia' }],
        speak: (u: FakeUtterance) => {
          activeUtterance = u;
        },
        pause: () => {},
        cancel: () => {},
      },
    };

    setSpeechDuckHandler((active) => events.push(active));
    speakZhTW('測試壓低音量。');
    expect(events).toEqual([true]);

    activeUtterance?.onend?.();
    expect(events).toEqual([true, false]);

    // Calling stopSpeech after already finished must not double-fire false
    stopSpeech();
    expect(events).toEqual([true, false]);

    speakZhTW('再次測試。');
    stopSpeech();
    expect(events).toEqual([true, false, true, false]);

    setSpeechDuckHandler(null);
  });

  test('uses balanced gentle default volumes (0.45 / 0.24), sets utterance.volume=0.58, and prevents pumping on rapid speakZhTW', () => {
    const events: boolean[] = [];
    const volumes: number[] = [];

    class FakeUtterance {
      text: string;
      lang = '';
      rate = 1;
      pitch = 1;
      volume = 0;
      voice: unknown = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    (globalThis as Record<string, unknown>).SpeechSynthesisUtterance = FakeUtterance;
    (globalThis as Record<string, unknown>).window = {
      setTimeout: () => 111,
      clearTimeout: () => {},
      localStorage: { getItem: () => null, setItem: () => {} },
      speechSynthesis: {
        getVoices: () => [{ lang: 'zh-TW', name: 'Meijia' }],
        speak: (u: FakeUtterance) => {
          volumes.push(u.volume);
        },
        pause: () => {},
        cancel: () => {},
      },
    };

    const player = createOrigamiBgmPlayer({ storageKey: 'test_balanced_defaults' });
    expect(player.volume).toBeCloseTo(0.45, 4);
    expect(player.effectiveVolume).toBeCloseTo(0.45, 4);
    player.duckForTTS(true);
    expect(player.effectiveVolume).toBeCloseTo(0.24, 4);
    player.duckForTTS(false);
    expect(player.effectiveVolume).toBeCloseTo(0.45, 4);

    setSpeechDuckHandler((active) => events.push(active));
    speakZhTW('第一步。');
    speakZhTW('第二步。');
    speakZhTW('第三步。');
    expect(events).toEqual([true]);
    expect(volumes).toEqual([0.58, 0.58, 0.58]);
    stopSpeech();
    expect(events).toEqual([true, false]);
    setSpeechDuckHandler(null);
  });

  test('htmlAudio fallback pauses on hide, resumes on show when unmuted, avoids resuming when muted or paused, and applies 260ms release hold', async () => {
    const origDoc = (globalThis as Record<string, unknown>).document;
    const origAudio = (globalThis as Record<string, unknown>).Audio;
    let visHandler: (() => void) | null = null;
    const timers = new Map<number, { fn: () => void; ms: number }>();
    let nextTimer = 1;
    let fakeHidden = false;
    let fakeAudioInst: {
      loop: boolean;
      preload: string;
      volume: number;
      paused: boolean;
      playCalls: number;
      pauseCalls: number;
      play: () => Promise<void>;
      pause: () => void;
    } | null = null;

    class FakeAudio {
      loop = false;
      preload = '';
      volume = 1;
      paused = true;
      playCalls = 0;
      pauseCalls = 0;
      constructor() {
        fakeAudioInst = this;
      }
      play() {
        this.paused = false;
        this.playCalls += 1;
        return Promise.resolve();
      }
      pause() {
        this.paused = true;
        this.pauseCalls += 1;
      }
    }

    (globalThis as Record<string, unknown>).Audio = FakeAudio;
    (globalThis as Record<string, unknown>).document = {
      get hidden() {
        return fakeHidden;
      },
      createElement: () => ({ canPlayType: () => 'probably' }),
      addEventListener: (evt: string, cb: () => void) => {
        if (evt === 'visibilitychange') visHandler = cb;
      },
      removeEventListener: () => {},
    };
    (globalThis as Record<string, unknown>).window = {
      localStorage: { getItem: () => null, setItem: () => {} },
      setTimeout: (fn: () => void, ms: number) => {
        const id = nextTimer++;
        timers.set(id, { fn, ms });
        return id;
      },
      clearTimeout: (id: number) => {
        timers.delete(id);
      },
    };

    try {
      const player = createOrigamiBgmPlayer({ storageKey: 'test_fallback_vis' });
      await player.play();
      expect(fakeAudioInst).not.toBeNull();
      expect(fakeAudioInst!.paused).toBe(false);
      expect(fakeAudioInst!.volume).toBeCloseTo(0.45, 4);

      // Duck attack is immediate; release holds 260ms on htmlAudio
      player.duckForTTS(true);
      expect(fakeAudioInst!.volume).toBeCloseTo(0.24, 4);
      player.duckForTTS(false);
      expect(player.ducking).toBe(false);
      expect(fakeAudioInst!.volume).toBeCloseTo(0.24, 4);
      expect(timers.size).toBe(1);
      const pending = [...timers.values()][0];
      expect(pending.ms).toBe(260);
      pending.fn();
      expect(fakeAudioInst!.volume).toBeCloseTo(0.45, 4);

      // Hide -> pause; Show -> resume
      fakeHidden = true;
      visHandler?.();
      expect(fakeAudioInst!.paused).toBe(true);
      fakeHidden = false;
      visHandler?.();
      expect(fakeAudioInst!.paused).toBe(false);

      // Hide + mute + show must NOT resume
      fakeHidden = true;
      visHandler?.();
      expect(fakeAudioInst!.paused).toBe(true);
      player.setMuted(true);
      fakeHidden = false;
      visHandler?.();
      expect(fakeAudioInst!.paused).toBe(true);

      // Unmute + manual pause + hide + show must NOT resume
      player.setMuted(false);
      await new Promise((r) => setTimeout(r, 0));
      player.pause();
      const playsAfterPause = fakeAudioInst!.playCalls;
      fakeHidden = true;
      visHandler?.();
      fakeHidden = false;
      visHandler?.();
      expect(fakeAudioInst!.playCalls).toBe(playsAfterPause);
    } finally {
      if (origDoc === undefined) delete (globalThis as Record<string, unknown>).document;
      else (globalThis as Record<string, unknown>).document = origDoc;
      if (origAudio === undefined) delete (globalThis as Record<string, unknown>).Audio;
      else (globalThis as Record<string, unknown>).Audio = origAudio;
    }
  });

  test('normalizes origami heteronyms for natural Taiwanese Mandarin pronunciation', () => {
    expect(normalizeSpeechText('上下對摺成長方形')).toBe('上下對摺成一個長方形');
    expect(normalizeSpeechText('底邊往上對摺成長方形車身')).toBe('底邊往上對摺成一個長方形車身');
    expect(normalizeSpeechText('兩張色紙各自對摺成長條')).toBe('兩張色紙各自對摺成細長條');
    expect(normalizeSpeechText('壓平成長菱形')).toBe('壓平成一個長菱形');
    expect(normalizeSpeechText('變成橫長方形')).toBe('變成橫向的長方形');
    expect(normalizeSpeechText('快幫自己扇扇涼風吧')).toBe('快幫自己搧搧涼風吧');
  });

  test('ranks Chinese-labeled enhanced Meijia and Taiwan Siri above compact Meijia and rejects Eloquence voices', () => {
    expect(
      pickTaiwanFemaleVoice([
        { lang: 'zh-TW', name: '美佳' },
        { lang: 'zh-TW', name: '美佳（進階）' },
      ])?.name
    ).toBe('美佳（進階）');

    expect(
      pickTaiwanFemaleVoice([
        { lang: 'zh-TW', name: '美佳' },
        { lang: 'zh-TW', name: '美佳（優化）' },
      ])?.name
    ).toBe('美佳（優化）');

    expect(
      pickTaiwanFemaleVoice([
        { lang: 'zh-TW', name: 'Meijia' },
        { lang: 'zh-TW', name: 'Siri Voice 1 (Chinese (Taiwan))' },
      ])?.name
    ).toBe('Siri Voice 1 (Chinese (Taiwan))');

    expect(
      pickTaiwanFemaleVoice([
        { lang: 'zh-TW', name: 'Meijia' },
        { lang: 'zh-TW', name: 'Siri (Female) - Chinese (Taiwan)' },
      ])?.name
    ).toBe('Siri (Female) - Chinese (Taiwan)');

    expect(
      pickTaiwanFemaleVoice([{ lang: 'zh-TW', name: 'Mei-Jia (Female)' }])?.name
    ).toBe('Mei-Jia (Female)');

    expect(
      pickTaiwanFemaleVoice([
        { lang: 'zh-TW', name: 'Sandy (Chinese (Taiwan))' },
        { lang: 'zh-TW', name: 'Shelley (Chinese (Taiwan))' },
        { lang: 'zh-TW', name: 'Flo (Chinese (Taiwan))' },
        { lang: 'zh-TW', name: 'Grandma (Chinese (Taiwan))' },
        { lang: 'zh-TW', name: 'Siri Voice 2 (Chinese (Taiwan))' },
        { lang: 'zh-CN', name: 'Lili' },
      ])
    ).toBeNull();
  });
});

