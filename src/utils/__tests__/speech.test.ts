import { afterEach, describe, expect, test } from 'bun:test';
import { speakZhTW, stopSpeech } from '../speech';

const originalWindow = (globalThis as Record<string, unknown>).window;
const originalUtterance = (globalThis as Record<string, unknown>).SpeechSynthesisUtterance;

afterEach(() => {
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
        getVoices: () => [{ lang: 'zh-TW', name: 'TW Voice' }],
        speak: (_u: FakeUtterance) => {
          calls.push('speak');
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
    expect(calls).toContain('speak');

    calls.length = 0;
    stopSpeech();

    expect(calls).toContain('pause');
    expect(calls).toContain('cancel');
    expect(endCount).toBe(1);

    // Calling stopSpeech again must not fire onEnd a second time
    stopSpeech();
    expect(endCount).toBe(1);
  });
});
