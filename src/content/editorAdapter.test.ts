import { describe, expect, it, beforeEach } from 'vitest';
import { applyReplacement, captureSelection, isTargetStale } from './editorAdapter';

describe('editorAdapter', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('captures and replaces partial selection with repeated words in textarea', () => {
    const ta = document.createElement('textarea');
    ta.value = 'test one and test two';
    document.body.appendChild(ta);
    ta.focus();
    // Select the second "test"
    ta.setSelectionRange(13, 17);

    const captured = captureSelection();
    expect(captured).not.toBeNull();
    expect(captured!.snapshot.selectedText).toBe('test');
    expect(captured!.snapshot.canReplace).toBe(true);

    const res = applyReplacement(captured!, 'check');
    expect(res.ok).toBe(true);
    expect(ta.value).toBe('test one and check two');
  });

  it('excludes password fields', () => {
    const pw = document.createElement('input');
    pw.type = 'password';
    pw.value = 'secret123';
    document.body.appendChild(pw);
    pw.focus();
    pw.setSelectionRange(0, 6);

    const captured = captureSelection();
    expect(captured).toBeNull();
  });

  it('detects stale target when editor value changes during generation', () => {
    const ta = document.createElement('textarea');
    ta.value = 'Build failed again.';
    document.body.appendChild(ta);
    ta.focus();
    ta.setSelectionRange(0, 19);

    const captured = captureSelection();
    expect(captured).not.toBeNull();
    expect(isTargetStale(captured!)).toBe(false);

    // User edits the textarea while generation is in flight
    ta.value = 'Build passed!';
    expect(isTargetStale(captured!)).toBe(true);

    const res = applyReplacement(captured!, 'The build failed again.');
    expect(res.ok).toBe(false);
    expect(ta.value).toBe('Build passed!');
  });
});
