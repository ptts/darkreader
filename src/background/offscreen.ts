import type {MessageBGtoOffscreen} from '../definitions';
import {MessageTypeBGtoOffscreen} from '../utils/message';

import {logWarn} from './utils/log';

declare const __CHROMIUM_MV3__: boolean;

const OFFSCREEN_DOCUMENT_PATH = '/offscreen/index.html';

let creating: Promise<void> | null = null;
let documentReady = false;

async function hasOffscreenDocument(): Promise<boolean> {
    const contexts = await chrome.runtime.getContexts({
        contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
        documentUrls: [chrome.runtime.getURL(OFFSCREEN_DOCUMENT_PATH)],
    });
    return contexts.length > 0;
}

async function createOffscreenDocument(): Promise<void> {
    try {
        if (!await hasOffscreenDocument()) {
            await chrome.offscreen.createDocument({
                url: OFFSCREEN_DOCUMENT_PATH,
                reasons: [chrome.offscreen.Reason.MATCH_MEDIA],
                justification: 'Read prefers-color-scheme to follow the system color scheme.',
            });
        }
        documentReady = true;
    } catch (err) {
        // A concurrent call may have created the document already.
        logWarn('Failed to create the offscreen document', err);
    }
}

// Ensures the offscreen document that reads the system color scheme exists. The
// document is the authoritative source of `prefers-color-scheme` on MV3, where the
// service worker has no DOM. Safe to call repeatedly: an extension may only have a
// single offscreen document, so concurrent calls share one creation attempt.
export async function setupSystemColorWatcher(): Promise<void> {
    if (!__CHROMIUM_MV3__) {
        return;
    }
    if (!creating) {
        creating = createOffscreenDocument();
    }
    try {
        await creating;
    } finally {
        creating = null;
    }
}

// Reads the current system color scheme from the offscreen document. Returns null if
// the document has not been created yet (it reports its value on creation, so the
// background still gets an initial value without this query).
export async function getSystemColorScheme(): Promise<boolean | null> {
    if (!__CHROMIUM_MV3__ || !documentReady) {
        return null;
    }
    try {
        const isDark = await chrome.runtime.sendMessage<MessageBGtoOffscreen, boolean | undefined>({
            type: MessageTypeBGtoOffscreen.GET_COLOR_SCHEME,
        });
        return typeof isDark === 'boolean' ? isDark : null;
    } catch (err) {
        return null;
    }
}
