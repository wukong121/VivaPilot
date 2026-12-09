import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Capture } from '../perception/capture';
import { buildObservation } from '../perception/observe';
import { RefRegistry } from '../refs';

const load = (): Capture =>
  JSON.parse(readFileSync(`${__dirname}/payloads/video-presentational.capture.json`, 'utf8')) as Capture;

describe('video controls inside presentational iframes', () => {
  it('keeps the captured player under both frame owners and binds its controls to the leaf document', () => {
    const capture = load();
    const registry = new RefRegistry('v');
    const result = buildObservation(capture, registry, { mode: 'all', budget: 30_000 });
    const play = result.entries.find(e => e.name === 'Play video');
    expect(play).toBeDefined();
    expect(result.body).toContain('slider "Video progress"');
    expect(result.body).toContain('combobox "Playback speed"');
    expect(result.unplaced).toEqual([]);
    expect(registry.get(play!.ref)?.frameId).toBe(capture.frames[2].frameId);
    expect(registry.get(play!.ref)?.loaderId).toBe(capture.frames[2].loaderId);
  });

  it('still hides content whose owner is excluded from accessibility by aria-hidden', () => {
    const capture = load();
    const owner = capture.frames[0].nodes.find(n => n.role?.value === 'IframePresentational')!;
    owner.ignored = true;
    owner.ignoredReasons = [{ name: 'ariaHiddenSubtree', value: { type: 'boolean', value: true } }];
    const result = buildObservation(capture, new RefRegistry('v'), { mode: 'all', budget: 30_000 });
    expect(result.body).not.toContain('Play video');
    expect(result.unplaced).toContainEqual({
      frameId: capture.frames[0].frameId,
      backendNodeId: owner.backendDOMNodeId,
    });
    expect(result.status).toBe('partial');
  });
});
