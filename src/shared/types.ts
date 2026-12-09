export type SurfaceContext = 'email' | 'prompt' | 'readonly' | 'general';

export type ActionId =
  | 'make_professional'
  | 'rewrite'
  | 'shorten'
  | 'fix_grammar'
  | 'improve_prompt'
  | 'add_detail'
  | 'explain'
  | 'next_steps'
  | 'custom';

export interface AttachedPassage {
  id: string;
  title: string;
  location: string;
  excerpt: string;
}

export interface MissingInputChip {
  id: string;
  label: string;
  instruction: string;
}

export interface SelectionSnapshot {
  id: string;
  selectedText: string;
  surface: SurfaceContext;
  editorKind: 'textarea' | 'input' | 'contenteditable' | 'readonly';
  canReplace: boolean;
  isPassword: boolean;
  beforeContext: string;
  afterContext: string;
  fullTextHash: string;
  anchorRect: {
    top: number;
    left: number;
    bottom: number;
    right: number;
    width: number;
    height: number;
  };
  pageUrl: string;
  pageTitle: string;
  capturedAt: number;
}

export interface GenerateRequest {
  requestId: string;
  selectionId: string;
  selectedText: string;
  surface: SurfaceContext;
  actionId: ActionId;
  customInstruction?: string;
  passages: AttachedPassage[];
}

export interface GenerateResult {
  requestId: string;
  selectionId: string;
  suggestion: string;
  missingInputs?: MissingInputChip[];
  citedSourceIds?: string[];
  provider: 'openrouter' | 'demo';
  model?: string;
  latencyMs?: number;
}

export interface WorksideSettings {
  providerMode: 'openrouter' | 'langgraph' | 'demo';
  openRouterApiKey: string;
  openRouterModel: string;
  langgraphUrl: string;
  theme: 'system' | 'light' | 'dark';
}

export const DEFAULT_SETTINGS: WorksideSettings = {
  providerMode: 'demo',
  openRouterApiKey: '',
  openRouterModel: 'google/gemini-2.0-flash-001',
  langgraphUrl: 'http://127.0.0.1:8787',
  theme: 'system',
};

export type ExtensionMessage =
  | { type: 'OPEN_WORKSIDE_FROM_COMMAND' }
  | { type: 'OPEN_WORKSIDE_FROM_CONTEXT_MENU'; selectionText?: string }
  | { type: 'GENERATE_SUGGESTION'; payload: GenerateRequest }
  | { type: 'OPEN_SIDE_PANEL'; payload: { snapshot: SelectionSnapshot; result?: GenerateResult; passages: AttachedPassage[] } }
  | { type: 'OPEN_OPTIONS_PAGE' }
  | { type: 'GET_SETTINGS' }
  | { type: 'SAVE_SETTINGS'; payload: Partial<WorksideSettings> }
  | { type: 'CLEAR_DATA' }
  | { type: 'TEST_OPENROUTER_CONNECTION'; payload: { apiKey: string; model: string } };
