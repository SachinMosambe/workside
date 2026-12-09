import React from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { ExtensionMessage, WorksideSettings } from '../shared/types';
import { CARD_CSS } from './cardStyles';
import {
  applyReplacement,
  captureSelection,
  isTargetStale,
  type CapturedTarget,
} from './editorAdapter';
import { WorksideCard } from './WorksideCard';

let hostEl: HTMLElement | null = null;
let root: Root | null = null;
let currentTarget: CapturedTarget | null = null;
let staleInterval: number | null = null;

function unmountCard(restoreFocus = true) {
  if (staleInterval !== null) {
    window.clearInterval(staleInterval);
    staleInterval = null;
  }
  if (root) {
    root.unmount();
    root = null;
  }
  if (hostEl) {
    hostEl.remove();
    hostEl = null;
  }
  if (restoreFocus && currentTarget?.element && currentTarget.element.isConnected) {
    currentTarget.element.focus();
  }
  currentTarget = null;
}

async function openWorkside() {
  const captured = captureSelection();
  if (!captured) return;

  // Clean up any previous card without stealing focus away
  unmountCard(false);
  currentTarget = captured;

  let theme: WorksideSettings['theme'] = 'system';
  try {
    const resp = (await chrome.runtime.sendMessage({ type: 'GET_SETTINGS' })) as {
      ok: boolean;
      settings?: WorksideSettings;
    };
    if (resp?.ok && resp.settings?.theme) {
      theme = resp.settings.theme;
    }
  } catch {
    // Use system theme fallback
  }

  hostEl = document.createElement('div');
  hostEl.id = 'workside-shadow-host';
  document.documentElement.appendChild(hostEl);

  const shadow = hostEl.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = CARD_CSS;
  shadow.appendChild(style);

  const mountNode = document.createElement('div');
  shadow.appendChild(mountNode);
  root = createRoot(mountNode);

  const renderCard = (stale: boolean) => {
    if (!root || !currentTarget) return;
    root.render(
      <React.StrictMode>
        <WorksideCard
          snapshot={currentTarget.snapshot}
          theme={theme}
          isStale={stale}
          onClose={() => unmountCard(true)}
          onReplace={(newText) => {
            if (!currentTarget) return;
            const res = applyReplacement(currentTarget, newText);
            if (res.ok) {
              unmountCard(true);
            } else {
              renderCard(true);
            }
          }}
          onOpenSidePanel={(result, passages) => {
            if (!currentTarget) return;
            chrome.runtime.sendMessage({
              type: 'OPEN_SIDE_PANEL',
              payload: {
                snapshot: currentTarget.snapshot,
                result,
                passages: passages || [],
              },
            });
          }}
          onOpenSettings={() => {
            chrome.runtime.sendMessage({ type: 'OPEN_OPTIONS_PAGE' });
          }}
        />
      </React.StrictMode>
    );
  };

  renderCard(false);

  staleInterval = window.setInterval(() => {
    if (!currentTarget) return;
    if (isTargetStale(currentTarget)) {
      renderCard(true);
      if (staleInterval !== null) {
        window.clearInterval(staleInterval);
        staleInterval = null;
      }
    }
  }, 300);
}

chrome.runtime.onMessage.addListener((message: ExtensionMessage) => {
  if (
    message.type === 'OPEN_WORKSIDE_FROM_COMMAND' ||
    message.type === 'OPEN_WORKSIDE_FROM_CONTEXT_MENU'
  ) {
    openWorkside();
  }
});
