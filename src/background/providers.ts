import { buildOpenRouterMessages } from '../shared/promptBuilder';
import type { GenerateRequest, GenerateResult, MissingInputChip } from '../shared/types';

export class ProviderError extends Error {
  code: 'NO_KEY' | 'RATE_LIMIT' | 'TIMEOUT' | 'AUTH_ERROR' | 'NETWORK_ERROR' | 'MALFORMED';
  constructor(
    code: 'NO_KEY' | 'RATE_LIMIT' | 'TIMEOUT' | 'AUTH_ERROR' | 'NETWORK_ERROR' | 'MALFORMED',
    message: string
  ) {
    super(message);
    this.code = code;
  }
}

export async function runDemoProvider(req: GenerateRequest): Promise<GenerateResult> {
  const start = Date.now();
  await new Promise((r) => setTimeout(r, 90));

  const trimmed = req.selectedText.trim();
  const citedSourceIds = req.passages.map((p) => p.id);

  // Workflow 1: Gmail email rewrite
  if (
    (req.actionId === 'make_professional' || req.actionId === 'rewrite') &&
    trimmed.toLowerCase().includes('build failed again')
  ) {
    let suggestion =
      'The build failed again. I’ll review the logs and share an update once I’ve identified the cause.';
    if (req.passages.some((p) => p.excerpt.includes('Build 142'))) {
      suggestion =
        'Build 142 passed Dev smoke checks, and UAT approval is currently pending. I’ll review the latest build logs and share an update once I’ve identified the cause.';
    }
    return {
      requestId: req.requestId,
      selectionId: req.selectionId,
      suggestion,
      citedSourceIds,
      provider: 'demo',
      model: 'workside-demo-v1',
      latencyMs: Date.now() - start,
    };
  }

  // Workflow 2: ChatGPT prompt improvement
  if (
    (req.actionId === 'improve_prompt' || req.actionId === 'add_detail') &&
    trimmed.toLowerCase().includes('jenkins')
  ) {
    const missingInputs: MissingInputChip[] = [
      {
        id: 'failed-stage-log',
        label: 'Add failed stage log',
        instruction: 'Include placeholder for the failed Jenkins stage console log.',
      },
      {
        id: 'jenkinsfile-excerpt',
        label: 'Add Jenkinsfile excerpt',
        instruction: 'Include placeholder for the relevant Jenkinsfile stage.',
      },
    ];

    const suggestion = [
      'Goal: Diagnose and fix my failing Jenkins pipeline without guessing the root cause before inspecting evidence.',
      '',
      'Context:',
      `- Current request: "${trimmed}"`,
      req.customInstruction ? `- Additional note: ${req.customInstruction}` : '- Environment: CI/CD pipeline on Jenkins.',
      '',
      'Constraints:',
      '- Leave root cause open until the missing evidence is provided.',
      '- Do not assume plugins, credentials, or agent labels that are not shown.',
      '',
      'Output Format:',
      '1. First three diagnostic steps to run right now.',
      '2. Verification criteria to confirm the pipeline is healthy after a fix.',
    ].join('\n');

    return {
      requestId: req.requestId,
      selectionId: req.selectionId,
      suggestion,
      missingInputs,
      citedSourceIds,
      provider: 'demo',
      model: 'workside-demo-v1',
      latencyMs: Date.now() - start,
    };
  }

  // Workflow 3: Explain / Next steps / General
  if (req.actionId === 'explain') {
    const suggestion = `Summary: ${trimmed}\n\nKey takeaway: This snippet describes the current status or event and should be reviewed with any attached context before taking action.`;
    return {
      requestId: req.requestId,
      selectionId: req.selectionId,
      suggestion,
      citedSourceIds,
      provider: 'demo',
      model: 'workside-demo-v1',
      latencyMs: Date.now() - start,
    };
  }

  if (req.actionId === 'next_steps') {
    const suggestion = [
      'Recommended next steps:',
      '1. Verify the exact scope and owner of the item.',
      '2. Check any attached release notes or logs for blockers.',
      '3. Share a brief status update with stakeholders.',
    ].join('\n');
    return {
      requestId: req.requestId,
      selectionId: req.selectionId,
      suggestion,
      citedSourceIds,
      provider: 'demo',
      model: 'workside-demo-v1',
      latencyMs: Date.now() - start,
    };
  }

  if (req.actionId === 'shorten') {
    const words = trimmed.split(/\s+/);
    const short = words.length > 14 ? words.slice(0, 14).join(' ') + '.' : trimmed;
    return {
      requestId: req.requestId,
      selectionId: req.selectionId,
      suggestion: short,
      citedSourceIds,
      provider: 'demo',
      model: 'workside-demo-v1',
      latencyMs: Date.now() - start,
    };
  }

  // Default deterministic rewrite
  const passageNote =
    req.passages.length > 0
      ? ` (${req.passages.map((p) => p.excerpt).join(' ')})`
      : '';
  const suggestion = `${trimmed}${passageNote}`;

  return {
    requestId: req.requestId,
    selectionId: req.selectionId,
    suggestion,
    citedSourceIds,
    provider: 'demo',
    model: 'workside-demo-v1',
    latencyMs: Date.now() - start,
  };
}

export async function runOpenRouterProvider(
  req: GenerateRequest,
  apiKey: string,
  model: string,
  timeoutMs = 25000
): Promise<GenerateResult> {
  if (!apiKey.trim()) {
    throw new ProviderError('NO_KEY', 'Connect an OpenRouter API key in Workside Settings.');
  }

  const start = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const messages = buildOpenRouterMessages(req);
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey.trim()}`,
        'HTTP-Referer': 'https://workside.local',
        'X-Title': 'Workside',
      },
      body: JSON.stringify({
        model: model || 'google/gemini-2.0-flash-001',
        messages,
        temperature: 0.3,
      }),
      signal: controller.signal,
    });

    if (response.status === 401 || response.status === 403) {
      throw new ProviderError('AUTH_ERROR', 'OpenRouter rejected the API key. Check your key in Settings.');
    }
    if (response.status === 429) {
      throw new ProviderError('RATE_LIMIT', 'OpenRouter rate limit reached. Retry in a moment or Copy prompt.');
    }
    if (!response.ok) {
      throw new ProviderError('NETWORK_ERROR', `OpenRouter returned status ${response.status}.`);
    }

    const data = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      model?: string;
    };

    const rawContent = data.choices?.[0]?.message?.content?.trim();
    if (!rawContent) {
      throw new ProviderError('MALFORMED', 'OpenRouter returned an empty response.');
    }

    // Parse structured JSON if present, otherwise use plain text
    let suggestion = rawContent;
    let missingInputs: MissingInputChip[] | undefined;
    let citedSourceIds: string[] | undefined;

    const cleaned = rawContent.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
    if (cleaned.startsWith('{')) {
      try {
        const parsed = JSON.parse(cleaned) as {
          suggestion?: string;
          missingInputs?: MissingInputChip[];
          citedSourceIds?: string[];
        };
        if (typeof parsed.suggestion === 'string' && parsed.suggestion.trim()) {
          suggestion = parsed.suggestion.trim();
          missingInputs = Array.isArray(parsed.missingInputs) ? parsed.missingInputs.slice(0, 2) : undefined;
          citedSourceIds = Array.isArray(parsed.citedSourceIds) ? parsed.citedSourceIds : undefined;
        }
      } catch {
        // Fallback to rawContent as plain text
      }
    }

    return {
      requestId: req.requestId,
      selectionId: req.selectionId,
      suggestion,
      missingInputs,
      citedSourceIds,
      provider: 'openrouter',
      model: data.model || model,
      latencyMs: Date.now() - start,
    };
  } catch (err) {
    if (err instanceof ProviderError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ProviderError('TIMEOUT', 'Request timed out. Retry or use Copy prompt.');
    }
    throw new ProviderError('NETWORK_ERROR', 'Network error calling OpenRouter. Retry or use Copy prompt.');
  } finally {
    clearTimeout(timer);
  }
}
