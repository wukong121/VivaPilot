import { writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { createModel } from '../providers';
import { streamTurn } from '../stream';

const PROBE_IMAGE =
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEUlEQVR4nGO4YGCAFTEMLQkA2ntMAeuWKpoAAAAASUVORK5CYII=';

// Opt-in synthetic gateway check: no course data, cookies, browser actions, or automatic paid test calls.
it.skipIf(process.env.VIVAPILOT_LIVE_PROBE !== '1')(
  'configured Responses SDK supports Low, image and streamed tools',
  async () => {
    const apiKey = process.env.VIVAPILOT_PROBE_API_KEY;
    const baseUrl = process.env.VIVAPILOT_PROBE_BASE_URL;
    const modelName = process.env.VIVAPILOT_PROBE_MODEL;
    if (!apiKey || !baseUrl || !modelName)
      throw new Error('Set VIVAPILOT_PROBE_API_KEY, VIVAPILOT_PROBE_BASE_URL and VIVAPILOT_PROBE_MODEL');
    let sentLow = false;
    const chat = createModel(
      { kind: 'openai', modelName, baseUrl, apiKey },
      {
        fetch: async (url, init) => {
          if (typeof init?.body === 'string') {
            const body = JSON.parse(init.body);
            sentLow = body.model === modelName && body.reasoning?.effort === 'low' && body.store === false;
          }
          return fetch(url, init);
        },
      },
    );
    const result = await streamTurn({
      chat,
      system: 'Call report_status with status ok and the colour of the square. Do not write text.',
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: 'Report this synthetic square.' },
            { type: 'file', data: PROBE_IMAGE, mediaType: 'image/png' },
          ],
        },
      ],
      tools: {
        report_status: {
          description: 'Report the synthetic test result; no external action.',
          parameters: {
            type: 'object',
            properties: { status: { type: 'string', enum: ['ok'] }, colour: { type: 'string' } },
            required: ['status', 'colour'],
            additionalProperties: false,
          },
        },
      },
      toolChoice: 'required',
      reasoning: 'low',
      maxOutputTokens: 1024,
      fallback: false,
      retry: { attempts: 1, baseMs: 0, maxMs: 0 },
      signal: AbortSignal.timeout(45000),
    });
    const success = result.toolCalls.some(
      c =>
        c.toolName === 'report_status' &&
        !c.invalid &&
        (c.input as { status?: string; colour?: string }).status === 'ok' &&
        (c.input as { colour?: string }).colour?.toLowerCase() === 'red',
    );
    const report = {
      test: 'VivaPilot provider + Responses SDK + Low + image + streamed tool',
      ok: success && sentLow && !result.error && !result.reasoningIgnored,
      sentLow,
      reasoningIgnored: result.reasoningIgnored ?? false,
      finish: result.finish,
      status: result.error?.status,
      durationMs: result.durationMs,
      usage: result.usage,
    };
    writeFileSync('../sdk-probe.json', JSON.stringify(report, null, 2));
    expect(report.ok).toBe(true);
  },
  60000,
);
