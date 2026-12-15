/** Install (WIN-07): kept apart from lib/install.ts, a client module, so the server layout can read the string. */
/** The inline script that keeps the browser's install event for later. Plain ES5: it runs before the bundles. */
export const INSTALL_SCRIPT = `window.addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__cwInstall=e;window.dispatchEvent(new Event("cw-installable"))});window.addEventListener("appinstalled",function(){window.__cwInstall=null;window.dispatchEvent(new Event("cw-installable"))});`;
