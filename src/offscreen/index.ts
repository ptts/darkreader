import type {MessageBGtoOffscreen, MessageCStoBG} from '../definitions';
import {isSystemDarkModeEnabled} from '../utils/media-query';
import {MessageTypeBGtoOffscreen, MessageTypeCStoBG} from '../utils/message';

// On MV3 the background is a service worker with no DOM, so it cannot read
// `prefers-color-scheme` itself. This offscreen document provides that read.
//
// Chrome does not fire `matchMedia` change events in an invisible document, so the
// background does not subscribe to changes here. Instead it reads the current value
// on demand (GET_COLOR_SCHEME) whenever a page hints that the scheme may have changed.
// A page — e.g. a tab inside a Document Picture-in-Picture window — can report the
// wrong scheme, but this document always reads the real one.
// https://github.com/darkreader/darkreader/issues/14138

chrome.runtime.onMessage.addListener((message: MessageBGtoOffscreen, _sender, respond) => {
    if (message.type === MessageTypeBGtoOffscreen.GET_COLOR_SCHEME) {
        respond(isSystemDarkModeEnabled());
    }
});

// Report once on creation so the background has a value without waiting for a hint.
chrome.runtime.sendMessage<MessageCStoBG>({type: MessageTypeCStoBG.COLOR_SCHEME_CHANGE, data: {isDark: isSystemDarkModeEnabled()}})
    // The background may be starting up; it will query when it is ready.
    .catch(() => { /* no-op */ });
