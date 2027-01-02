import { describe, expect, test } from 'bun:test';
import { ORIGAMI_MODELS, ORIGAMI_MODEL_ORDER } from '../../data/origamiCatalog';
import {
  formatDailyRecommendLabel,
  getDailyRecommendedModelId,
  getLocalDateKey,
  getLocalDayIndex,
  pickCoprimeStride,
} from '../dailyRecommendation';

describe('dailyRecommendation', () => {
  test('uses local calendar date consistently across times of the same day', () => {
    const morning = new Date(2026, 11, 30, 0, 5, 0);
    const noon = new Date(2026, 11, 30, 12, 30, 0);
    const night = new Date(2026, 11, 30, 23, 59, 59);

    expect(getLocalDateKey(morning)).toBe('2026-12-30');
    expect(getLocalDateKey(noon)).toBe('2026-12-30');
    expect(getLocalDateKey(night)).toBe('2026-12-30');

    expect(getLocalDayIndex(morning)).toBe(getLocalDayIndex(noon));
    expect(getLocalDayIndex(noon)).toBe(getLocalDayIndex(night));

    const id1 = getDailyRecommendedModelId(ORIGAMI_MODEL_ORDER, morning);
    const id2 = getDailyRecommendedModelId(ORIGAMI_MODEL_ORDER, noon);
    const id3 = getDailyRecommendedModelId(ORIGAMI_MODEL_ORDER, night);
    expect(id1).toBe(id2);
    expect(id2).toBe(id3);
  });

  test('picks coprime stride 17 for 61 models and cycles through every model across 61 days', () => {
    expect(ORIGAMI_MODEL_ORDER.length).toBe(61);
    expect(pickCoprimeStride(61)).toBe(17);

    // Cross-year window starting Dec 20, 2026 (crosses Dec -> Jan)
    const start = new Date(2026, 11, 20, 10, 0, 0);
    const seen = new Set<string>();
    let prevId: string | null = null;
    const first7Diffs = new Set<string>();
    const first7Cats = new Set<string>();

    for (let offset = 0; offset < 61; offset += 1) {
      const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + offset, 10, 0, 0);
      const id = getDailyRecommendedModelId(ORIGAMI_MODEL_ORDER, d);
      expect(id).not.toBe(prevId);
      prevId = id;
      seen.add(id);

      if (offset < 7) {
        first7Diffs.add(ORIGAMI_MODELS[id].difficulty);
        first7Cats.add(ORIGAMI_MODELS[id].category);
      }
    }

    expect(seen.size).toBe(61);
    expect(first7Diffs.size).toBeGreaterThanOrEqual(3);
    expect(first7Cats.size).toBeGreaterThanOrEqual(3);
  });

  test('handles leap year Feb 28 -> Feb 29 -> Mar 1 smoothly with distinct consecutive models', () => {
    const feb28 = new Date(2028, 1, 28, 9, 0, 0);
    const feb29 = new Date(2028, 1, 29, 9, 0, 0);
    const mar01 = new Date(2028, 2, 1, 9, 0, 0);

    expect(getLocalDateKey(feb28)).toBe('2028-02-28');
    expect(getLocalDateKey(feb29)).toBe('2028-02-29');
    expect(getLocalDateKey(mar01)).toBe('2028-03-01');
    expect(getLocalDayIndex(feb29) - getLocalDayIndex(feb28)).toBe(1);
    expect(getLocalDayIndex(mar01) - getLocalDayIndex(feb29)).toBe(1);

    const a = getDailyRecommendedModelId(ORIGAMI_MODEL_ORDER, feb28);
    const b = getDailyRecommendedModelId(ORIGAMI_MODEL_ORDER, feb29);
    const c = getDailyRecommendedModelId(ORIGAMI_MODEL_ORDER, mar01);
    expect(new Set([a, b, c]).size).toBe(3);
  });

  test('formats compact daily recommendation label cleanly', () => {
    const label1 = formatDailyRecommendLabel(new Date(2026, 11, 30, 8, 0, 0));
    const label2 = formatDailyRecommendLabel(new Date(2027, 0, 5, 8, 0, 0));
    expect(label1).toBe('今日推薦 · 12月30日');
    expect(label2).toBe('今日推薦 · 1月5日');
    expect(label1).toMatch(/^今日推薦 · \d{1,2}月\d{1,2}日$/);
    expect(label2).toMatch(/^今日推薦 · \d{1,2}月\d{1,2}日$/);
  });
});
