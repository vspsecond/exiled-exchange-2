import { session, shell, type BrowserWindow, type WebContents } from "electron";

// Open only web links in the user's browser: never file:, ms-*, or other
// protocol handlers that could start programs on the PC.
export function openExternalSafe(url: string) {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return;
  }
  if (parsed.protocol === "https:" || parsed.protocol === "http:") {
    void shell.openExternal(parsed.href);
  }
}

function isWebUrl(url: string) {
  try {
    const { protocol } = new URL(url);
    return protocol === "https:" || protocol === "http:";
  } catch {
    return false;
  }
}

// Permissions the app or the embedded trade site may use.
// Everything else (camera, microphone, location, notifications,
// screen capture, ...) is denied.
const ALLOWED_PERMISSIONS = new Set(["clipboard-sanitized-write"]);

export function hardenSession() {
  session.defaultSession.setPermissionRequestHandler(
    (_wc, permission, callback) => {
      callback(ALLOWED_PERMISSIONS.has(permission));
    },
  );
  session.defaultSession.setPermissionCheckHandler((_wc, permission) => {
    return ALLOWED_PERMISSIONS.has(permission);
  });
}

export function hardenWindow(
  window: BrowserWindow,
  onWebview?: (contents: WebContents) => void,
) {
  const contents = window.webContents;

  // links that open a new window go to the user's browser
  contents.setWindowOpenHandler((details) => {
    openExternalSafe(details.url);
    return { action: "deny" };
  });

  // the app window never navigates away from the app page
  contents.on("will-navigate", (e, url) => {
    let sameOrigin = false;
    try {
      sameOrigin = new URL(url).origin === new URL(contents.getURL()).origin;
    } catch {}
    if (!sameOrigin) {
      e.preventDefault();
      openExternalSafe(url);
    }
  });

  // embedded trade-site browser: no Node, no preload, sandboxed, web pages only
  contents.on("will-attach-webview", (e, webPreferences, params) => {
    delete webPreferences.preload;
    webPreferences.nodeIntegration = false;
    webPreferences.nodeIntegrationInSubFrames = false;
    webPreferences.contextIsolation = true;
    webPreferences.sandbox = true;
    webPreferences.webSecurity = true;
    webPreferences.allowRunningInsecureContent = false;
    if (params.src && !isWebUrl(params.src)) {
      e.preventDefault();
    }
  });

  contents.on("did-attach-webview", (_, webviewContents) => {
    webviewContents.setWindowOpenHandler((details) => {
      openExternalSafe(details.url);
      return { action: "deny" };
    });
    const blockNonWeb = (e: { preventDefault: () => void }, url: string) => {
      if (!isWebUrl(url)) e.preventDefault();
    };
    webviewContents.on("will-navigate", blockNonWeb);
    webviewContents.on("will-redirect", blockNonWeb);
    onWebview?.(webviewContents);
  });
}
