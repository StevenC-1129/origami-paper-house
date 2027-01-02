import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'bun:test';
import {
  ARCHIVE_META,
  ARCHIVE_MODEL_ORDER,
  ARCHIVE_REASON_COUNTS,
  MAIN_MODEL_ORDER,
} from '../../data/catalogEdition';
import { ORIGAMI_MODELS, ORIGAMI_MODEL_ORDER } from '../../data/origamiCatalog';
import { getDailyRecommendedModelId } from '../../utils/dailyRecommendation';

describe('catalogEdition split (Main 29 vs Archive 32)', () => {
  it('partitions ORIGAMI_MODEL_ORDER (61) into disjoint Main (29) and Archive (32)', () => {
    expect(MAIN_MODEL_ORDER.length).toBe(29);
    expect(ARCHIVE_MODEL_ORDER.length).toBe(32);

    const mainSet = new Set(MAIN_MODEL_ORDER);
    const archiveSet = new Set(ARCHIVE_MODEL_ORDER);
    expect(mainSet.size).toBe(29);
    expect(archiveSet.size).toBe(32);

    for (const id of mainSet) {
      expect(archiveSet.has(id)).toBe(false);
    }

    const union = new Set([...MAIN_MODEL_ORDER, ...ARCHIVE_MODEL_ORDER]);
    const allSet = new Set(ORIGAMI_MODEL_ORDER);
    expect(union.size).toBe(ORIGAMI_MODEL_ORDER.length);
    for (const id of allSet) {
      expect(union.has(id)).toBe(true);
    }
  });

  it('tracks accurate archive reason counts and metadata for all 32 archived items', () => {
    expect(ARCHIVE_REASON_COUNTS).toEqual({
      custom: 12,
      adapted: 15,
      redundant: 5,
    });

    for (const id of ARCHIVE_MODEL_ORDER) {
      const meta = ARCHIVE_META[id];
      expect(meta).toBeDefined();
      expect(meta!.note.length).toBeGreaterThan(0);
    }
    for (const id of MAIN_MODEL_ORDER) {
      expect(ARCHIVE_META[id]).toBeUndefined();
    }
  });

  it('keeps all 4 difficulty tiers non-empty on both editions', () => {
    const tiers = ['easy', 'medium', 'hard', 'modular'] as const;
    for (const tier of tiers) {
      expect(
        MAIN_MODEL_ORDER.some((id) => ORIGAMI_MODELS[id].difficulty === tier)
      ).toBe(true);
      expect(
        ARCHIVE_MODEL_ORDER.some((id) => ORIGAMI_MODELS[id].difficulty === tier)
      ).toBe(true);
    }
  });

  it('cycles daily recommendations through all models without early repeats on both editions', () => {
    const baseYear = 2026;
    const baseMonth = 11; // December (0-indexed)
    const baseDay = 1;

    const mainSeen = new Set<string>();
    for (let offset = 0; offset < MAIN_MODEL_ORDER.length; offset += 1) {
      mainSeen.add(
        getDailyRecommendedModelId(
          MAIN_MODEL_ORDER,
          new Date(baseYear, baseMonth, baseDay + offset)
        )
      );
    }
    expect(mainSeen.size).toBe(29);

    const archiveSeen = new Set<string>();
    for (let offset = 0; offset < ARCHIVE_MODEL_ORDER.length; offset += 1) {
      archiveSeen.add(
        getDailyRecommendedModelId(
          ARCHIVE_MODEL_ORDER,
          new Date(baseYear, baseMonth, baseDay + offset)
        )
      );
    }
    expect(archiveSeen.size).toBe(32);
  });

  it('keeps single native PWA splash with zero duplicate web splash overlays', () => {
    const root = resolve(import.meta.dir, '../../..');
    const indexHtml = readFileSync(resolve(root, 'index.html'), 'utf8');
    const appTsx = readFileSync(resolve(root, 'src/App.tsx'), 'utf8');
    const serverJs = readFileSync(resolve(root, 'server.js'), 'utf8');
    const manifestRaw = readFileSync(
      resolve(root, 'public/manifest.webmanifest'),
      'utf8'
    );

    for (const src of [indexHtml, appTsx, serverJs]) {
      expect(src).not.toContain('boot-fox-splash');
      expect(src).not.toContain('app-fox-splash');
    }
    expect(indexHtml).toContain('<div id="root"></div>');

    const manifest = JSON.parse(manifestRaw) as {
      background_color?: string;
      icons?: Array<{ src?: string }>;
    };
    expect(manifest.background_color).toBe('#FAF4E8');
    expect(manifest.icons?.some((icon) => icon.src === '/icons/icon_512.png')).toBe(
      true
    );
  });

  it('uses SVG 摺痕圖 in corner PiP with zero legacy 2D步驟 copy', () => {
    const root = resolve(import.meta.dir, '../../..');
    const paperStage = readFileSync(resolve(root, 'src/components/PaperStage.tsx'), 'utf8');
    const tutorialPlayer = readFileSync(resolve(root, 'src/screens/TutorialPlayer.tsx'), 'utf8');

    expect(paperStage).toContain('摺痕圖');
    expect(paperStage).toContain('viewBox="0 0 100 100"');
    expect(paperStage).not.toContain('2D步驟');
    expect(paperStage).not.toContain('renderStepDiagram2D');
    expect(tutorialPlayer).toContain('展開摺痕圖');
    expect(tutorialPlayer).not.toContain('2D步驟');
    expect(tutorialPlayer).not.toContain('diagramScene');
  });
});
