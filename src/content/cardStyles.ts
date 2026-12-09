export const CARD_CSS = `
:host {
  all: initial;
  font-family: "Geist", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
  color-scheme: light dark;
}

.ws-root {
  --ws-surface: #FCFDFB;
  --ws-text: #17221D;
  --ws-secondary: #4D5D54;
  --ws-border: #D7E1D9;
  --ws-accent: #2452D7;
  --ws-accent-label: #FFFFFF;
  --ws-subtle: #F2F6F3;
  --ws-danger: #B42318;
  --ws-shadow: 0 12px 32px rgba(23, 34, 29, 0.14), 0 2px 6px rgba(23, 34, 29, 0.08);
}

.ws-root[data-theme="dark"] {
  --ws-surface: #1B211D;
  --ws-text: #EFF5F0;
  --ws-secondary: #B2C2B6;
  --ws-border: #39463D;
  --ws-accent: #AABEFF;
  --ws-accent-label: #142452;
  --ws-subtle: #252D28;
  --ws-danger: #FDA29B;
  --ws-shadow: 0 14px 36px rgba(0, 0, 0, 0.45), 0 2px 8px rgba(0, 0, 0, 0.3);
}

@media (prefers-color-scheme: dark) {
  .ws-root[data-theme="system"] {
    --ws-surface: #1B211D;
    --ws-text: #EFF5F0;
    --ws-secondary: #B2C2B6;
    --ws-border: #39463D;
    --ws-accent: #AABEFF;
    --ws-accent-label: #142452;
    --ws-subtle: #252D28;
    --ws-danger: #FDA29B;
    --ws-shadow: 0 14px 36px rgba(0, 0, 0, 0.45), 0 2px 8px rgba(0, 0, 0, 0.3);
  }
}

.ws-card {
  position: fixed;
  z-index: 2147483647;
  width: min(400px, calc(100vw - 24px));
  max-height: min(520px, calc(100vh - 24px));
  display: flex;
  flex-direction: column;
  background: var(--ws-surface);
  color: var(--ws-text);
  border: 1px solid var(--ws-border);
  border-radius: 12px;
  box-shadow: var(--ws-shadow);
  padding: 14px;
  box-sizing: border-box;
  font-size: 14px;
  line-height: 1.45;
  animation: ws-enter 120ms cubic-bezier(0.2, 0, 0, 1);
}

@media (prefers-reduced-motion: reduce) {
  .ws-card {
    animation: none;
  }
}

@keyframes ws-enter {
  from {
    opacity: 0;
    transform: translateY(4px) scale(0.99);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.ws-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 10px;
}

.ws-brand {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 13px;
  font-weight: 600;
  color: var(--ws-secondary);
}

.ws-header-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.ws-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--ws-secondary);
  cursor: pointer;
}

.ws-icon-btn:hover {
  background: var(--ws-subtle);
  color: var(--ws-text);
}

.ws-icon-btn:focus-visible,
.ws-btn:focus-visible,
.ws-chip:focus-visible,
.ws-input:focus-visible {
  outline: 2px solid var(--ws-accent);
  outline-offset: 2px;
}

.ws-actions-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-bottom: 10px;
}

.ws-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--ws-border);
  background: var(--ws-surface);
  color: var(--ws-text);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
}

.ws-chip:hover {
  background: var(--ws-subtle);
}

.ws-chip[data-active="true"] {
  border-color: var(--ws-accent);
  background: var(--ws-subtle);
}

.ws-body {
  overflow-y: auto;
  flex: 1 1 auto;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ws-preview {
  background: var(--ws-subtle);
  border: 1px solid var(--ws-border);
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 15px;
  line-height: 1.5;
  color: var(--ws-text);
  white-space: pre-wrap;
  word-break: break-word;
}

.ws-status {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 12px;
  border-radius: 8px;
  background: var(--ws-subtle);
  color: var(--ws-secondary);
  font-size: 13px;
}

.ws-banner {
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--ws-border);
  background: var(--ws-subtle);
  font-size: 13px;
  color: var(--ws-text);
}

.ws-banner-error {
  border-color: var(--ws-danger);
  color: var(--ws-danger);
}

.ws-input-row {
  display: flex;
  gap: 6px;
}

.ws-input {
  flex: 1;
  height: 36px;
  padding: 0 10px;
  border-radius: 8px;
  border: 1px solid var(--ws-border);
  background: var(--ws-surface);
  color: var(--ws-text);
  font-size: 13px;
  box-sizing: border-box;
}

.ws-disclosure {
  font-size: 13px;
  color: var(--ws-secondary);
}

.ws-disclosure summary {
  cursor: pointer;
  user-select: none;
  font-weight: 500;
}

.ws-original-box {
  margin-top: 6px;
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--ws-border);
  background: var(--ws-surface);
  color: var(--ws-secondary);
  font-size: 13px;
  white-space: pre-wrap;
  max-height: 100px;
  overflow-y: auto;
}

.ws-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--ws-border);
}

.ws-footer-group {
  display: flex;
  align-items: center;
  gap: 6px;
}

.ws-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 36px;
  padding: 0 14px;
  border-radius: 8px;
  border: 1px solid var(--ws-border);
  background: var(--ws-surface);
  color: var(--ws-text);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
}

.ws-btn:hover:not(:disabled) {
  background: var(--ws-subtle);
}

.ws-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.ws-btn-primary {
  background: var(--ws-accent);
  color: var(--ws-accent-label);
  border-color: var(--ws-accent);
}

.ws-btn-primary:hover:not(:disabled) {
  filter: brightness(0.95);
  background: var(--ws-accent);
}

.ws-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  border: 0;
}
`;
