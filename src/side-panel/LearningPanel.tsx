import { useCallback, useEffect, useRef, useState } from 'react';
import { currentMonth, exportCourses, isBusy, isRunnable } from '@src/learning/domain';
import type { CourseView, LearningAction, LearningStartOptions } from '@src/learning/domain';
import { t } from '@src/ui/i18n';
import type { MessageKey } from '@src/ui/i18n';
import type { PanelClient } from './client';

const field = 'w-full min-w-0 rounded border border-nb-border bg-nb-bg px-2 py-1.5 text-sm text-nb-fg';
const button =
  'rounded border border-nb-border px-2 py-1 text-xs hover:bg-nb-surface disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-nb-accent';

export function LearningPanel({
  client,
  options,
  active,
  onReadAssigned,
  onOpen,
}: {
  client: PanelClient | null;
  options: Omit<LearningStartOptions, 'tabId'>;
  active: boolean;
  onReadAssigned(): void;
  onOpen(course: CourseView): void;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => currentMonth());
  const [courses, setCourses] = useState<CourseView[]>([]);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const last = useRef<{ id: string; type: LearningAction['type'] } | null>(null);
  const refresh = useCallback(
    () => client?.send({ type: 'learning', requestId: crypto.randomUUID(), action: { type: 'list' } }),
    [client],
  );

  useEffect(() => {
    if (!client) return;
    return client.onEvent(event => {
      if (event.type !== 'learning-state') return;
      if (event.courses) setCourses(event.courses);
      if (event.error) setError(event.error);
      if (event.requestId === last.current?.id) {
        if (!event.error && last.current.type === 'add') {
          setTitle('');
          setUrl('');
        }
        if (!event.error && last.current.type === 'start') setOpen(false);
        last.current = null;
        setPending(null);
      }
    });
  }, [client]);

  useEffect(() => {
    if (!open || !client) return;
    refresh();
    const timer = setInterval(refresh, 5000);
    return () => clearInterval(timer);
  }, [client, open, refresh]);

  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => {
      last.current = null;
      setPending(null);
      setError('learning.error.timeout');
      refresh();
    }, 30000);
    return () => clearTimeout(timer);
  }, [pending, refresh]);

  const send = (action: LearningAction) => {
    if (!client || pending) return;
    const id = crypto.randomUUID();
    setError(null);
    setPending(id);
    last.current = { id, type: action.type };
    client.send({ type: 'learning', requestId: id, action });
  };
  const shown = courses.filter(c => c.month === month);
  const eligible = shown.filter(isRunnable);
  const disabled = !!pending || !client;
  const run = (ids: string[]) =>
    client && send({ type: 'start', ids, month, options: { ...options, tabId: client.tabId } });
  const fillFromCurrentTab = async () => {
    if (!client) return;
    try {
      const tab = await chrome.tabs.get(client.tabId);
      setTitle(tab.title ?? '');
      setUrl(tab.url ?? '');
    } catch {
      setError('learning.error.connection');
    }
  };
  const download = () => {
    try {
      const data = exportCourses(courses, month);
      const objectUrl = URL.createObjectURL(new Blob([data], { type: 'application/json;charset=utf-8' }));
      Object.assign(document.createElement('a'), { href: objectUrl, download: `vivapilot-${month}.json` }).click();
      setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch {
      setError('learning.error.month');
    }
  };

  return (
    <section className="shrink-0 border-b border-nb-border text-nb-fg">
      <button
        type="button"
        className="flex w-full items-center justify-between px-3 py-2 text-left text-sm font-semibold hover:bg-nb-surface"
        aria-expanded={open}
        aria-controls="vivapilot-courses"
        onClick={() => setOpen(!open)}>
        <span>{t('learning.title')}</span>
        <span aria-hidden="true">{open ? '−' : '+'}</span>
      </button>
      {open ? (
        <div id="vivapilot-courses" className="max-h-[55vh] space-y-3 overflow-y-auto px-3 pb-3">
          <p className="text-xs text-nb-muted">{t('learning.hint')}</p>
          <div className="flex flex-wrap items-end gap-2">
            <label className="min-w-0 flex-1 text-xs">
              {t('learning.month')}
              <input
                type="month"
                aria-label={t('learning.month')}
                className={field}
                value={month}
                onChange={e => setMonth(e.target.value)}
                min="2000-01"
                max="2099-12"
              />
            </label>
            <button type="button" className={button} disabled={disabled} onClick={refresh}>
              {t('learning.refresh')}
            </button>
            <button type="button" className={button} disabled={!shown.length} onClick={download}>
              {t('learning.export')}
            </button>
          </div>
          <form
            className="space-y-2 rounded-lg border border-nb-border p-2"
            onSubmit={e => {
              e.preventDefault();
              send({ type: 'add', input: { title, url, month } });
            }}>
            <label className="block text-xs">
              {t('learning.courseTitle')}
              <input
                aria-label={t('learning.courseTitle')}
                className={field}
                value={title}
                required
                maxLength={200}
                onChange={e => setTitle(e.target.value)}
              />
            </label>
            <label className="block text-xs">
              {t('learning.url')}
              <input
                type="url"
                aria-label={t('learning.url')}
                className={field}
                value={url}
                required
                maxLength={2048}
                placeholder="https://learningpath.microsoft.com/…"
                onChange={e => setUrl(e.target.value)}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="submit" className={button} disabled={disabled || !month}>
                {t('learning.add')}
              </button>
              <button type="button" className={button} disabled={disabled} onClick={() => void fillFromCurrentTab()}>
                {t('learning.current')}
              </button>
            </div>
          </form>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={button}
              disabled={disabled || active || !options.model || !eligible.length}
              onClick={() => run(eligible.slice(0, 20).map(c => c.id))}>
              {t('learning.runBatch', { count: Math.min(20, eligible.length) })}
            </button>
            <button
              type="button"
              className={button}
              disabled={disabled || active || !options.model}
              onClick={onReadAssigned}>
              {t('learning.readAssigned')}
            </button>
          </div>
          {!options.model ? (
            <a
              className="block text-xs underline"
              href={chrome.runtime.getURL('/options.html#learning')}
              target="_blank"
              rel="noreferrer">
              {t('learning.noModel')}
            </a>
          ) : null}
          <p className="text-xs text-nb-muted">
            {t('learning.modeHint', { mode: options.mode === 'auto' ? 'Auto' : 'Ask' })}
          </p>
          {error ? (
            <p role="alert" className="text-xs text-red-700 dark:text-red-300">
              {t(error as MessageKey)}
            </p>
          ) : null}
          {!shown.length ? <p className="py-3 text-center text-xs text-nb-muted">{t('learning.empty')}</p> : null}
          <ul className="space-y-2" aria-label={t('learning.list')}>
            {shown.map(course => (
              <CourseCard
                key={course.id}
                course={course}
                disabled={disabled}
                active={active}
                hasModel={!!options.model}
                onAction={send}
                onRun={() => run([course.id])}
                onOpen={() => onOpen(course)}
              />
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function CourseCard({
  course,
  disabled,
  active,
  hasModel,
  onAction,
  onRun,
  onOpen,
}: {
  course: CourseView;
  disabled: boolean;
  active: boolean;
  hasModel: boolean;
  onAction(action: LearningAction): void;
  onRun(): void;
  onOpen(): void;
}) {
  const [verify, setVerify] = useState(false);
  const [evidence, setEvidence] = useState(course.verification?.evidence ?? '');
  const [sourceUrl, setSourceUrl] = useState(course.verification?.sourceUrl ?? course.url);
  const [synced, setSynced] = useState(course.verification?.vivaSynced ?? false);
  const busy = isBusy(course);
  return (
    <li className="space-y-2 rounded-lg border border-nb-border p-2 text-xs">
      <div className="break-words font-semibold">{course.title}</div>
      <a href={course.url} target="_blank" rel="noreferrer" className="block break-all text-nb-muted underline">
        {course.url}
      </a>
      <p role="status">{t(`learning.status.${course.status}` as MessageKey)}</p>
      <div className="flex flex-wrap gap-2">
        {isRunnable(course) ? (
          <button type="button" className={button} disabled={disabled || active || !hasModel} onClick={onRun}>
            {t('learning.run')}
          </button>
        ) : null}
        {course.conversationId ? (
          <button type="button" className={button} disabled={disabled || active} onClick={onOpen}>
            {t('learning.openRun')}
          </button>
        ) : null}
        <button type="button" className={button} disabled={disabled || busy} onClick={() => setVerify(!verify)}>
          {t('learning.verify')}
        </button>
        <button
          type="button"
          className={button}
          disabled={disabled || busy}
          onClick={() => onAction({ type: 'remove', id: course.id })}>
          {t('learning.remove')}
        </button>
      </div>
      {course.verification ? (
        <p className="break-words text-nb-muted">
          {course.verification.evidence} · {new Date(course.verification.checkedAt).toLocaleString()}
        </p>
      ) : null}
      {verify ? (
        <form
          className="space-y-2 border-t border-nb-border pt-2"
          onSubmit={e => {
            e.preventDefault();
            onAction({ type: 'verify', id: course.id, evidence, sourceUrl, vivaSynced: synced });
          }}>
          <p>{t('learning.verifyHint')}</p>
          <label className="block">
            {t('learning.evidence')}
            <textarea
              aria-label={t('learning.evidence')}
              className={field}
              required
              maxLength={2000}
              value={evidence}
              onChange={e => setEvidence(e.target.value)}
            />
          </label>
          <label className="block">
            {t('learning.sourceUrl')}
            <input
              aria-label={t('learning.sourceUrl')}
              className={field}
              type="url"
              required
              maxLength={2048}
              value={sourceUrl}
              onChange={e => setSourceUrl(e.target.value)}
            />
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={synced} onChange={e => setSynced(e.target.checked)} />
            {t('learning.synced')}
          </label>
          <button type="submit" className={button} disabled={disabled || busy}>
            {t('learning.saveVerification')}
          </button>
        </form>
      ) : null}
    </li>
  );
}
