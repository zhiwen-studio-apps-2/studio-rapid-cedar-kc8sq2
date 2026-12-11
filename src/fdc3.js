import { normaliseSymbol } from './store.js';

/**
 * Registers FDC3 listeners. Never broadcasts from a listener.
 * @param {{ onInstrument: (ticker: string) => void }} handlers
 */
export function initFdc3(handlers) {
    if (typeof window.fdc3 === 'undefined') return;
    try {
        window.fdc3.addContextListener('fdc3.instrument', (context) => {
            try {
                const ticker = normaliseSymbol(context && context.id && context.id.ticker);
                if (ticker) handlers.onInstrument(ticker);
            } catch {
                /* callback errors must not break the widget */
            }
        });
    } catch {
        /* interop unavailable */
    }
}

/**
 * Broadcast a user selection.
 * @param {string} ticker @param {string|null} name
 */
export function broadcastInstrument(ticker, name) {
    if (typeof window.fdc3 === 'undefined' || !window.fdc3) return;
    try {
        /** @type {Record<string, unknown>} */
        const ctx = { type: 'fdc3.instrument', id: { ticker } };
        if (name) ctx.name = name;
        const p = window.fdc3.broadcast(ctx);
        if (p && typeof p.catch === 'function') p.catch(() => {});
    } catch {
        /* ignore */
    }
}

/** @param {string} ticker @param {string|null} name @returns {Promise<boolean>} */
export async function raiseViewChart(ticker, name) {
    if (typeof window.fdc3 === 'undefined') return false;
    try {
        /** @type {Record<string, unknown>} */
        const ctx = { type: 'fdc3.instrument', id: { ticker } };
        if (name) ctx.name = name;
        await window.fdc3.raiseIntent('ViewChart', ctx);
        return true;
    } catch {
        return false;
    }
}
