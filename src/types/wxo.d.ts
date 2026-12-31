export interface WxOAuthTokenEvent {
  authToken?: string;
  [key: string]: unknown;
}

export interface WxOMessageEvent {
  message?: {
    id?: string;
    messageId?: string;
    role?: string;
    sender?: string | { role?: string; name?: string; [key: string]: unknown };
    is_streaming?: boolean;
    is_message_streaming_in_progress?: boolean;
    message_state?: string;
    text?: string;
    input?: {
      text?: string;
      [key: string]: unknown;
    };
    content?: Array<{
      response_type?: string;
      text?: string;
      title?: string;
      description?: string;
      [key: string]: unknown;
    }>;
    output?: {
      generic?: Array<{
        response_type?: string;
        text?: string;
        title?: string;
        description?: string;
        [key: string]: unknown;
      }>;
      [key: string]: unknown;
    };
    [key: string]: unknown;
  };
  messageId?: string;
  id?: string;
  partial?: boolean;
  data?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface WxOChatInstance {
  send?: (
    message: string | Record<string, unknown>,
    options?: { silent?: boolean; [key: string]: unknown },
  ) => unknown;
  on?: (
    eventName: string,
    handler: (
      event: WxOAuthTokenEvent & WxOMessageEvent & Record<string, unknown>,
      instance?: WxOChatInstance,
    ) => void | Promise<void>,
  ) => unknown;
  off?: (
    eventName: string,
    handler: (...args: unknown[]) => void,
  ) => unknown;
  restartConversation?: () => unknown;
  updateAuthToken?: (token: string) => unknown;
  changeView?: (view: string | Record<string, unknown>) => unknown;
  openWindow?: () => unknown;
  closeWindow?: () => unknown;
  destroy?: () => unknown;
  [key: string]: unknown;
}

export interface WxOChatOptions {
  agentId: string;
  agentEnvironmentId: string;
  onLoad?: (instance: WxOChatInstance) => void;
}

export interface WxOLayoutOptions {
  form?: 'fullscreen-overlay' | 'float' | 'custom';
  customElement?: HTMLElement;
  width?: string;
  height?: string;
  showOrchestrateHeader?: boolean;
}

export interface WxOHeaderOptions {
  showResetButton?: boolean;
  showAiDisclaimer?: boolean;
  showMaximize?: boolean;
}

export interface WxOStyleOptions {
  theme?: 'light' | 'dark';
  headerColor?: string;
  userMessageBackgroundColor?: string;
  primaryColor?: string;
  showBackgroundGradient?: boolean;
  fontFamily?: string;
}

export interface WxOConfiguration {
  orchestrationID: string;
  hostURL: string;
  rootElementID: string;
  deploymentPlatform: string;
  crn: string;
  showLauncher?: boolean;
  token?: string;
  chatOptions: WxOChatOptions;
  layout?: WxOLayoutOptions;
  header?: WxOHeaderOptions;
  style?: WxOStyleOptions;
  defaultLocale?: string;
}

export interface WxOLoader {
  init: () => unknown;
  destroy?: () => unknown;
}

declare global {
  interface Window {
    wxOConfiguration?: WxOConfiguration;
    wxoLoader?: WxOLoader;
    __wxoEduSimplifyState?: {
      initCalled: boolean;
      instance: WxOChatInstance | null;
    };
  }
}

export {};
