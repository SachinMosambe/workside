import type { SelectionSnapshot, SurfaceContext } from '../shared/types';

export interface CapturedTarget {
  snapshot: SelectionSnapshot;
  element: HTMLElement | null;
  editorKind: 'textarea' | 'input' | 'contenteditable' | 'readonly';
  startOffset?: number;
  endOffset?: number;
  range?: Range;
}

export function hashText(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

function detectSurface(
  el: HTMLElement | null,
  url: string,
  editorKind: 'textarea' | 'input' | 'contenteditable' | 'readonly'
): SurfaceContext {
  if (editorKind === 'readonly') return 'readonly';
  const lowerUrl = url.toLowerCase();
  const label = (
    (el?.getAttribute('aria-label') || '') +
    ' ' +
    (el?.getAttribute('placeholder') || '') +
    ' ' +
    (el?.id || '')
  ).toLowerCase();

  if (
    lowerUrl.includes('chatgpt.com') ||
    lowerUrl.includes('chat.openai.com') ||
    label.includes('prompt') ||
    label.includes('message chatgpt') ||
    label.includes('ask anything')
  ) {
    return 'prompt';
  }

  if (
    lowerUrl.includes('mail.google.com') ||
    label.includes('message body') ||
    label.includes('email') ||
    label.includes('compose')
  ) {
    return 'email';
  }

  return 'general';
}

function isTextInput(el: Element | null): el is HTMLTextAreaElement | HTMLInputElement {
  if (!el) return false;
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) {
    const type = (el.type || 'text').toLowerCase();
    return ['text', 'search', 'email', 'url', 'tel'].includes(type);
  }
  return false;
}

function findContentEditableRoot(node: Node | null): HTMLElement | null {
  let curr: Node | null = node;
  while (curr && curr !== document.body) {
    if (curr instanceof HTMLElement && curr.isContentEditable) {
      // Walk up to the outermost contenteditable root
      let root = curr;
      while (root.parentElement && root.parentElement.isContentEditable) {
        root = root.parentElement;
      }
      return root;
    }
    curr = curr.parentNode;
  }
  return null;
}

export function captureSelection(): CapturedTarget | null {
  const active = document.activeElement;

  // Exclude password fields explicitly
  if (active instanceof HTMLInputElement && active.type.toLowerCase() === 'password') {
    return null;
  }

  const url = window.location.href;
  const title = document.title;

  // 1. Textarea or text input
  if (isTextInput(active)) {
    const start = active.selectionStart ?? 0;
    const end = active.selectionEnd ?? 0;
    const selectedText = active.value.slice(start, end);
    if (!selectedText.trim()) return null;

    const rect = active.getBoundingClientRect();
    const canReplace = !active.readOnly && !active.disabled;
    const surface = detectSurface(active, url, active instanceof HTMLTextAreaElement ? 'textarea' : 'input');

    return {
      snapshot: {
        id: crypto.randomUUID(),
        selectedText,
        surface,
        editorKind: active instanceof HTMLTextAreaElement ? 'textarea' : 'input',
        canReplace,
        isPassword: false,
        beforeContext: active.value.slice(Math.max(0, start - 40), start),
        afterContext: active.value.slice(end, end + 40),
        fullTextHash: hashText(active.value),
        anchorRect: {
          top: rect.top,
          left: rect.left,
          bottom: rect.bottom,
          right: rect.right,
          width: rect.width,
          height: rect.height,
        },
        pageUrl: url,
        pageTitle: title,
        capturedAt: Date.now(),
      },
      element: active,
      editorKind: active instanceof HTMLTextAreaElement ? 'textarea' : 'input',
      startOffset: start,
      endOffset: end,
    };
  }

  // 2. ContentEditable or Read-only selection
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return null;

  const range = sel.getRangeAt(0);
  const selectedText = range.toString();
  if (!selectedText.trim()) return null;

  const editableRoot = findContentEditableRoot(range.commonAncestorContainer);
  const editorKind = editableRoot ? 'contenteditable' : 'readonly';
  const canReplace = Boolean(editableRoot);
  const surface = detectSurface(editableRoot, url, editorKind);

  let rect = range.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0 && editableRoot) {
    rect = editableRoot.getBoundingClientRect();
  }

  const fullText = editableRoot ? editableRoot.textContent || '' : selectedText;

  return {
    snapshot: {
      id: crypto.randomUUID(),
      selectedText,
      surface,
      editorKind,
      canReplace,
      isPassword: false,
      beforeContext: '',
      afterContext: '',
      fullTextHash: hashText(fullText),
      anchorRect: {
        top: rect.top,
        left: rect.left,
        bottom: rect.bottom,
        right: rect.right,
        width: rect.width,
        height: rect.height,
      },
      pageUrl: url,
      pageTitle: title,
      capturedAt: Date.now(),
    },
    element: editableRoot,
    editorKind,
    range: range.cloneRange(),
  };
}

export function isTargetStale(target: CapturedTarget): boolean {
  if (!target.snapshot.canReplace || !target.element) {
    return false;
  }
  if (!target.element.isConnected) {
    return true;
  }

  if (target.editorKind === 'textarea' || target.editorKind === 'input') {
    const el = target.element as HTMLTextAreaElement | HTMLInputElement;
    const start = target.startOffset ?? 0;
    const end = target.endOffset ?? 0;
    if (hashText(el.value) !== target.snapshot.fullTextHash) {
      return true;
    }
    if (el.value.slice(start, end) !== target.snapshot.selectedText) {
      return true;
    }
    return false;
  }

  if (target.editorKind === 'contenteditable' && target.range) {
    const currentText = target.element.textContent || '';
    if (hashText(currentText) !== target.snapshot.fullTextHash) {
      return true;
    }
    if (target.range.toString() !== target.snapshot.selectedText) {
      return true;
    }
    return false;
  }

  return true;
}

export function applyReplacement(
  target: CapturedTarget,
  newText: string
): { ok: boolean; reason?: string } {
  if (!target.snapshot.canReplace || !target.element) {
    return { ok: false, reason: 'Target is read-only.' };
  }

  if (isTargetStale(target)) {
    return { ok: false, reason: 'Selection changed. Copy this suggestion or select the text again.' };
  }

  const el = target.element;

  if (target.editorKind === 'textarea' || target.editorKind === 'input') {
    const inputEl = el as HTMLTextAreaElement | HTMLInputElement;
    const start = target.startOffset ?? 0;
    const end = target.endOffset ?? 0;

    inputEl.focus();
    inputEl.setSelectionRange(start, end);

    // Try execCommand first so native browser Undo (Ctrl+Z) works
    let inserted = false;
    try {
      inserted = document.execCommand('insertText', false, newText);
    } catch {
      inserted = false;
    }

    if (!inserted) {
      inputEl.setRangeText(newText, start, end, 'end');
      inputEl.dispatchEvent(new Event('input', { bubbles: true }));
      inputEl.dispatchEvent(new Event('change', { bubbles: true }));
    }

    return { ok: true };
  }

  if (target.editorKind === 'contenteditable' && target.range) {
    el.focus();
    const sel = window.getSelection();
    if (!sel) return { ok: false, reason: 'Selection unavailable.' };
    sel.removeAllRanges();
    sel.addRange(target.range);

    let inserted = false;
    try {
      inserted = document.execCommand('insertText', false, newText);
    } catch {
      inserted = false;
    }

    if (!inserted) {
      target.range.deleteContents();
      const textNode = document.createTextNode(newText);
      target.range.insertNode(textNode);
      target.range.setStartAfter(textNode);
      target.range.collapse(true);
      sel.removeAllRanges();
      sel.addRange(target.range);
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }

    return { ok: true };
  }

  return { ok: false, reason: 'Unsupported editor.' };
}
