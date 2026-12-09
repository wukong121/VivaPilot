import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as learning from '../../src/extension/learning.ts';

const input = { title: 'AI Flex Plan', url: 'https://learningpath.microsoft.com/13538', month: '2026-12' };
const options = { tabId: 12, mode: 'ask', model: { providerId: 'company', model: 'test' }, reasoning: 'low' };

function harness() {
  assert.equal(typeof learning.LearningService, 'function');
  let stored = [];
  const runs = new Map();
  const launched = [];
  let serial = 0;
  let failStart = false;
  const service = new learning.LearningService({
    read: async () => structuredClone(stored),
    write: async rows => {
      stored = structuredClone(rows);
    },
    runStatus: async id => runs.get(id) ?? null,
    start: async (courses, _options, bind) => {
      if (failStart) throw new Error('synthetic start failure');
      const id = `chat-${launched.length}`;
      await bind(id);
      launched.push(courses.map(c => c.id));
      runs.set(id, 'running');
    },
    newId: () => `course-${serial++}`,
    now: () => '2026-12-01T08:00:00.000Z',
  });
  return {
    service,
    runs,
    launched,
    rows: () => stored,
    fail: value => {
      failStart = value;
    },
  };
}

test('two panels adding and starting the same course do not lose rows or launch it twice', async () => {
  const h = harness();
  await Promise.all([
    h.service.handle({ type: 'add', input }),
    h.service.handle({ type: 'add', input: { ...input, url: 'https://learningpath.microsoft.com/222' } }),
  ]);
  assert.equal(h.rows().length, 2);
  const action = { type: 'start', ids: ['course-0'], month: '2026-12', options };
  const results = await Promise.allSettled([h.service.handle(action), h.service.handle(action)]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  assert.deepEqual(h.launched, [['course-0']]);
});

test('failed startup remains retryable and a completed batch still needs course evidence', async () => {
  const h = harness();
  await h.service.handle({ type: 'add', input });
  h.fail(true);
  await assert.rejects(h.service.handle({ type: 'start', ids: ['course-0'], month: '2026-12', options }));
  assert.equal(h.rows()[0].conversationId, undefined);
  h.fail(false);
  await h.service.handle({ type: 'start', ids: ['course-0'], month: '2026-12', options });
  h.runs.set('chat-0', 'done');
  assert.equal((await h.service.handle({ type: 'list' }))[0].status, 'review');
  await assert.rejects(
    h.service.handle({ type: 'verify', id: 'course-0', evidence: ' ', sourceUrl: input.url, vivaSynced: true }),
  );
  await h.service.handle({
    type: 'verify',
    id: 'course-0',
    evidence: 'Player shows Completed',
    sourceUrl: input.url,
    vivaSynced: false,
  });
  assert.equal((await h.service.handle({ type: 'list' }))[0].status, 'platform_completed');
  await assert.rejects(h.service.handle({ type: 'start', ids: ['course-0'], month: '2026-12', options }));
});

test('active courses cannot be deleted or verified and starts cannot cross months', async () => {
  const h = harness();
  await h.service.handle({ type: 'add', input });
  await assert.rejects(h.service.handle({ type: 'start', ids: ['course-0'], month: '2027-01', options }));
  await h.service.handle({ type: 'start', ids: ['course-0'], month: '2026-12', options });
  await assert.rejects(h.service.handle({ type: 'remove', id: 'course-0' }));
  await assert.rejects(
    h.service.handle({ type: 'verify', id: 'course-0', evidence: 'Completed', sourceUrl: input.url, vivaSynced: true }),
  );
  h.runs.set('chat-0', 'interrupted');
  assert.equal((await h.service.handle({ type: 'list' }))[0].status, 'interrupted');
  await h.service.handle({ type: 'remove', id: 'course-0' });
  assert.equal(h.rows().length, 0);
});

test('clearing learning data is serialized with writes and removes all courses', async () => {
  const h = harness();
  await h.service.handle({ type: 'add', input });
  await h.service.clear();
  assert.deepEqual(await h.service.handle({ type: 'list' }), []);
});

test('verification never hides a restarted live run or permits removing it', async () => {
  const h = harness();
  await h.service.handle({ type: 'add', input });
  await h.service.handle({ type: 'start', ids: ['course-0'], month: input.month, options });
  h.runs.set('chat-0', 'done');
  const verify = { type: 'verify', id: 'course-0', evidence: 'Completed', sourceUrl: input.url, vivaSynced: true };
  await h.service.handle(verify);
  h.runs.set('chat-0', 'running');
  assert.equal((await h.service.handle({ type: 'list' }))[0].status, 'running');
  await assert.rejects(h.service.handle({ type: 'remove', id: 'course-0' }), /learning.error.busy/);
  await assert.rejects(h.service.handle(verify), /learning.error.busy/);
});

test('superseded batches cannot resume, even after removal and re-adding the same URL', async () => {
  const h = harness();
  await h.service.handle({ type: 'add', input });
  await h.service.handle({ type: 'add', input: { ...input, url: 'https://learningpath.microsoft.com/222' } });
  await h.service.handle({ type: 'start', ids: ['course-0', 'course-1'], month: input.month, options });
  h.runs.set('chat-0', 'interrupted');
  await h.service.assertOwnership('chat-0', ['course-0', 'course-1']);
  // Replacing only one member retires the whole previous batch: it cannot safely replay its old prompt.
  await h.service.handle({ type: 'start', ids: ['course-0'], month: input.month, options });
  await assert.rejects(h.service.assertOwnership('chat-0', ['course-0', 'course-1']), /learning.error.retired/);
  await h.service.assertOwnership('chat-1', ['course-0']);
  h.runs.set('chat-1', 'stopped');
  await h.service.handle({ type: 'remove', id: 'course-0' });
  await h.service.handle({ type: 'add', input });
  await assert.rejects(h.service.assertOwnership('chat-1', ['course-0']), /learning.error.retired/);
  await h.service.assertOwnership('ordinary-chat', undefined);
});

test('ownership checks wait for in-flight replacement binding', async () => {
  const h = harness();
  await h.service.handle({ type: 'add', input });
  await h.service.handle({ type: 'start', ids: ['course-0'], month: input.month, options });
  h.runs.set('chat-0', 'interrupted');
  const replace = h.service.handle({ type: 'start', ids: ['course-0'], month: input.month, options });
  const resume = h.service.assertOwnership('chat-0', ['course-0']);
  await replace;
  await assert.rejects(resume, /learning.error.retired/);
});
