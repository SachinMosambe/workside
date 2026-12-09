import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Maximize2,
  MoreHorizontal,
  RotateCcw,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { buildCopyPrompt } from '../shared/promptBuilder';
import type {
  ActionId,
  AttachedPassage,
  GenerateResult,
  SelectionSnapshot,
  SurfaceContext,
} from '../shared/types';

interface WorksideCardProps {
  snapshot: SelectionSnapshot;
  theme: 'system' | 'light' | 'dark';
  isStale: boolean;
  onClose: () => void;
  onReplace: (text: string) => void;
  onOpenSidePanel: (result?: GenerateResult, passages?: AttachedPassage[]) => void;
  onOpenSettings: () => void;
}

interface ActionDef {
  id: ActionId;
  label: string;
}

function getActionsForSurface(surface: SurfaceContext): {
  primary: ActionDef[];
  more: ActionDef[];
} {
  if (surface === 'email') {
    return {
      primary: [
        { id: 'make_professional', label: 'Make professional' },
        { id: 'shorten', label: 'Shorten' },
        { id: 'fix_grammar', label: 'Fix grammar' },
      ],
      more: [{ id: 'rewrite', label: 'Rewrite' }],
    };
  }
  if (surface === 'prompt') {
    return {
      primary: [
        { id: 'improve_prompt', label: 'Improve prompt' },
        { id: 'add_detail', label: 'Add detail' },
        { id: 'shorten', label: 'Shorten' },
      ],
      more: [{ id: 'rewrite', label: 'Rewrite' }],
    };
  }
  if (surface === 'readonly') {
    return {
      primary: [
        { id: 'explain', label: 'Explain' },
        { id: 'next_steps', label: 'Next steps' },
        { id: 'rewrite', label: 'Rewrite' },
      ],
      more: [],
    };
  }
  return {
    primary: [
      { id: 'rewrite', label: 'Rewrite' },
      { id: 'shorten', label: 'Shorten' },
      { id: 'fix_grammar', label: 'Fix grammar' },
    ],
    more: [
      { id: 'make_professional', label: 'Make professional' },
      { id: 'explain', label: 'Explain' },
    ],
  };
}

const SAMPLE_PASSAGE: AttachedPassage = {
  id: 'rel-142',
  title: 'release-notes.md',
  location: 'Line 14',
  excerpt: 'Build 142 passed Dev smoke checks. UAT approval is pending.',
};

export const WorksideCard: React.FC<WorksideCardProps> = ({
  snapshot,
  theme,
  isStale,
  onClose,
  onReplace,
  onOpenSidePanel,
  onOpenSettings,
}) => {
  const { primary, more } = useMemo(
    () => getActionsForSurface(snapshot.surface),
    [snapshot.surface]
  );

  const [showMore, setShowMore] = useState(false);
  const [activeAction, setActiveAction] = useState<ActionId | null>(null);
  const [customInstruction, setCustomInstruction] = useState('');
  const [passages, setPassages] = useState<AttachedPassage[]>([]);
  const [status, setStatus] = useState<
    'open' | 'generating' | 'preview' | 'error' | 'no_key'
  >('open');
  const [result, setResult] = useState<GenerateResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [announcement, setAnnouncement] = useState('');

  const activeRequestIdRef = useRef<string | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const firstActionRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    firstActionRef.current?.focus();
  }, []);

  const position = useMemo(() => {
    const cardWidth = Math.min(400, window.innerWidth - 24);
    const estimatedHeight = 320;
    const margin = 12;
    const { anchorRect } = snapshot;

    let left = Math.max(margin, Math.min(anchorRect.left, window.innerWidth - cardWidth - margin));
    let top = anchorRect.bottom + 8;

    if (top + estimatedHeight > window.innerHeight - margin) {
      const above = anchorRect.top - estimatedHeight - 8;
      if (above >= margin) {
        top = above;
      } else {
        top = Math.max(margin, window.innerHeight - estimatedHeight - margin);
      }
    }

    return { top, left };
  }, [snapshot]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onClose]);

  const runAction = async (
    actionId: ActionId,
    instructionOverride?: string,
    passagesOverride?: AttachedPassage[]
  ) => {
    const requestId = crypto.randomUUID();
    activeRequestIdRef.current = requestId;
    setActiveAction(actionId);
    setStatus('generating');
    setErrorMessage('');
    setAnnouncement('Generating suggestion...');

    try {
      const response = (await chrome.runtime.sendMessage({
        type: 'GENERATE_SUGGESTION',
        payload: {
          requestId,
          selectionId: snapshot.id,
          selectedText: snapshot.selectedText,
          surface: snapshot.surface,
          actionId,
          customInstruction: instructionOverride ?? (customInstruction.trim() || undefined),
          passages: passagesOverride ?? passages,
        },
      })) as {
        ok: boolean;
        result?: GenerateResult;
        errorCode?: string;
        error?: string;
      };

      // Discard late responses for canceled or superseded requests
      if (activeRequestIdRef.current !== requestId) return;

      if (response.ok && response.result) {
        setResult(response.result);
        setStatus('preview');
        setAnnouncement('Suggestion ready.');
      } else if (response.errorCode === 'NO_KEY') {
        setStatus('no_key');
        setErrorMessage(response.error || 'Connect an OpenRouter API key in Settings.');
      } else {
        setStatus('error');
        setErrorMessage(response.error || 'Could not generate suggestion.');
      }
    } catch {
      if (activeRequestIdRef.current !== requestId) return;
      setStatus('error');
      setErrorMessage('Extension background service unavailable.');
    }
  };

  const handleCancel = () => {
    activeRequestIdRef.current = null;
    setStatus(result ? 'preview' : 'open');
    setAnnouncement('Canceled.');
  };

  const handleCopy = async (text: string) => {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setAnnouncement('Copied to clipboard.');
    setTimeout(() => setCopied(false), 1500);
  };

  const handleCopyPrompt = () => {
    const prompt = buildCopyPrompt({
      requestId: 'copy-prompt',
      selectionId: snapshot.id,
      selectedText: snapshot.selectedText,
      surface: snapshot.surface,
      actionId: activeAction || 'rewrite',
      customInstruction: customInstruction.trim() || undefined,
      passages,
    });
    handleCopy(prompt);
  };

  const replaceLabel = snapshot.surface === 'prompt' ? 'Replace prompt' : 'Replace';
  const canApplyReplace = snapshot.canReplace && !isStale && status === 'preview' && Boolean(result);

  return (
    <div className="ws-root" data-theme={theme}>
      <div
        ref={cardRef}
        className="ws-card"
        role="dialog"
        aria-label="Workside writing assistant"
        style={{ top: `${position.top}px`, left: `${position.left}px` }}
      >
        <div className="ws-header">
          <div className="ws-brand">
            <Sparkles size={15} aria-hidden="true" />
            <span>Workside</span>
          </div>
          <div className="ws-header-actions">
            <button
              type="button"
              className="ws-icon-btn"
              title="Expand in side panel"
              aria-label="Expand in side panel"
              onClick={() => onOpenSidePanel(result || undefined, passages)}
            >
              <Maximize2 size={15} />
            </button>
            <button
              type="button"
              className="ws-icon-btn"
              title="Workside settings"
              aria-label="Workside settings"
              onClick={onOpenSettings}
            >
              <Settings size={15} />
            </button>
            <button
              type="button"
              className="ws-icon-btn"
              title="Close (Esc)"
              aria-label="Close Workside"
              onClick={onClose}
            >
              <X size={15} />
            </button>
          </div>
        </div>

        <div className="ws-actions-row">
          {primary.map((act, idx) => (
            <button
              key={act.id}
              ref={idx === 0 ? firstActionRef : undefined}
              type="button"
              className="ws-chip"
              data-active={activeAction === act.id}
              onClick={() => runAction(act.id)}
            >
              {act.label}
            </button>
          ))}
          {!passages.some((p) => p.id === SAMPLE_PASSAGE.id) ? (
            <button
              type="button"
              className="ws-chip"
              title="Attach release-notes.md passage"
              onClick={() => {
                const next = [...passages, SAMPLE_PASSAGE];
                setPassages(next);
                if (activeAction) {
                  runAction(activeAction, undefined, next);
                }
              }}
            >
              + Context
            </button>
          ) : (
            <button
              type="button"
              className="ws-chip"
              data-active="true"
              title="Remove release-notes.md"
              onClick={() => {
                const next = passages.filter((p) => p.id !== SAMPLE_PASSAGE.id);
                setPassages(next);
                if (activeAction) {
                  runAction(activeAction, undefined, next);
                }
              }}
            >
              release-notes.md ×
            </button>
          )}
          {more.length > 0 && (
            <button
              type="button"
              className="ws-chip"
              aria-expanded={showMore}
              onClick={() => setShowMore((v) => !v)}
            >
              <MoreHorizontal size={14} />
              <span>More</span>
            </button>
          )}
          {showMore &&
            more.map((act) => (
              <button
                key={act.id}
                type="button"
                className="ws-chip"
                data-active={activeAction === act.id}
                onClick={() => runAction(act.id)}
              >
                {act.label}
              </button>
            ))}
        </div>

        <div className="ws-body">
          {status === 'generating' && (
            <div className="ws-status" role="status">
              <span>Generating suggestion…</span>
              <button type="button" className="ws-btn" onClick={handleCancel}>
                Cancel
              </button>
            </div>
          )}

          {isStale && status === 'preview' && (
            <div className="ws-banner ws-banner-error" role="alert">
              Selection changed. Copy this suggestion or select the text again.
            </div>
          )}

          {status === 'no_key' && (
            <div className="ws-banner" role="alert">
              <div>{errorMessage}</div>
              <div className="ws-footer-group" style={{ marginTop: 8 }}>
                <button type="button" className="ws-btn ws-btn-primary" onClick={onOpenSettings}>
                  Connect model
                </button>
                <button type="button" className="ws-btn" onClick={handleCopyPrompt}>
                  Copy prompt
                </button>
              </div>
            </div>
          )}

          {status === 'error' && (
            <div className="ws-banner ws-banner-error" role="alert">
              <div>{errorMessage}</div>
              <div className="ws-footer-group" style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className="ws-btn ws-btn-primary"
                  onClick={() => runAction(activeAction || 'rewrite')}
                >
                  Retry
                </button>
                <button type="button" className="ws-btn" onClick={handleCopyPrompt}>
                  Copy prompt
                </button>
              </div>
            </div>
          )}

          {status === 'preview' && result && (
            <>
              <div className="ws-preview" aria-label="Suggested text">
                {result.suggestion}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: 'var(--ws-secondary)' }}>
                <span>
                  {result.provider === 'openrouter' ? `OpenRouter · ${result.model || 'LLM'}` : 'Demo mode'}
                  {result.latencyMs ? ` · ${result.latencyMs} ms` : ''}
                </span>
                {result.citedSourceIds && result.citedSourceIds.length > 0 && (
                  <span>Cited: {result.citedSourceIds.join(', ')}</span>
                )}
              </div>
              {result.missingInputs && result.missingInputs.length > 0 && (
                <div className="ws-actions-row">
                  {result.missingInputs.slice(0, 2).map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      className="ws-chip"
                      onClick={() => {
                        const next = customInstruction
                          ? `${customInstruction}; ${chip.instruction}`
                          : chip.instruction;
                        setCustomInstruction(next);
                        runAction(activeAction || 'improve_prompt', next);
                      }}
                    >
                      + {chip.label}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          <div className="ws-input-row">
            <input
              type="text"
              className="ws-input"
              placeholder="Ask for a change (e.g. Friendly, under 70 words)"
              aria-label="Ask for a change"
              value={customInstruction}
              onChange={(e) => setCustomInstruction(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && customInstruction.trim()) {
                  e.preventDefault();
                  runAction(activeAction || 'custom', customInstruction.trim());
                }
              }}
            />
          </div>

          <details className="ws-disclosure">
            <summary>Original</summary>
            <div className="ws-original-box">{snapshot.selectedText}</div>
          </details>
        </div>

        <div className="ws-footer">
          <div className="ws-footer-group">
            {status === 'preview' && (
              <button
                type="button"
                className="ws-btn"
                onClick={() => runAction(activeAction || 'rewrite')}
              >
                <RotateCcw size={14} />
                <span>Try again</span>
              </button>
            )}
          </div>
          <div className="ws-footer-group">
            {status === 'preview' && result && (
              <>
                <button
                  type="button"
                  className={snapshot.canReplace ? 'ws-btn' : 'ws-btn ws-btn-primary'}
                  onClick={() => handleCopy(result.suggestion)}
                >
                  {copied ? <Check size={14} /> : <Copy size={14} />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                {snapshot.canReplace && (
                  <button
                    type="button"
                    className="ws-btn ws-btn-primary"
                    disabled={!canApplyReplace}
                    onClick={() => onReplace(result.suggestion)}
                  >
                    {replaceLabel}
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        <div className="ws-sr-only" aria-live="polite">
          {announcement}
        </div>
      </div>
    </div>
  );
};
