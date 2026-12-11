import { fmtPrice, fmtSigned, fmtPct, fmtVolume, fmtText, toneOf } from './format.js';

/** @type {import('./types.js').ColumnDef[]} */
export const COLUMNS = [
    { key: 'name', label: 'Name', numeric: false, sortValue: (q) => q.name, cell: (q) => ({ text: fmtText(q.name), tone: null }) },
    { key: 'price', label: 'Last', numeric: true, sortValue: (q) => q.price, cell: (q) => ({ text: fmtPrice(q.price), tone: null }) },
    { key: 'change', label: 'Chg', numeric: true, sortValue: (q) => q.change, cell: (q) => ({ text: fmtSigned(q.change), tone: toneOf(q.change) }) },
    { key: 'changePct', label: 'Chg %', numeric: true, sortValue: (q) => q.changePct, cell: (q) => ({ text: fmtPct(q.changePct), tone: toneOf(q.changePct) }) },
    { key: 'open', label: 'Open', numeric: true, sortValue: (q) => q.open, cell: (q) => ({ text: fmtPrice(q.open), tone: null }) },
    { key: 'high', label: 'High', numeric: true, sortValue: (q) => q.high, cell: (q) => ({ text: fmtPrice(q.high), tone: null }) },
    { key: 'low', label: 'Low', numeric: true, sortValue: (q) => q.low, cell: (q) => ({ text: fmtPrice(q.low), tone: null }) },
    { key: 'prevClose', label: 'Prev close', numeric: true, sortValue: (q) => q.prevClose, cell: (q) => ({ text: fmtPrice(q.prevClose), tone: null }) },
    { key: 'volume', label: 'Volume', numeric: true, sortValue: (q) => q.volume, cell: (q) => ({ text: fmtVolume(q.volume), tone: null }) },
];

export const DEFAULT_COLUMNS = ['price', 'change', 'changePct', 'volume'];
