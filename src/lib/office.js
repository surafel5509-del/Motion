const SAFE_TAGS = new Set(['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'h1', 'h2', 'h3', 'h4', 'ul', 'ol', 'li', 'blockquote', 'pre', 'code', 'a', 'hr', 'div']);

export function createDefaultOffice() {
  const welcomeId = 'office-doc-welcome';
  const sheetId = 'office-sheet-summary';
  return {
    activeSection: 'docs',
    activeDocumentId: welcomeId,
    documents: [{
      id: welcomeId,
      title: 'Project brief',
      html: '<h1>Project brief</h1><p><strong>Welcome to Office Workspace.</strong> Write, plan and present without leaving your device.</p><h2>Getting started</h2><ul><li>Use the toolbar to format this document.</li><li>Save a copy into the local Documents folder.</li><li>Switch to Sheets or Slides from the top navigation.</li></ul><blockquote>Your drafts stay on this device. No account or network connection is required.</blockquote>',
      fileId: null,
      updatedAt: new Date().toISOString(),
    }],
    activeSheetId: sheetId,
    sheets: [{
      id: sheetId,
      name: 'Quarterly plan',
      cells: {
        A1: 'Department', B1: 'Planned', C1: 'Spent', D1: 'Remaining',
        A2: 'Design', B2: '3200', C2: '1840', D2: '=B2-C2',
        A3: 'Engineering', B3: '6800', C3: '4250', D3: '=B3-C3',
        A4: 'Research', B4: '2400', C4: '900', D4: '=B4-C4',
        A5: 'Total', B5: '=SUM(B2:B4)', C5: '=SUM(C2:C4)', D5: '=SUM(D2:D4)',
        A7: 'Tip', B7: 'Enter formulas such as =SUM(B2:B4) or =B2-C2',
      },
    }],
    slides: [{
      id: 'office-slide-title',
      title: 'A clearer way to work',
      subtitle: 'Ideas, numbers and stories — together.',
      body: 'Build your next great idea right here.\nEverything is saved locally and works offline.',
      theme: 'blue',
      notes: '',
    }],
    activeSlideId: 'office-slide-title',
  };
}

export function sanitizeRichText(input) {
  const html = String(input || '');
  if (typeof DOMParser === 'undefined' || typeof document === 'undefined') {
    return html.replace(/<\/?(?:script|style|iframe|object|embed|svg|math)[^>]*>/gi, '').replace(/\son\w+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  }
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const output = document.implementation.createHTMLDocument('');
  const copyNode = (node) => {
    if (node.nodeType === Node.TEXT_NODE) return output.createTextNode(node.nodeValue || '');
    if (node.nodeType !== Node.ELEMENT_NODE) return null;
    const tag = node.tagName.toLowerCase();
    const children = [...node.childNodes].map(copyNode).filter(Boolean);
    if (!SAFE_TAGS.has(tag)) return children;
    const element = output.createElement(tag);
    if (tag === 'a') {
      const href = node.getAttribute('href') || '';
      if (/^(https?:|mailto:|#)/i.test(href)) {
        element.setAttribute('href', href);
        element.setAttribute('rel', 'noopener noreferrer');
      }
    }
    children.forEach((child) => {
      if (Array.isArray(child)) child.forEach((nested) => element.appendChild(nested));
      else element.appendChild(child);
    });
    return element;
  };
  const result = [...parsed.body.childNodes].map(copyNode).flat().filter(Boolean);
  const container = output.createElement('div');
  result.forEach((node) => container.appendChild(node));
  return container.innerHTML;
}

export function columnName(index) {
  let value = Math.floor(index) + 1;
  if (value < 1) return '';
  let name = '';
  while (value > 0) {
    const remainder = (value - 1) % 26;
    name = String.fromCharCode(65 + remainder) + name;
    value = Math.floor((value - 1) / 26);
  }
  return name;
}

export function cellAddress(rowIndex, columnIndex) {
  return `${columnName(columnIndex)}${rowIndex + 1}`;
}

function parseReference(reference) {
  const match = /^\$?([A-Z]{1,3})\$?(\d+)$/i.exec(reference);
  if (!match) return null;
  let column = 0;
  for (const letter of match[1].toUpperCase()) column = column * 26 + letter.charCodeAt(0) - 64;
  const row = Number(match[2]);
  if (row < 1 || row > 1000 || column < 1 || column > 1000) return null;
  return { row: row - 1, column: column - 1 };
}

function tokenizeFormula(source) {
  const tokens = [];
  const pattern = /\s*(\$?[A-Za-z]{1,3}\$?\d+|\d+(?:\.\d*)?|\.\d+|[A-Za-z_][A-Za-z0-9_]*|[+\-*/^(),:])/gy;
  let position = 0;
  while (position < source.length) {
    if (!source.slice(position).trim()) break;
    pattern.lastIndex = position;
    const match = pattern.exec(source);
    if (!match) return null;
    tokens.push(match[1]);
    position = pattern.lastIndex;
  }
  return tokens;
}

function parseFormula(source) {
  const tokens = tokenizeFormula(source);
  if (!tokens) return null;
  let index = 0;
  const peek = () => tokens[index];
  const consume = () => tokens[index++];
  const parsePrimary = () => {
    const token = consume();
    if (token === undefined) throw new Error('parse');
    if (token === '(') {
      const expression = parseAdd();
      if (consume() !== ')') throw new Error('parse');
      return expression;
    }
    if (token === '+' || token === '-') return { type: 'unary', operator: token, value: parsePrimary() };
    if (/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(token)) return { type: 'number', value: Number(token) };
    if (/^\$?[A-Za-z]{1,3}\$?\d+$/.test(token)) {
      if (!parseReference(token)) throw new Error('parse');
      if (peek() === ':') {
        consume();
        const end = consume();
        if (!end || !/^\$?[A-Za-z]{1,3}\$?\d+$/.test(end) || !parseReference(end)) throw new Error('parse');
        return { type: 'range', start: token, end };
      }
      return { type: 'reference', address: token };
    }
    if (/^[A-Za-z_]/.test(token)) {
      if (consume() !== '(') throw new Error('parse');
      const args = [];
      if (peek() !== ')') {
        do {
          args.push(parseAdd());
          if (peek() !== ',') break;
          consume();
        } while (true);
      }
      if (consume() !== ')') throw new Error('parse');
      return { type: 'function', name: token.toUpperCase(), args };
    }
    throw new Error('parse');
  };
  const parsePower = () => {
    let node = parsePrimary();
    while (peek() === '^') { consume(); node = { type: 'binary', operator: '^', left: node, right: parsePrimary() }; }
    return node;
  };
  const parseMultiply = () => {
    let node = parsePower();
    while (peek() === '*' || peek() === '/') { const operator = consume(); node = { type: 'binary', operator, left: node, right: parsePower() }; }
    return node;
  };
  const parseAdd = () => {
    let node = parseMultiply();
    while (peek() === '+' || peek() === '-') { const operator = consume(); node = { type: 'binary', operator, left: node, right: parseMultiply() }; }
    return node;
  };
  try {
    const node = parseAdd();
    return index === tokens.length ? node : null;
  } catch { return null; }
}

const isSpreadsheetError = (value) => typeof value === 'string' && value.startsWith('#');
const numericValue = (value) => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : NaN;
  if (typeof value === 'string' && value.trim() === '') return 0;
  const converted = Number(value);
  return Number.isFinite(converted) ? converted : NaN;
};

export function evaluateSpreadsheet(cells = {}) {
  const memo = new Map();
  const evaluateCell = (address, stack = new Set()) => {
    const reference = parseReference(address);
    if (!reference) return '#REF!';
    const key = `${columnName(reference.column)}${reference.row + 1}`;
    if (memo.has(key)) return memo.get(key);
    if (stack.has(key)) return '#CYCLE!';
    const raw = String(cells[key] ?? '').trim();
    if (!raw) return 0;
    if (!raw.startsWith('=')) {
      const numeric = Number(raw);
      const value = raw !== '' && Number.isFinite(numeric) ? numeric : raw;
      memo.set(key, value);
      return value;
    }
    const node = parseFormula(raw.slice(1));
    if (!node) return '#PARSE!';
    const nextStack = new Set(stack);
    nextStack.add(key);
    const value = evaluateNode(node, nextStack);
    memo.set(key, value);
    return value;
  };

  const evaluateRange = (startAddress, endAddress, stack) => {
    const start = parseReference(startAddress);
    const end = parseReference(endAddress);
    if (!start || !end) return '#REF!';
    const rowMin = Math.min(start.row, end.row);
    const rowMax = Math.max(start.row, end.row);
    const colMin = Math.min(start.column, end.column);
    const colMax = Math.max(start.column, end.column);
    if ((rowMax - rowMin + 1) * (colMax - colMin + 1) > 1000) return '#REF!';
    const result = [];
    for (let row = rowMin; row <= rowMax; row++) {
      for (let column = colMin; column <= colMax; column++) result.push(evaluateCell(cellAddress(row, column), stack));
    }
    return result;
  };

  const evaluateNode = (node, stack) => {
    if (node.type === 'number') return node.value;
    if (node.type === 'reference') return evaluateCell(node.address, stack);
    if (node.type === 'range') return evaluateRange(node.start, node.end, stack);
    if (node.type === 'unary') {
      const value = evaluateNode(node.value, stack);
      if (isSpreadsheetError(value)) return value;
      const number = numericValue(value);
      return Number.isFinite(number) ? (node.operator === '-' ? -number : number) : '#VALUE!';
    }
    if (node.type === 'binary') {
      const left = evaluateNode(node.left, stack);
      const right = evaluateNode(node.right, stack);
      if (isSpreadsheetError(left)) return left;
      if (isSpreadsheetError(right)) return right;
      const a = numericValue(left);
      const b = numericValue(right);
      if (!Number.isFinite(a) || !Number.isFinite(b)) return '#VALUE!';
      if (node.operator === '+') return a + b;
      if (node.operator === '-') return a - b;
      if (node.operator === '*') return a * b;
      if (node.operator === '/') return b === 0 ? '#DIV/0!' : a / b;
      if (node.operator === '^') return a ** b;
      return '#VALUE!';
    }
    if (node.type === 'function') {
      const values = node.args.map((arg) => evaluateNode(arg, stack));
      const flattened = values.flat(Infinity);
      const error = flattened.find(isSpreadsheetError);
      if (error) return error;
      const numbers = flattened.map(numericValue).filter(Number.isFinite);
      if (node.name === 'SUM') return numbers.reduce((sum, value) => sum + value, 0);
      if (node.name === 'AVERAGE') return numbers.length ? numbers.reduce((sum, value) => sum + value, 0) / numbers.length : '#DIV/0!';
      if (node.name === 'MIN') return numbers.length ? Math.min(...numbers) : 0;
      if (node.name === 'MAX') return numbers.length ? Math.max(...numbers) : 0;
      if (node.name === 'COUNT') return numbers.length;
      return '#NAME?';
    }
    return '#VALUE!';
  };

  const result = {};
  for (const address of Object.keys(cells)) result[address] = evaluateCell(address);
  return result;
}

export function formatSpreadsheetValue(value) {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return '#VALUE!';
    return String(Number(value.toFixed(6)));
  }
  return String(value ?? '');
}

export function parseCsv(source) {
  const text = String(source || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') { value += '"'; index++; }
      else if (char === '"') quoted = false;
      else value += char;
    } else if (char === '"' && value === '') quoted = true;
    else if (char === ',') { row.push(value); value = ''; }
    else if (char === '\n') { row.push(value.replace(/\r$/, '')); rows.push(row); row = []; value = ''; }
    else value += char;
  }
  row.push(value.replace(/\r$/, ''));
  if (row.some((cell) => cell !== '') || rows.length === 0) rows.push(row);
  return rows;
}

export function stringifyCsv(rows) {
  return rows.map((row) => row.map((value) => {
    const text = String(value ?? '');
    return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  }).join(',')).join('\r\n');
}
