// Real HTML media playback behind cross-site iframe wrappers; no external media or course records.
import type { Result, ScreenshotData } from '@src/browser-control';
import { FIXTURE_ORIGIN } from '../fixtures-config';
import { assert, evaluate, sleep } from '../checks/helpers';
import { defineScenario, outcome } from './registry';
import type { ScenarioContext } from './registry';
import { attach } from '../spike-session';

function check(result: Result): void {
  assert(result.ok, result.text);
}

async function openPlayer(ctx: ScenarioContext, query: string): Promise<void> {
  const tabId = await ctx.open(`${FIXTURE_ORIGIN}/d-course-video.html?${query}`);
  const attachment = await attach(tabId);
  const expectedFrames = Number(new URLSearchParams(query).get('depth') ?? 0) + 1;
  for (let i = 0; i < 100; i++) {
    if (await evaluate<boolean>(tabId, undefined, 'globalThis.courseReady === true')) {
      const frames = await attachment.topology.frames();
      if (frames.length === expectedFrames && frames.every(f => f.loaderId && f.url.includes('d-course-video.html')))
        return;
    }
    await sleep(100);
  }
  throw new Error('The fixture media did not finish loading');
}

async function observePlayer(ctx: ScenarioContext, query: string): Promise<Result> {
  await openPlayer(ctx, query);
  const snapshot = await ctx.call('snapshot');
  check(snapshot);
  assert(
    snapshot.page?.snapshot?.includes('button "Play video"'),
    `Player missing: ${snapshot.text}; capture: ${JSON.stringify(snapshot.data)}`,
  );
  return snapshot;
}

defineScenario({
  id: 'D-video-presentational',
  set: 'D',
  title: 'play and seek in a video inside presentational cross-site frames',
  covers: 'presentational iframe owners retain visible player controls and screenshots, with real media events',
  async run(ctx) {
    await observePlayer(ctx, 'depth=2&presentation=1');
    const shot = await ctx.call('screenshot');
    check(shot);
    const data = shot.data as ScreenshotData;
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${data.base64}`)).blob());
    const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
    const g = canvas.getContext('2d')!;
    g.drawImage(bitmap, 0, 0);
    const pixels = g.getImageData(0, 0, bitmap.width, bitmap.height).data;
    let masked = 0;
    for (let i = 0; i < pixels.length; i += 4)
      if (pixels[i] === 156 && pixels[i + 1] === 163 && pixels[i + 2] === 175) masked++;
    bitmap.close();
    assert(masked < 100, `Player screenshot contains ${masked} masking pixels`);
    check(await ctx.call('click', { target: { role: 'button', name: 'Play video' } }));
    check(
      await ctx.call('wait', { target: { role: 'button', name: 'Pause video' }, state: 'visible', timeoutMs: 3000 }),
    );
    check(await ctx.call('press', { target: { role: 'slider', name: 'Video progress' }, keys: 'End' }));
    check(
      await ctx.call('wait', { target: { role: 'button', name: 'Next lesson' }, state: 'enabled', timeoutMs: 5000 }),
    );
    const end = await ctx.call('snapshot');
    return outcome(
      'video starts and an enabled seek control reaches the end',
      end.text,
      end.text.includes('Video ended'),
    );
  },
});

defineScenario({
  id: 'D-video-deep-speed',
  set: 'D',
  title: 'play a deeply nested video with seeking disabled at the highest available speed and wait',
  covers: 'six-level player capture, disabled seek protection, playback speed and waiting for actual ended',
  async run(ctx) {
    await observePlayer(ctx, 'depth=6&seek=0');
    check(await ctx.call('click', { target: { role: 'button', name: 'Play video' } }));
    const blocked = await ctx.call('press', {
      target: { role: 'slider', name: 'Video progress' },
      keys: 'End',
      timeoutMs: 300,
    });
    assert(
      !blocked.ok && blocked.error?.code === 'DISABLED' && blocked.error.delivered === false,
      `Expected a disabled control with no delivered input: ${blocked.text}`,
    );
    check(await ctx.call('set', { target: { role: 'combobox', name: 'Playback speed' }, value: '4' }));
    check(
      await ctx.call('wait', { target: { role: 'button', name: 'Next lesson' }, state: 'enabled', timeoutMs: 10_000 }),
    );
    const end = await ctx.call('snapshot');
    check(end);
    assert(end.text.includes('Video ended'), end.text);
    assert(end.text.includes('Playback rate 4'), `Media rate was not changed: ${end.text}`);
    check(await ctx.call('click', { target: { role: 'button', name: 'Next lesson' } }));
    const advanced = await ctx.call('snapshot');
    check(advanced);
    return outcome(
      'disabled seek stays blocked; speed 4 finishes real playback before navigation',
      advanced.text,
      advanced.text.includes('Lesson advanced'),
    );
  },
});

defineScenario({
  id: 'D-video-frame-limit',
  set: 'D',
  title: 'an over-deep frame stays bounded and its grey screenshot is explained',
  covers: 'bounded frame reading and explicit screenshot masking diagnostics',
  async run(ctx) {
    await openPlayer(ctx, 'depth=9&sameSite=1');
    const snapshot = await ctx.call('snapshot');
    check(snapshot);
    assert(!snapshot.text.includes('Play video'), 'The frame depth budget was ignored');
    const shot = await ctx.call('screenshot');
    check(shot);
    return outcome(
      'screenshot explains omitted frame content',
      shot.text,
      shot.text.includes('nested deeper than') && shot.text.includes('Grey rectangles'),
    );
  },
});
