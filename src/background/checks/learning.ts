// A local fixture check. Course URLs are stored as sample data and blocked before any navigation.
import { LEARNING_KEY } from '@src/extension/learning';
import type { Course } from '@src/learning/domain';
import { defineCheck } from './registry';
import { panel, scriptReplies, seedFixtureModel } from './panel-chat';
import { sleep, waitForLoad } from './helpers';
import { FIXTURE_ORIGIN } from '../fixtures-config';
import { runManager } from '@src/extension/index';
import type { PanelConnection } from '@src/extension/run-manager';
import type { PanelCommand, PanelEvent } from '@src/ui/protocol';
import {
  appendEntry,
  createConversation,
  deleteConversation,
  getRun,
  getConversation,
  putRun,
  updateConversation,
} from '@src/store/conversations';
import { EMPTY_GUARDS, ZERO_USAGE } from '@src/store/types';

defineCheck({
  name: 'learning-workspace',
  title: 'VivaPilot learning workspace',
  description:
    'Local fixture: add, deduplicate, persist, refuse a blocked start, and record explicit verification through the panel.',
  async run() {
    if (!import.meta.env.WXT_AUTORUN_URL) throw new Error('This check requires an isolated autorun build');
    await seedFixtureModel();
    const coursesBefore = (await chrome.storage.local.get(LEARNING_KEY))[LEARNING_KEY] ?? [];
    await chrome.storage.local.set({ [LEARNING_KEY]: [] });
    const rulesBefore = (await chrome.storage.local.get('nb.siteRules'))['nb.siteRules'] ?? {};
    await chrome.storage.local.set({
      'nb.siteRules': {
        ...rulesBefore,
        'learningpath.microsoft.com': { rule: 'block', setAt: new Date().toISOString() },
      },
    });
    // Headless Chrome may defer a newly created background tab until it is activated.
    const page = await chrome.tabs.create({ url: `${FIXTURE_ORIGIN}/c-text.html`, active: true });
    const loadedPage = await waitForLoad(page.id!);
    if (!loadedPage.url?.startsWith(FIXTURE_ORIGIN)) throw new Error('Fixture page did not finish loading');
    const win = (await chrome.windows.create({
      url: chrome.runtime.getURL(`/sidepanel.html#tab=${page.id}`),
      width: 500,
      height: 1000,
      focused: true,
    }))!;
    await chrome.windows.update(win.id!, { width: 500, height: 1000 });
    const view = win.tabs![0];
    await waitForLoad(view.id!);
    await chrome.tabs.setZoom(view.id!, 1.25);
    await sleep(900);
    const id = page.id!;
    const readRows = async () => ((await chrome.storage.local.get(LEARNING_KEY))[LEARNING_KEY] ?? []) as Course[];
    const wait = async (text: string) => {
      for (let n = 0; n < 50; n++) {
        const state = await panel(id, 'read');
        if (state.body.includes(text)) return state;
        await sleep(100);
      }
      throw new Error(`Learning panel did not show: ${text}`);
    };
    const fill = async (label: string, text: string) => {
      if (!(await panel(id, 'fill', { label, text })).ok) throw new Error(`Missing field: ${label}`);
      await sleep(80);
    };
    try {
      await panel(id, 'click', { label: 'VivaPilot courses' });
      await wait('No courses for this month');
      await fill('Month', '2026-12');
      await fill('Course title', 'Fixture course with a deliberately long title that must wrap in a narrow panel');
      await fill('Course URL', 'https://learningpath.microsoft.com/13538');
      await panel(id, 'click', { label: 'Add course' });
      await wait('Run pending courses (1)');
      if ((await readRows()).length !== 1) throw new Error('Course was not persisted');

      await fill('Course title', 'Same course');
      await fill('Course URL', 'https://learningpath.microsoft.com/13538/#chapter');
      await panel(id, 'click', { label: 'Add course' });
      await sleep(400);
      if ((await readRows()).length !== 1) throw new Error('Duplicate course was added');

      await panel(id, 'click', { label: 'Run pending courses (1)' });
      await wait('A course is on a site you blocked');
      if ((await readRows())[0].conversationId) throw new Error('Blocked course created a run');
      const fixtureUrl = (await chrome.tabs.get(id)).url;
      if (fixtureUrl !== loadedPage.url) throw new Error(`Blocked start changed the fixture URL: ${fixtureUrl}`);

      await panel(id, 'click', { label: 'Record verification' });
      await fill('Visible completion evidence', 'Synthetic fixture evidence only');
      await panel(id, 'click', { label: 'Confirm platform completion' });
      await wait('Platform completion verified');
      if (!(await readRows())[0].verification || (await readRows())[0].verification?.vivaSynced)
        throw new Error('Platform and Viva states were conflated');

      await chrome.tabs.reload(view.id!);
      await waitForLoad(view.id!);
      await sleep(700);
      await panel(id, 'click', { label: 'VivaPilot courses' });
      await fill('Month', '2026-12');
      await wait('Synthetic fixture evidence only');
      const layout = (await chrome.runtime.sendMessage({ nbTest: 'panel', tabId: id, op: 'layout' })) as {
        scrollWidth: number;
        clientWidth: number;
        innerWidth: number;
      };
      if (layout.innerWidth > 420 || layout.scrollWidth > layout.clientWidth + 1)
        throw new Error(`Narrow course panel overflows: ${JSON.stringify(layout)}`);
      await panel(id, 'click', { label: 'Record verification', scroll: true });
      await sleep(100);
      const image = await chrome.tabs.captureVisibleTab(view.windowId, { format: 'png' });
      await chrome.storage.local.set({ 'nb.providers': [] });
      const withoutModel = await wait('Configure and select a model first');
      if (!withoutModel.disabled?.includes('Read my assignments'))
        throw new Error('Missing model did not disable execution');
      return {
        stored: true,
        deduplicated: true,
        blockedBeforeNavigation: true,
        verificationSeparate: true,
        survivedReload: true,
        narrowLayout: layout,
        missingModelDisabled: true,
        image,
      };
    } finally {
      await chrome.storage.local.set({ 'nb.siteRules': rulesBefore, [LEARNING_KEY]: coursesBefore });
      await chrome.tabs.remove(view.id!).catch(() => undefined);
      await chrome.tabs.remove(page.id!).catch(() => undefined);
    }
  },
});

defineCheck({
  name: 'learning-run',
  title: 'Learning batch through the real worker and fixture model',
  description:
    'Bind before model work, refuse a duplicate, Stop, retry, and keep Done separate from course completion.',
  async run() {
    if (!import.meta.env.WXT_AUTORUN_URL) throw new Error('This check requires an isolated autorun build');
    await seedFixtureModel();
    const before = (await chrome.storage.local.get(LEARNING_KEY))[LEARNING_KEY] ?? [];
    const page = await chrome.tabs.create({ url: `${FIXTURE_ORIGIN}/c-text.html`, active: false });
    await waitForLoad(page.id!);
    const events: PanelEvent[] = [];
    const connection: PanelConnection = { tabId: page.id!, conversationId: null, sink: e => events.push(e) };
    runManager.connections.add(connection);
    const runs: string[] = [];
    const waitStatus = async (id: string, status: string) => {
      for (let n = 0; n < 80; n++) {
        if ((await getRun(id))?.status === status) return;
        await sleep(100);
      }
      throw new Error(`Learning run did not reach ${status}`);
    };
    const start = async () => {
      events.length = 0;
      await runManager.handle(connection, {
        type: 'learning',
        requestId: crypto.randomUUID(),
        action: {
          type: 'start',
          month: '2026-12',
          ids: ['local-course'],
          options: {
            tabId: page.id!,
            mode: 'ask',
            model: { providerId: 'fixture', model: 'fixture-model' },
            reasoning: 'low',
          },
        },
      });
    };
    try {
      // Seed a local-only URL directly for the fixture. The production add form still accepts only course hosts.
      await chrome.storage.local.set({
        [LEARNING_KEY]: [
          {
            id: 'local-course',
            title: 'Local fixture',
            url: `${FIXTURE_ORIGIN}/c-text.html`,
            month: '2026-12',
            createdAt: new Date().toISOString(),
          },
        ],
      });
      await scriptReplies([{ text: 'Slow fixture answer', delayMs: 5000 }]);
      await start();
      const first = connection.conversationId!;
      if (!first || !(await getConversation(first))?.learningCourseIds?.includes('local-course'))
        throw new Error('Course membership was not persisted before launch');
      runs.push(first);
      await waitStatus(first, 'running');
      await start();
      if (!events.some(e => e.type === 'learning-state' && e.error === 'learning.error.busy'))
        throw new Error('Duplicate course start was not refused');
      await runManager.handle(connection, { type: 'stop', conversationId: first });
      await waitStatus(first, 'stopped');
      await sleep(200);
      await scriptReplies([{ text: 'Synthetic course interaction ended.' }]);
      await start();
      const second = connection.conversationId!;
      if (!second || second === first) throw new Error('Stopped course did not create a new batch');
      runs.push(second);
      await waitStatus(second, 'done');
      events.length = 0;
      await runManager.handle(connection, { type: 'learning', requestId: 'final-list', action: { type: 'list' } });
      const state = events.find(e => e.type === 'learning-state' && e.requestId === 'final-list');
      if (state?.type !== 'learning-state' || state.courses?.[0].status !== 'review')
        throw new Error('Agent Done incorrectly marked the course completed');
      return { bound: true, duplicateRefused: true, stopped: true, retried: true, requiresVerification: true };
    } finally {
      for (const id of runs) await runManager.handle(connection, { type: 'stop', conversationId: id });
      connection.unsubscribe?.();
      runManager.connections.delete(connection);
      await chrome.tabs.remove(page.id!).catch(() => undefined);
      await chrome.storage.local.set({ [LEARNING_KEY]: before });
    }
  },
});

defineCheck({
  name: 'learning-retired-batch',
  title: 'Retired learning batches cannot restart from history',
  description: 'All user restart routes refuse a superseded batch without moving tabs or calling the model.',
  async run() {
    if (!import.meta.env.WXT_AUTORUN_URL) throw new Error('This check requires an isolated autorun build');
    await seedFixtureModel();
    const before = (await chrome.storage.local.get(LEARNING_KEY))[LEARNING_KEY] ?? [];
    const page = await chrome.tabs.create({ url: `${FIXTURE_ORIGIN}/c-text.html`, active: false });
    await waitForLoad(page.id!);
    const conversation = await createConversation({ mode: 'ask', tabs: [page.id!] });
    const events: PanelEvent[] = [];
    const connection: PanelConnection = { tabId: page.id!, conversationId: conversation.id, sink: e => events.push(e) };
    const now = new Date().toISOString();
    try {
      await updateConversation(conversation.id, { learningCourseIds: ['original-course'], status: 'interrupted' });
      const entry = await appendEntry(conversation.id, {
        type: 'message',
        message: { role: 'user', parts: [{ type: 'text', text: 'Read the local fixture.' }] },
      });
      await putRun({
        conversationId: conversation.id,
        runId: 'old-run',
        leafEntryId: entry.id,
        status: 'interrupted',
        steering: [],
        turns: 1,
        usage: ZERO_USAGE,
        debt: [],
        guards: EMPTY_GUARDS,
        tabs: [page.id!],
        startedAt: now,
        updatedAt: now,
      });
      await chrome.storage.local.set({
        [LEARNING_KEY]: [
          {
            id: 'original-course',
            title: 'Fixture',
            url: 'https://learningpath.microsoft.com/13538',
            month: '2026-12',
            createdAt: now,
            conversationId: 'replacement-batch',
          },
        ],
      });
      const commands: PanelCommand[] = [
        { type: 'resume', conversationId: conversation.id },
        { type: 'continue', conversationId: conversation.id },
        { type: 'retry', conversationId: conversation.id },
        { type: 'restart', conversationId: conversation.id, entryId: entry.id },
        {
          type: 'send',
          conversationId: conversation.id,
          tabId: page.id!,
          text: 'Continue',
          attachments: [],
          context: [],
          mode: 'ask',
          model: null,
          reasoning: 'low',
        },
      ];
      for (const command of commands) {
        events.length = 0;
        await runManager.handle(connection, command);
        if (!events.some(e => e.type === 'error' && e.message === 'learning.error.retired'))
          throw new Error(`Retired batch was not refused for ${command.type}`);
      }
      const requests = (await (await fetch(`${FIXTURE_ORIGIN}/__llm/requests`)).json()) as unknown[];
      if (requests.length || (await getRun(conversation.id))?.runId !== 'old-run')
        throw new Error('A retired batch reached the model or replaced its run');
      if ((await runManager.scope.conversationOf(page.id!)) === conversation.id)
        throw new Error('A retired batch took over the unrelated tab');
      return { refusedRoutes: commands.map(c => c.type), modelRequests: requests.length, historyPreserved: true };
    } finally {
      await chrome.storage.local.set({ [LEARNING_KEY]: before });
      await deleteConversation(conversation.id);
      await chrome.tabs.remove(page.id!).catch(() => undefined);
    }
  },
});
