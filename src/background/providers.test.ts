import { describe, expect, it } from 'vitest';
import { runDemoProvider, runOpenRouterProvider, ProviderError } from './providers';

describe('providers', () => {
  it('demo provider rewrites Gmail email workflow', async () => {
    const res = await runDemoProvider({
      requestId: 'req-1',
      selectionId: 'sel-1',
      selectedText: 'Build failed again. I’ll check it and update you.',
      surface: 'email',
      actionId: 'make_professional',
      passages: [],
    });
    expect(res.suggestion).toBe(
      'The build failed again. I’ll review the logs and share an update once I’ve identified the cause.'
    );
  });

  it('demo provider improves Jenkins prompt with missing input chips', async () => {
    const res = await runDemoProvider({
      requestId: 'req-2',
      selectionId: 'sel-2',
      selectedText: 'Fix my Jenkins pipeline.',
      surface: 'prompt',
      actionId: 'improve_prompt',
      passages: [],
    });
    expect(res.suggestion).toContain('Goal:');
    expect(res.suggestion).toContain('Output Format:');
    expect(res.missingInputs?.length).toBe(2);
  });

  it('openrouter provider throws NO_KEY when apiKey is empty', async () => {
    await expect(
      runOpenRouterProvider(
        {
          requestId: 'req-3',
          selectionId: 'sel-3',
          selectedText: 'Hello',
          surface: 'general',
          actionId: 'rewrite',
          passages: [],
        },
        '',
        'google/gemini-2.0-flash-001'
      )
    ).rejects.toThrow(ProviderError);
  });
});
