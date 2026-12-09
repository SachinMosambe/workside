import { DEFAULT_SETTINGS, type ExtensionMessage, type WorksideSettings } from '../shared/types';
import { ProviderError, runDemoProvider, runOpenRouterProvider } from './providers';

const SETTINGS_KEY = 'workside_settings';
const SIDEPANEL_STATE_KEY = 'workside_sidepanel_state';

async function getSettings(): Promise<WorksideSettings> {
  const stored = await chrome.storage.local.get(SETTINGS_KEY);
  return { ...DEFAULT_SETTINGS, ...(stored[SETTINGS_KEY] || {}) };
}

async function saveSettings(partial: Partial<WorksideSettings>): Promise<WorksideSettings> {
  const current = await getSettings();
  const next = { ...current, ...partial };
  await chrome.storage.local.set({ [SETTINGS_KEY]: next });
  return next;
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'workside-improve',
      title: 'Improve with Workside',
      contexts: ['selection', 'editable'],
    });
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'workside-improve' && tab?.id) {
    chrome.tabs.sendMessage(tab.id, {
      type: 'OPEN_WORKSIDE_FROM_CONTEXT_MENU',
      selectionText: info.selectionText,
    } satisfies ExtensionMessage).catch(() => {});
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'open-workside') {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id) {
      chrome.tabs.sendMessage(tab.id, {
        type: 'OPEN_WORKSIDE_FROM_COMMAND',
      } satisfies ExtensionMessage).catch(() => {});
    }
  }
});

chrome.action.onClicked.addListener((tab) => {
  if (tab.id) {
    chrome.tabs.sendMessage(tab.id, {
      type: 'OPEN_WORKSIDE_FROM_COMMAND',
    } satisfies ExtensionMessage).catch(() => {});
  }
});

chrome.runtime.onMessage.addListener((message: ExtensionMessage, sender, sendResponse) => {
  (async () => {
    try {
      switch (message.type) {
        case 'GET_SETTINGS': {
          const settings = await getSettings();
          // Never expose raw API key to content scripts; only indicate whether one is configured
          const isContentScript = Boolean(sender.tab);
          sendResponse({
            ok: true,
            settings: isContentScript
              ? { ...settings, openRouterApiKey: settings.openRouterApiKey ? 'CONFIGURED' : '' }
              : settings,
          });
          break;
        }
        case 'SAVE_SETTINGS': {
          const updated = await saveSettings(message.payload);
          sendResponse({ ok: true, settings: updated });
          break;
        }
        case 'CLEAR_DATA': {
          await chrome.storage.local.clear();
          sendResponse({ ok: true });
          break;
        }
        case 'OPEN_OPTIONS_PAGE': {
          await chrome.runtime.openOptionsPage();
          sendResponse({ ok: true });
          break;
        }
        case 'OPEN_SIDE_PANEL': {
          await chrome.storage.local.set({ [SIDEPANEL_STATE_KEY]: message.payload });
          if (sender.tab?.windowId) {
            await chrome.sidePanel.open({ windowId: sender.tab.windowId });
          }
          sendResponse({ ok: true });
          break;
        }
        case 'TEST_OPENROUTER_CONNECTION': {
          const { apiKey, model } = message.payload;
          const result = await runOpenRouterProvider(
            {
              requestId: 'test-conn',
              selectionId: 'test-sel',
              selectedText: 'Build failed again. I’ll check it and update you.',
              surface: 'email',
              actionId: 'make_professional',
              passages: [],
            },
            apiKey,
            model,
            15000
          );
          sendResponse({ ok: true, result });
          break;
        }
        case 'GENERATE_SUGGESTION': {
          const settings = await getSettings();
          if (settings.providerMode === 'langgraph') {
            const baseUrl = (settings.langgraphUrl || 'http://127.0.0.1:8787').replace(/\/$/, '');
            const resp = await fetch(`${baseUrl}/api/generate`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                ...message.payload,
                apiKey: settings.openRouterApiKey,
                model: settings.openRouterModel,
              }),
            });
            if (!resp.ok) {
              sendResponse({
                ok: false,
                errorCode: 'NETWORK_ERROR',
                error: `LangGraph backend returned ${resp.status}. Is backend/server.py running?`,
              });
              break;
            }
            const result = await resp.json();
            sendResponse({ ok: true, result });
          } else if (settings.providerMode === 'openrouter') {
            if (!settings.openRouterApiKey) {
              sendResponse({
                ok: false,
                errorCode: 'NO_KEY',
                error: 'Connect an OpenRouter API key in Workside Settings.',
              });
              break;
            }
            const result = await runOpenRouterProvider(
              message.payload,
              settings.openRouterApiKey,
              settings.openRouterModel
            );
            sendResponse({ ok: true, result });
          } else {
            const result = await runDemoProvider(message.payload);
            sendResponse({ ok: true, result });
          }
          break;
        }
        default:
          sendResponse({ ok: false, error: 'Unknown message type' });
      }
    } catch (err) {
      if (err instanceof ProviderError) {
        sendResponse({ ok: false, errorCode: err.code, error: err.message });
      } else {
        sendResponse({
          ok: false,
          errorCode: 'NETWORK_ERROR',
          error: err instanceof Error ? err.message : 'Unexpected error',
        });
      }
    }
  })();
  return true;
});
