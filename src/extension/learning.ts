import { addCourse, checkMonth, courseView, isBusy, isRunnable, normalizeCourseUrl } from '../learning/domain.ts';
import type { Course, CourseView, LearningAction, LearningStartOptions } from '../learning/domain';
import type { RunStatus } from '../store/types';

export const LEARNING_KEY = 'vivapilot.courses.v1';

export interface LearningHost {
  read(): Promise<Course[]>;
  write(courses: Course[]): Promise<void>;
  runStatus(conversationId: string): Promise<RunStatus | null>;
  tabs?(conversationId: string): Promise<number[]>;
  start(courses: Course[], options: LearningStartOptions, bind: (id: string) => Promise<void>): Promise<void>;
  newId(): string;
  now(): string;
}

/** Only the worker owns this service. Panel requests share this queue, including the startup/binding write. */
export class LearningService {
  #tail: Promise<void> = Promise.resolve();
  #host: LearningHost;

  constructor(host: LearningHost) {
    this.#host = host;
  }

  #serial<T>(work: () => Promise<T>): Promise<T> {
    const result = this.#tail.then(work);
    this.#tail = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  async #views(courses: Course[]): Promise<CourseView[]> {
    const statuses = new Map<string, RunStatus | null>();
    await Promise.all(
      [...new Set(courses.flatMap(c => (c.conversationId ? [c.conversationId] : [])))].map(async id =>
        statuses.set(id, await this.#host.runStatus(id)),
      ),
    );
    const tabs = new Map<string, number[]>();
    if (this.#host.tabs)
      await Promise.all([...statuses.keys()].map(async id => tabs.set(id, await this.#host.tabs!(id))));
    return courses.map(c => ({
      ...courseView(c, c.conversationId ? (statuses.get(c.conversationId) ?? null) : null),
      ...(c.conversationId && tabs.has(c.conversationId) ? { tabs: tabs.get(c.conversationId) } : {}),
    }));
  }

  clear(): Promise<void> {
    return this.#serial(() => this.#host.write([]));
  }

  /** A conversation keeps its original course IDs even when a new batch replaces it or a course is removed. */
  assertOwnership(conversationId: string, courseIds: string[] | undefined): Promise<void> {
    if (!courseIds) return Promise.resolve();
    return this.#serial(async () => {
      const courses = await this.#host.read();
      if (
        !courseIds.length ||
        courseIds.some(id => !courses.some(c => c.id === id && c.conversationId === conversationId))
      )
        throw new Error('learning.error.retired');
    });
  }

  handle(action: LearningAction): Promise<CourseView[]> {
    return this.#serial(async () => {
      let courses = await this.#host.read();
      if (action.type === 'list') return this.#views(courses);
      if (action.type === 'add') {
        courses = addCourse(courses, action.input, this.#host.newId(), this.#host.now());
        await this.#host.write(courses);
      } else if (action.type === 'start') {
        checkMonth(action.month);
        if (!action.options.model) throw new Error('learning.error.model');
        const ids = [...new Set(action.ids)];
        if (!ids.length || ids.length > 20) throw new Error('learning.error.batch');
        const views = await this.#views(courses);
        const selected = ids.map(id => views.find(c => c.id === id));
        if (selected.some(c => !c || c.month !== action.month)) throw new Error('learning.error.missing');
        if (selected.some(c => !isRunnable(c!))) throw new Error('learning.error.busy');
        let bound = false;
        await this.#host.start(selected as CourseView[], action.options, async conversationId => {
          if (!conversationId || bound) throw new Error('learning.error.start');
          courses = courses.map(c => (ids.includes(c.id) ? { ...c, conversationId } : c));
          // Commit the binding before the model or the browser takes any course action.
          await this.#host.write(courses);
          bound = true;
        });
        if (!bound) throw new Error('learning.error.start');
      } else {
        const course = (await this.#views(courses)).find(c => c.id === action.id);
        if (!course) throw new Error('learning.error.missing');
        if (isBusy(course)) throw new Error('learning.error.busy');
        if (action.type === 'remove') courses = courses.filter(c => c.id !== action.id);
        else if (action.type === 'verify') {
          const evidence = action.evidence.trim();
          if (!evidence || evidence.length > 2000) throw new Error('learning.error.evidence');
          const sourceUrl = normalizeCourseUrl(action.sourceUrl);
          courses = courses.map(c =>
            c.id === action.id
              ? {
                  ...c,
                  verification: {
                    evidence,
                    sourceUrl,
                    checkedAt: this.#host.now(),
                    vivaSynced: action.vivaSynced === true,
                  },
                }
              : c,
          );
        }
        await this.#host.write(courses);
      }
      return this.#views(courses);
    });
  }
}
