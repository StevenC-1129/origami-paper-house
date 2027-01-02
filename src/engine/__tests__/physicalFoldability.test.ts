import { describe, expect, test } from 'bun:test';
import { writeFileSync } from 'node:fs';
import { auditAll56ModelsPhysical, evaluateAntiCheatGate } from '../physicalFoldability';
import type { PaperScene } from '../craneGeometry';
import { rotateAroundAxis } from '../math3d';

function makeSyntheticScene(faces: PaperScene['faces']): PaperScene {
  return {
    faces,
    creases: [],
    targets: [],
    arrows: [],
    dragGuide: { from: [0, 0, 0], to: [1, 0, 0] },
    defaultCamera: { yaw: 0, pitch: 0, zoom: 1 },
  };
}

describe('8-Gate Physical Foldability & Anti-Cheat Verification System', () => {
  test('ALL 61 / 61 models pass ALL 8 strict physical foldability & anti-cheat gates (0 failures)', () => {
    const report = auditAll56ModelsPhysical();
    expect(report.totalModels).toBe(61);
    writeFileSync('/tmp/physical_foldability_61_report.json', JSON.stringify(report, null, 2), 'utf8');
    expect(report.results.length).toBe(61);

    const failingDetails = report.results
      .filter((r) => !r.overallPassed)
      .map((r) => {
        const summary = Object.entries(r.gates)
          .filter(([, g]) => !g.passed)
          .map(([k, g]) => `${k}: ${g.failures.slice(0, 4).join(' | ')}`)
          .join('; ');
        return `${r.modelId}: ${summary}`;
      });

    expect(failingDetails, failingDetails.join('\n')).toEqual([]);
    expect(report.passedAll6).toBe(61);
    expect(report.perGatePass.gate1Isometry).toBe(61);
    expect(report.perGatePass.gate2NoTearing).toBe(61);
    expect(report.perGatePass.gate3Continuity).toBe(61);
    expect(report.perGatePass.gate4HingeAndInterlock).toBe(61);
    expect(report.perGatePass.gate5TwoSidedParity).toBe(61);
    expect(report.perGatePass.gate6CopyAndCp).toBe(61);
    expect(report.perGatePass.gate7SemanticShape).toBe(61);
    expect(report.perGatePass.gate8AntiCheat).toBe(61);
  });

  test('gate8AntiCheat explicitly rejects fake flips, rigid-only poses, in-0-0 padding, and partial UV', () => {
    const baseVerts: Array<[number, number, number]> = [
      [-1, -1, 0],
      [1, -1, 0],
      [1, 1, 0],
      [-1, 1, 0],
    ];
    const baseUv: Array<[number, number]> = [
      [10, 90],
      [90, 90],
      [90, 10],
      [10, 10],
    ];
    const flatScene = makeSyntheticScene([
      { id: 'f0', verts: baseVerts, uv: baseUv, frontIsColored: false, group: 'g', layer: 0, sheetIndex: 0 },
    ]);

    // 1. Fake '翻面': tiny 5° tilt with no normal flip or mirror
    const fakeFlipEnd = makeSyntheticScene([
      {
        id: 'f0',
        verts: baseVerts.map((v) => rotateAroundAxis(v, [0, 0, 0], [0, 1, 0], 0.08)),
        uv: baseUv,
        frontIsColored: false,
        group: 'g',
        layer: 0,
        sheetIndex: 0,
      },
    ]);
    const resFlip = evaluateAntiCheatGate({
      steps: [{ badge: '翻面', chipLabel: '假翻面' }],
      scenesByStep: [[flatScene, flatScene, flatScene, flatScene, fakeFlipEnd]],
      uvCoverageMode: 'full',
      hasFullUv: true,
      isMultiUnitStep: () => false,
    });
    expect(resFlip.passed).toBe(false);
    expect(resFlip.failures.some((f) => f.includes('not a real flip'))).toBe(true);

    // 2. Rigid-only whole-mesh rotation disguised as a fold ('谷折')
    const rigidEnd = makeSyntheticScene([
      {
        id: 'f0',
        verts: baseVerts.map((v) => rotateAroundAxis(v, [0, 0, 0], [0, 1, 0], 0.6)),
        uv: baseUv,
        frontIsColored: false,
        group: 'g',
        layer: 0,
        sheetIndex: 0,
      },
    ]);
    const resRigid = evaluateAntiCheatGate({
      steps: [{ badge: '谷折', chipLabel: '假折實轉' }],
      scenesByStep: [[flatScene, flatScene, flatScene, flatScene, rigidEnd]],
      uvCoverageMode: 'full',
      hasFullUv: true,
      isMultiUnitStep: () => false,
    });
    expect(resRigid.passed).toBe(false);
    expect(resRigid.failures.some((f) => f.includes('whole-mesh rigid transform only'))).toBe(true);

    // 3. Synthetic area-padding clone face (`in-0-0-0`)
    const paddedScene = makeSyntheticScene([
      { id: 'f0', verts: baseVerts, uv: baseUv, frontIsColored: false, group: 'g', layer: 0, sheetIndex: 0 },
      { id: 'in-0-0-0', verts: baseVerts, frontIsColored: false, group: 'g-in', layer: 0.1, sheetIndex: 0 },
    ]);
    const resPad = evaluateAntiCheatGate({
      steps: [{ badge: '完成', chipLabel: '補面積' }],
      scenesByStep: [[flatScene, paddedScene, paddedScene, paddedScene, paddedScene]],
      uvCoverageMode: 'none',
      hasFullUv: false,
      isMultiUnitStep: () => false,
    });
    expect(resPad.passed).toBe(false);
    expect(resPad.failures.some((f) => f.includes('synthetic area-padding face in-0-0-0'))).toBe(true);

    // 4. Partial UV mixing
    const resPartial = evaluateAntiCheatGate({
      steps: [{ badge: '完成', chipLabel: '混搭UV' }],
      scenesByStep: [[flatScene, flatScene, flatScene, flatScene, flatScene]],
      uvCoverageMode: 'partial',
      hasFullUv: false,
      isMultiUnitStep: () => false,
    });
    expect(resPartial.passed).toBe(false);
    expect(resPartial.failures.some((f) => f.includes('partial UV mixing forbidden'))).toBe(true);
  });
});
