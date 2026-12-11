import './styles.css';
import { connect } from '@here-io/studio';
import { COLUMNS, DEFAULT_COLUMNS } from './columns.js';
import { MAX_SYMBOLS, STALE_AFTER_MS } from './config.js';
import { fetchQuotes } from './data.js';
import { fmtTime } from './format.js';
import { initFdc3, broadcastInstrument, raiseViewChart } from './fdc3.js';
import { loadPrefs, savePrefs, normaliseSymbol } from './store.js';

/** @typedef {import('./types.js').Quote} Quote */

const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

const panels = {
    loading: $('state-loading'),
    empty: $('state-empty'),
    error: $('state-error'),
    connect: $('state-connect'),
    data: $('state-data'),
};

function showState(name) {
    Object.entries(panels).forEach(([key, el]) => el.classList.toggle('is-visible', key === name));
}

const prefs = loadPrefs();

const state = {
    /** @type {Map<string, Quote>} */
    quotes: new Map(),
    filter: '',
    /** @type {string|null} */
    selected: null,
    /** @type {string|null} */
    pending: null,
    updatedAt: 0,
    refreshFailed: false,
    busy: false,
    /** @type {any} */
    connectors: null,
};

/* ---------- status line ---------- */
let statusOverride = null;
function setStatus(text, kind) {
    statusOverride = text ? { text, kind } : null;
    renderStatus();
}
function renderStatus() {
    const el = $('status');
    let text = '';
    let cls = 'status';
    if (statusOverride) {
        text = statusOverride.text;
        if (statusOverride.kind === 'error') cls += ' is-error';
    } else if (state.updatedAt) {
        const stale = Date.now() - state.updatedAt > STALE_AFTER_MS || state.refreshFailed;
        text = (state.refreshFailed ? 'Refresh failed \u00b7 last ' : stale ? 'Stale \u00b7 ' : 'Updated ') + fmtTime(state.updatedAt);
        if (stale) cls += ' is-stale';
    }
    el.className = cls;
    el.textContent = text;
}

/* ---------- visible rows ---------- */
function visibleSymbols() {
    const f = state.filter.trim().toLowerCase();
    let list = prefs.symbols.filter((s) => {
        if (!f) return true;
        const q = state.quotes.get(s);
        return s.toLowerCase().includes(f) || (q && q.name ? q.name.toLowerCase().includes(f) : false);
    });
    const { key, dir } = prefs.sort;
    if (key) {
        const col = COLUMNS.find((c) => c.key === key);
        const val = (s) => {
            if (key === 'symbol') return s;
            const q = state.quotes.get(s);
            return q && col ? col.sortValue(q) : null;
        };
        const mul = dir === 'desc' ? -1 : 1;
        list = list.slice().sort((a, b) => {
            const va = val(a);
            const vb = val(b);
            if (va == null && vb == null) return 0;
            if (va == null) return 1;
            if (vb == null) return -1;
            if (typeof va === 'string' && typeof vb === 'string') return va.localeCompare(vb) * mul;
            return (va < vb ? -1 : va > vb ? 1 : 0) * mul;
        });
    }
    return list;
}

function activeColumns() {
    return COLUMNS.filter((c) => prefs.columns.includes(c.key));
}

/* ---------- rendering ---------- */
function headCell(label, key, numeric) {
    const th = document.createElement('th');
    th.scope = 'col';
    if (!numeric && key !== 'symbol') th.className = 'col-text';
    const active = prefs.sort.key === key;
    th.setAttribute('aria-sort', active ? (prefs.sort.dir === 'asc' ? 'ascending' : 'descending') : 'none');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sort-btn';
    btn.dataset.sort = key;
    btn.textContent = label + (active ? (prefs.sort.dir === 'asc' ? ' \u25B2' : ' \u25BC') : '');
    th.append(btn);
    return th;
}

function renderHead(cols) {
    const tr = document.createElement('tr');
    tr.append(headCell('Symbol', 'symbol', false));
    cols.forEach((c) => tr.append(headCell(c.label, c.key, c.numeric)));
    const act = document.createElement('th');
    act.className = 'col-actions';
    act.scope = 'col';
    const sr = document.createElement('span');
    sr.className = 'sr-only';
    sr.textContent = 'Actions';
    act.append(sr);
    tr.append(act);
    $('grid-head').replaceChildren(tr);
}

function rowButton(cls, label, text) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'row-btn ' + cls;
    b.setAttribute('aria-label', label);
    b.title = label;
    b.textContent = text;
    return b;
}

function renderBody(cols) {
    const rows = visibleSymbols();
    const frag = document.createDocumentFragment();
    if (rows.length === 0) {
        const tr = document.createElement('tr');
        const td = document.createElement('td');
        td.colSpan = cols.length + 2;
        td.className = 'no-match';
        td.textContent = 'No symbols match \u201C' + state.filter.trim() + '\u201D';
        tr.append(td);
        frag.append(tr);
    }
    rows.forEach((sym) => {
        const q = state.quotes.get(sym);
        const tr = document.createElement('tr');
        tr.dataset.symbol = sym;
        tr.tabIndex = 0;
        tr.classList.toggle('is-selected', sym === state.selected);
        tr.setAttribute('aria-selected', String(sym === state.selected));

        const tdSym = document.createElement('td');
        tdSym.className = 'sym';
        tdSym.textContent = sym;
        tr.append(tdSym);

        cols.forEach((c) => {
            const td = document.createElement('td');
            if (!c.numeric) td.className = 'col-text';
            if (q) {
                const v = c.cell(q);
                td.textContent = v.text;
                if (v.tone) td.classList.add('tone-' + v.tone);
            } else {
                td.textContent = '\u2014';
                td.classList.add('nodata');
            }
            tr.append(td);
        });

        const tdAct = document.createElement('td');
        tdAct.className = 'col-actions';
        tdAct.append(rowButton('chart', 'Open chart for ' + sym, '\u2197'), rowButton('rm', 'Remove ' + sym, '\u00D7'));
        tr.append(tdAct);
        frag.append(tr);
    });
    $('grid-body').replaceChildren(frag);
}

function renderCount() {
    $('count').textContent = prefs.symbols.length ? String(prefs.symbols.length) : '';
}

function render() {
    renderCount();
    renderStatus();
    if (prefs.symbols.length === 0) {
        showState('empty');
        return;
    }
    const cols = activeColumns();
    renderHead(cols);
    renderBody(cols);
    showState('data');
}

function renderIncoming() {
    const bar = $('incoming');
    if (state.pending) {
        $('incoming-text').textContent = state.pending + ' received from another app';
        bar.classList.add('is-visible');
    } else {
        bar.classList.remove('is-visible');
    }
}

function renderColumnMenu() {
    const list = $('cols-list');
    const frag = document.createDocumentFragment();
    COLUMNS.forEach((c) => {
        const label = document.createElement('label');
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.dataset.col = c.key;
        cb.checked = prefs.columns.includes(c.key);
        label.append(cb, document.createTextNode(c.label));
        frag.append(label);
    });
    list.replaceChildren(frag);
}

/* ---------- data loading ---------- */
async function ensureConnectors() {
    if (state.connectors) return state.connectors;
    state.connectors = await connect();
    return state.connectors;
}

function showFailure(err) {
    const code = err && err.code;
    if (code === 'ERROR_STUDIO_CONNECTOR_USER_NOT_AUTHORIZED') {
        $('connect-text').textContent = 'Connect your market data connector in Manage Connectors in HERE Enterprise Browser, then check again.';
        showState('connect');
        return;
    }
    let title = "Couldn't load quotes";
    let text = 'Something went wrong while loading market data.';
    switch (code) {
        case 'ERROR_STUDIO_CONNECTORS_UNAVAILABLE':
            title = 'Open in HERE Enterprise Browser';
            text = 'Market data is only available when this widget runs inside HERE Enterprise Browser.';
            break;
        case 'ERROR_STUDIO_CONNECTORS_NOT_ENABLED':
            text = 'This app is not set up to use connectors.';
            break;
        case 'ERROR_STUDIO_CONNECTOR_NOT_ASSIGNED':
            text = "You don't have access to the market data connector.";
            break;
        case 'ERROR_STUDIO_CONNECTOR_RESPONSE_TOO_LARGE':
            text = 'The response was too large. Try removing some symbols.';
            break;
        case 'APP_CONNECTOR_NOT_CONFIGURED':
            text = 'No market data connector is configured for this widget (see src/config.js).';
            break;
        case 'APP_HTTP_ERROR':
        case 'APP_BAD_SHAPE':
            text = err.message || text;
            break;
        default:
            break;
    }
    $('error-title').textContent = title;
    $('error-text').textContent = text;
    showState('error');
}

async function refresh() {
    if (state.busy) return;
    if (prefs.symbols.length === 0) {
        render();
        return;
    }
    state.busy = true;
    const hadData = state.quotes.size > 0;
    const btn = $('btn-refresh');
    btn.classList.add('is-spinning');
    if (!hadData) showState('loading');
    try {
        const connectors = await ensureConnectors();
        const quotes = await fetchQuotes(connectors, prefs.symbols);
        state.quotes = new Map(quotes.map((q) => [q.symbol, q]));
        state.updatedAt = Date.now();
        state.refreshFailed = false;
        if (quotes.length === 0) {
            setStatus('No quotes returned', 'error');
        } else if (statusOverride && statusOverride.kind === 'error') {
            statusOverride = null;
        }
        render();
    } catch (err) {
        state.connectors = null;
        if (hadData) {
            state.refreshFailed = true;
            render();
        } else {
            showFailure(err);
        }
    } finally {
        state.busy = false;
        btn.classList.remove('is-spinning');
    }
}

/* ---------- actions ---------- */
function persist() {
    savePrefs(prefs);
}

function select(sym, fromUser) {
    state.selected = sym;
    renderBody(activeColumns());
    const row = $('grid-body').querySelector('tr[data-symbol="' + CSS.escape(sym) + '"]');
    if (row && !fromUser) row.scrollIntoView({ block: 'nearest' });
    if (fromUser) {
        const q = state.quotes.get(sym);
        broadcastInstrument(sym, q && q.name ? q.name : null);
    }
}

function addSymbol(raw) {
    const sym = normaliseSymbol(raw);
    if (!sym) {
        setStatus('Enter a valid ticker', 'error');
        return false;
    }
    if (prefs.symbols.includes(sym)) {
        setStatus(sym + ' is already in your list', 'error');
        select(sym, false);
        return false;
    }
    if (prefs.symbols.length >= MAX_SYMBOLS) {
        setStatus('Limit of ' + MAX_SYMBOLS + ' symbols reached', 'error');
        return false;
    }
    prefs.symbols.push(sym);
    persist();
    statusOverride = null;
    render();
    refresh();
    return true;
}

function removeSymbol(sym) {
    prefs.symbols = prefs.symbols.filter((s) => s !== sym);
    state.quotes.delete(sym);
    if (state.selected === sym) state.selected = null;
    persist();
    render();
}

function toggleSort(key) {
    const s = prefs.sort;
    if (s.key !== key) prefs.sort = { key, dir: key === 'symbol' || key === 'name' ? 'asc' : 'desc' };
    else if (s.dir === (key === 'symbol' || key === 'name' ? 'asc' : 'desc')) prefs.sort = { key, dir: s.dir === 'asc' ? 'desc' : 'asc' };
    else prefs.sort = { key: null, dir: 'asc' };
    persist();
    render();
}

function setMenu(open) {
    $('cols-menu').classList.toggle('is-visible', open);
    $('btn-cols').setAttribute('aria-expanded', String(open));
}

/* ---------- events ---------- */
$('grid-head').addEventListener('click', (e) => {
    const b = /** @type {HTMLElement} */ (e.target).closest('.sort-btn');
    if (b instanceof HTMLElement && b.dataset.sort) toggleSort(b.dataset.sort);
});

$('grid-body').addEventListener('click', (e) => {
    const target = /** @type {HTMLElement} */ (e.target);
    const tr = target.closest('tr');
    const sym = tr && tr.dataset.symbol;
    if (!sym) return;
    if (target.closest('.rm')) return removeSymbol(sym);
    if (target.closest('.chart')) {
        const q = state.quotes.get(sym);
        raiseViewChart(sym, q && q.name ? q.name : null).then((ok) => {
            if (!ok) setStatus('No chart app available', 'error');
        });
        return;
    }
    select(sym, true);
});

$('grid-body').addEventListener('keydown', (e) => {
    const target = /** @type {HTMLElement} */ (e.target);
    if (e.key === 'Enter' && target.tagName === 'TR' && target.dataset.symbol) select(target.dataset.symbol, true);
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && target.tagName === 'TR') {
        const next = e.key === 'ArrowDown' ? target.nextElementSibling : target.previousElementSibling;
        if (next instanceof HTMLElement) {
            e.preventDefault();
            next.focus();
        }
    }
});

$('filter').addEventListener('input', (e) => {
    state.filter = /** @type {HTMLInputElement} */ (e.target).value;
    if (prefs.symbols.length) renderBody(activeColumns());
});

$('add-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = /** @type {HTMLInputElement} */ ($('add-input'));
    if (addSymbol(input.value)) input.value = '';
});

$('btn-refresh').addEventListener('click', () => refresh());
$('error-retry').addEventListener('click', () => refresh());
$('connect-retry').addEventListener('click', () => refresh());
$('empty-action').addEventListener('click', () => $('add-input').focus());

$('btn-cols').addEventListener('click', () => {
    const open = !$('cols-menu').classList.contains('is-visible');
    if (open) renderColumnMenu();
    setMenu(open);
});
$('cols-list').addEventListener('change', (e) => {
    const cb = /** @type {HTMLInputElement} */ (e.target);
    if (!cb.dataset.col) return;
    const set = new Set(prefs.columns);
    if (cb.checked) set.add(cb.dataset.col);
    else set.delete(cb.dataset.col);
    prefs.columns = COLUMNS.map((c) => c.key).filter((k) => set.has(k));
    if (prefs.sort.key && prefs.sort.key !== 'symbol' && !set.has(prefs.sort.key)) prefs.sort = { key: null, dir: 'asc' };
    persist();
    if (prefs.symbols.length) render();
});
$('cols-reset').addEventListener('click', () => {
    prefs.columns = DEFAULT_COLUMNS.slice();
    persist();
    renderColumnMenu();
    if (prefs.symbols.length) render();
});
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setMenu(false);
});
document.addEventListener('click', (e) => {
    const t = /** @type {HTMLElement} */ (e.target);
    if (!t.closest('#cols-menu') && !t.closest('#btn-cols')) setMenu(false);
});

$('incoming-add').addEventListener('click', () => {
    const sym = state.pending;
    state.pending = null;
    renderIncoming();
    if (sym) addSymbol(sym);
});
$('incoming-dismiss').addEventListener('click', () => {
    state.pending = null;
    renderIncoming();
});

/* ---------- FDC3 (register before any async work) ---------- */
initFdc3({
    onInstrument(ticker) {
        // Duplicate-context guard; never rebroadcast received context.
        if (ticker === state.selected || ticker === state.pending) return;
        if (prefs.symbols.includes(ticker)) {
            state.pending = null;
            renderIncoming();
            if (state.quotes.size || prefs.symbols.length) select(ticker, false);
        } else {
            state.pending = ticker;
            renderIncoming();
        }
    },
});

/* ---------- boot ---------- */
showState('loading');
renderCount();
renderIncoming();
setInterval(renderStatus, 15000);
refresh();
