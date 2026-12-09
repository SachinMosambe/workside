import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DEFAULT_SETTINGS, type WorksideSettings } from '../shared/types';

const Options: React.FC = () => {
  const [settings, setSettings] = useState<WorksideSettings>(DEFAULT_SETTINGS);
  const [status, setStatus] = useState<string>('');
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    chrome.runtime.sendMessage({ type: 'GET_SETTINGS' }, (resp) => {
      if (resp?.ok && resp.settings) {
        setSettings(resp.settings);
      }
    });
  }, []);

  const save = async (next: WorksideSettings) => {
    setSettings(next);
    const resp = await chrome.runtime.sendMessage({
      type: 'SAVE_SETTINGS',
      payload: next,
    });
    if (resp?.ok) {
      setStatus('Settings saved.');
      setTimeout(() => setStatus(''), 2000);
    }
  };

  const testConnection = async () => {
    setTesting(true);
    setStatus('Testing OpenRouter connection...');
    try {
      const resp = await chrome.runtime.sendMessage({
        type: 'TEST_OPENROUTER_CONNECTION',
        payload: {
          apiKey: settings.openRouterApiKey,
          model: settings.openRouterModel,
        },
      });
      if (resp?.ok) {
        setStatus(`Connected! Sample response (${resp.result?.latencyMs ?? 0} ms): "${resp.result?.suggestion}"`);
      } else {
        setStatus(`Connection failed: ${resp?.error || 'Unknown error'}`);
      }
    } finally {
      setTesting(false);
    }
  };

  const clearData = async () => {
    await chrome.runtime.sendMessage({ type: 'CLEAR_DATA' });
    setSettings(DEFAULT_SETTINGS);
    setStatus('All local Workside data cleared.');
  };

  return (
    <main
      style={{
        maxWidth: 680,
        margin: '32px auto',
        padding: '0 20px',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        color: '#17221D',
        lineHeight: 1.5,
      }}
    >
      <h1 style={{ fontSize: 24, marginBottom: 4 }}>Workside Settings</h1>
      <p style={{ color: '#4D5D54', marginTop: 0 }}>
        Highlight text. Improve it. Put it back where it belongs.
      </p>

      <section style={{ border: '1px solid #D7E1D9', borderRadius: 12, padding: 16, marginBottom: 16 }}>
        <h2 style={{ fontSize: 16, marginTop: 0 }}>Model Provider</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 12 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input
              type="radio"
              name="providerMode"
              checked={settings.providerMode === 'openrouter'}
              onChange={() => save({ ...settings, providerMode: 'openrouter' })}
            />
            OpenRouter (Direct)
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input
              type="radio"
              name="providerMode"
              checked={settings.providerMode === 'langgraph'}
              onChange={() => save({ ...settings, providerMode: 'langgraph' })}
            />
            LangGraph Multi-Agent (Local + OpenRouter)
          </label>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <input
              type="radio"
              name="providerMode"
              checked={settings.providerMode === 'demo'}
              onChange={() => save({ ...settings, providerMode: 'demo' })}
            />
            Demo Mode (No API key)
          </label>
        </div>

        <div style={{ display: 'grid', gap: 10 }}>
          <label style={{ display: 'grid', gap: 4 }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>OpenRouter API Key</span>
            <input
              type="password"
              placeholder="sk-or-v1-..."
              value={settings.openRouterApiKey}
              onChange={(e) => setSettings({ ...settings, openRouterApiKey: e.target.value })}
              onBlur={() => save(settings)}
              style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #D7E1D9' }}
            />
          </label>

          <label style={{ display: 'grid', gap: 4 }}>
            <span style={{ fontSize: 13, fontWeight: 600 }}>OpenRouter Model</span>
            <input
              type="text"
              value={settings.openRouterModel}
              onChange={(e) => setSettings({ ...settings, openRouterModel: e.target.value })}
              onBlur={() => save(settings)}
              placeholder="google/gemini-2.0-flash-001"
              style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #D7E1D9' }}
            />
          </label>

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={() => save(settings)}
              style={{
                padding: '8px 14px',
                borderRadius: 8,
                border: 'none',
                background: '#2452D7',
                color: '#FFFFFF',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Save Settings
            </button>
            <button
              type="button"
              disabled={testing || !settings.openRouterApiKey}
              onClick={testConnection}
              style={{
                padding: '8px 14px',
                borderRadius: 8,
                border: '1px solid #D7E1D9',
                background: '#FCFDFB',
                cursor: 'pointer',
              }}
            >
              {testing ? 'Testing...' : 'Test OpenRouter Connection'}
            </button>
          </div>
        </div>
      </section>

      <section style={{ border: '1px solid #D7E1D9', borderRadius: 12, padding: 16, marginBottom: 16 }}>
        <h2 style={{ fontSize: 16, marginTop: 0 }}>Appearance & Shortcuts</h2>
        <label style={{ display: 'grid', gap: 4, maxWidth: 240, marginBottom: 12 }}>
          <span style={{ fontSize: 13, fontWeight: 600 }}>Theme</span>
          <select
            value={settings.theme}
            onChange={(e) => save({ ...settings, theme: e.target.value as WorksideSettings['theme'] })}
            style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #D7E1D9' }}
          >
            <option value="system">System</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
          </select>
        </label>
        <p style={{ fontSize: 13, color: '#4D5D54', margin: 0 }}>
          Shortcut: <strong>Ctrl+Shift+Y</strong> (Windows) / <strong>Cmd+Shift+Y</strong> (Mac), or right-click any selection and choose <strong>Improve with Workside</strong>.
        </p>
      </section>

      <section style={{ border: '1px solid #D7E1D9', borderRadius: 12, padding: 16, marginBottom: 16 }}>
        <h2 style={{ fontSize: 16, marginTop: 0 }}>Site Support Matrix</h2>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: '#4D5D54' }}>
          <li>Standard <code>&lt;textarea&gt;</code> &amp; text inputs — Verified (Replace + Native Undo)</li>
          <li>ContentEditable rich text &amp; Gmail compose — Verified in fixture (Live session pending)</li>
          <li>ChatGPT composer — Verified in fixture (Live session pending)</li>
          <li>Read-only selections — Verified (Copy-only)</li>
        </ul>
      </section>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <button
          type="button"
          onClick={clearData}
          style={{
            padding: '8px 14px',
            borderRadius: 8,
            border: '1px solid #D7E1D9',
            background: '#FCFDFB',
            color: '#B42318',
            cursor: 'pointer',
          }}
        >
          Clear All Data
        </button>
        {status && <span style={{ fontSize: 13, color: '#2452D7' }}>{status}</span>}
      </div>
    </main>
  );
};

createRoot(document.getElementById('root')!).render(<Options />);
