import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { AttachedPassage, GenerateResult, SelectionSnapshot } from '../shared/types';

interface SidePanelState {
  snapshot: SelectionSnapshot;
  result?: GenerateResult;
  passages: AttachedPassage[];
}

const SAMPLE_PASSAGE: AttachedPassage = {
  id: 'rel-142',
  title: 'release-notes.md',
  location: 'Line 14',
  excerpt: 'Build 142 passed Dev smoke checks. UAT approval is pending.',
};

const SidePanel: React.FC = () => {
  const [state, setState] = useState<SidePanelState | null>(null);
  const [passages, setPassages] = useState<AttachedPassage[]>([]);
  const [result, setResult] = useState<GenerateResult | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    chrome.storage.local.get('workside_sidepanel_state', (data) => {
      const saved = data.workside_sidepanel_state as SidePanelState | undefined;
      if (saved) {
        setState(saved);
        setPassages(saved.passages || []);
        setResult(saved.result);
      }
    });
  }, []);

  const regenerateWithContext = async (nextPassages: AttachedPassage[]) => {
    if (!state) return;
    setLoading(true);
    try {
      const resp = (await chrome.runtime.sendMessage({
        type: 'GENERATE_SUGGESTION',
        payload: {
          requestId: crypto.randomUUID(),
          selectionId: state.snapshot.id,
          selectedText: state.snapshot.selectedText,
          surface: state.snapshot.surface,
          actionId: state.snapshot.surface === 'prompt' ? 'improve_prompt' : 'make_professional',
          passages: nextPassages,
        },
      })) as { ok: boolean; result?: GenerateResult };
      if (resp?.ok && resp.result) {
        setResult(resp.result);
      }
    } finally {
      setLoading(false);
    }
  };

  if (!state) {
    return (
      <div style={{ padding: 16, fontFamily: 'system-ui, sans-serif', color: '#4D5D54' }}>
        <h2 style={{ fontSize: 16, color: '#17221D', marginTop: 0 }}>Workside</h2>
        <p style={{ fontSize: 13 }}>
          Select text on any page and press <strong>Ctrl+Shift+Y</strong> (or right-click →{' '}
          <strong>Improve with Workside</strong>), then click Expand to compare in the side panel.
        </p>
      </div>
    );
  }

  return (
    <div style={{ padding: 16, fontFamily: 'system-ui, sans-serif', color: '#17221D', display: 'grid', gap: 14 }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <strong style={{ fontSize: 15 }}>Workside Comparison</strong>
        <span style={{ fontSize: 12, color: '#4D5D54' }}>{state.snapshot.surface}</span>
      </header>

      <section>
        <div style={{ fontSize: 12, fontWeight: 600, color: '#4D5D54', marginBottom: 4 }}>Original</div>
        <div style={{ padding: 10, borderRadius: 8, border: '1px solid #D7E1D9', background: '#FCFDFB', fontSize: 13, whiteSpace: 'pre-wrap' }}>
          {state.snapshot.selectedText}
        </div>
      </section>

      <section>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: '#4D5D54' }}>Attached Context</span>
          {!passages.some((p) => p.id === SAMPLE_PASSAGE.id) && (
            <button
              type="button"
              onClick={() => {
                const next = [...passages, SAMPLE_PASSAGE];
                setPassages(next);
                regenerateWithContext(next);
              }}
              style={{
                fontSize: 12,
                padding: '4px 8px',
                borderRadius: 6,
                border: '1px solid #D7E1D9',
                background: '#FCFDFB',
                cursor: 'pointer',
              }}
            >
              + Attach release-notes.md
            </button>
          )}
        </div>
        {passages.length === 0 ? (
          <div style={{ fontSize: 12, color: '#4D5D54' }}>No passages attached.</div>
        ) : (
          <div style={{ display: 'grid', gap: 6 }}>
            {passages.map((p) => (
              <div key={p.id} style={{ padding: 8, borderRadius: 8, border: '1px solid #D7E1D9', fontSize: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                  <span>
                    [{p.id}] {p.title} ({p.location})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = passages.filter((x) => x.id !== p.id);
                      setPassages(next);
                      regenerateWithContext(next);
                    }}
                    style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#4D5D54' }}
                  >
                    Remove
                  </button>
                </div>
                <div style={{ marginTop: 4, color: '#4D5D54' }}>{p.excerpt}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: '#4D5D54' }}>
            Suggestion {loading ? '(Updating...)' : ''}
          </span>
          {result?.suggestion && (
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(result.suggestion);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
              style={{
                fontSize: 12,
                padding: '4px 10px',
                borderRadius: 6,
                border: '1px solid #D7E1D9',
                background: '#2452D7',
                color: '#FFFFFF',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {copied ? 'Copied' : 'Copy'}
            </button>
          )}
        </div>
        <div style={{ padding: 10, borderRadius: 8, border: '1px solid #D7E1D9', background: '#F2F6F3', fontSize: 14, whiteSpace: 'pre-wrap' }}>
          {result?.suggestion || 'No suggestion generated yet.'}
        </div>
        {result?.citedSourceIds && result.citedSourceIds.length > 0 && (
          <div style={{ fontSize: 12, color: '#4D5D54', marginTop: 6 }}>
            Cited sources: {result.citedSourceIds.join(', ')}
          </div>
        )}
      </section>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(<SidePanel />);
