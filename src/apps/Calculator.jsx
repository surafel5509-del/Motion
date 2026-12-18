import React, { useEffect, useState } from 'react';
import { Icon } from '../lib/icons.jsx';

function safeCalculate(expression) {
  const exp = expression.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').trim();
  if (!exp || !/^[0-9+\-*/().%\s]+$/.test(exp)) throw new Error('Invalid expression');
  const result = Function(`"use strict"; return (${exp})`)();
  if (typeof result !== 'number' || !Number.isFinite(result)) throw new Error('Invalid result');
  return Number.parseFloat(result.toPrecision(12)).toString();
}
const isOperator = (value) => ['+', '−', '×', '÷', '-', '*', '/', '^', 'xʸ'].includes(value);
const numericDisplay = (value) => /^-?(?:\d+\.?\d*|\.\d+)$/.test(value);
const buttons = [
  { label: '%', type: 'percent' }, { label: 'CE', type: 'clear' }, { label: 'C', type: 'clearAll' }, { label: '⌫', type: 'back' },
  { label: '1/x', type: 'unary' }, { label: 'x²', type: 'unary' }, { label: '√x', type: 'unary' }, { label: '÷', type: 'op' },
  { label: '7', type: 'digit' }, { label: '8', type: 'digit' }, { label: '9', type: 'digit' }, { label: '×', type: 'op' },
  { label: '4', type: 'digit' }, { label: '5', type: 'digit' }, { label: '6', type: 'digit' }, { label: '−', type: 'op' },
  { label: '1', type: 'digit' }, { label: '2', type: 'digit' }, { label: '3', type: 'digit' }, { label: '+', type: 'op' },
  { label: '±', type: 'sign' }, { label: '0', type: 'digit' }, { label: '.', type: 'digit' }, { label: '=', type: 'equals' },
];

export function Calculator({ active = true }) {
  const [expr, setExpr] = useState('');
  const [display, setDisplay] = useState('0');
  const [history, setHistory] = useState([]);
  const [justEvaluated, setJustEvaluated] = useState(false);
  const [memory, setMemory] = useState(null);
  const [mode, setMode] = useState('Standard');
  const scientific = mode === 'Scientific';

  const press = (btn) => {
    const label = typeof btn === 'string' ? btn : btn.label;
    const type = typeof btn === 'string' ? (/^[0-9.]$/.test(btn) ? 'digit' : 'op') : btn.type;
    if (type === 'clearAll') { setExpr(''); setDisplay('0'); setJustEvaluated(false); return; }
    if (type === 'clear') {
      setExpr((prev) => isOperator(display) ? prev.replace(/[+\-*/]$/, '') : prev.replace(/(?:\d+\.?\d*|\.\d+)$/, ''));
      setDisplay('0'); setJustEvaluated(false); return;
    }
    if (type === 'back') {
      if (!numericDisplay(display)) { setExpr((prev) => prev.replace(/[+\-*/]$/, '')); setDisplay('0'); return; }
      const next = display.length > 1 ? display.slice(0, -1) : '0';
      setDisplay(next);
      setExpr((prev) => prev.endsWith(display) ? `${prev.slice(0, -display.length)}${next === '0' ? '' : next}` : prev);
      setJustEvaluated(false); return;
    }
    if (type === 'sign') {
      if (!numericDisplay(display)) return;
      const next = display.startsWith('-') ? display.slice(1) : `-${display}`;
      setDisplay(next);
      setExpr((prev) => prev.endsWith(display) ? `${prev.slice(0, -display.length)}${next}` : next);
      setJustEvaluated(false); return;
    }
    if (type === 'unary' || type === 'percent') {
      if (!numericDisplay(display)) return;
      const value = Number(display);
      let result = type === 'percent' ? value / 100 : label === '1/x' ? 1 / value : label === 'x²' ? value ** 2 : Math.sqrt(value);
      if (!Number.isFinite(result)) { setDisplay('Cannot calculate'); return; }
      const out = String(Number.parseFloat(result.toPrecision(12)));
      setDisplay(out); setExpr((prev) => prev.endsWith(display) ? `${prev.slice(0, -display.length)}${out}` : out); setJustEvaluated(true); return;
    }
    if (type === 'equals') {
      try {
        const result = safeCalculate(expr || display);
        setHistory((prev) => [{ expr: expr || display, result }, ...prev].slice(0, 8));
        setDisplay(result); setExpr(result); setJustEvaluated(true);
      } catch { setDisplay('Invalid input'); }
      return;
    }
    if (type === 'digit') {
      if (justEvaluated) {
        const next = label === '.' ? '0.' : label;
        setExpr(next); setDisplay(next); setJustEvaluated(false); return;
      }
      const currentIsOperand = numericDisplay(display);
      if (!currentIsOperand || /[+\-*/]$/.test(expr)) {
        const next = label === '.' ? '0.' : label;
        setExpr((prev) => `${prev}${next}`); setDisplay(next); setJustEvaluated(false); return;
      }
      if (label === '.' && display.includes('.')) return;
      const next = display === '0' && label !== '.' ? label : `${display}${label}`;
      setDisplay(next);
      setExpr((prev) => prev.endsWith(display) ? `${prev.slice(0, -display.length)}${next}` : `${prev}${label}`);
      return;
    }
    if (type === 'op') {
      const op = label === '×' ? '*' : label === '÷' ? '/' : label === '−' ? '-' : label;
      let source = justEvaluated ? display : expr || (numericDisplay(display) ? display : '');
      if (!source && op !== '-') return;
      source = source.replace(/[+\-*/]$/, '');
      setExpr(`${source}${op}`); setDisplay(label); setJustEvaluated(false); return;
    }
  };

  useEffect(() => {
    if (!active) return undefined;
    const onKey = (e) => {
      if (e.target?.closest?.('input,textarea,select,[role="dialog"]')) return;
      if (/^[0-9.]$/.test(e.key)) { press(e.key); e.preventDefault(); }
      if (['+', '-', '*', '/'].includes(e.key)) { press(e.key); e.preventDefault(); }
      if (e.key === 'Enter' || e.key === '=') { press({ label: '=', type: 'equals' }); e.preventDefault(); }
      if (e.key === 'Backspace') { press({ label: '⌫', type: 'back' }); e.preventDefault(); }
      if (e.key === 'Escape') press({ label: 'C', type: 'clearAll' });
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const memoryAction = (action) => {
    if (action === 'MC') setMemory(null);
    if (action === 'MR' && memory !== null) { setDisplay(String(memory)); setExpr(String(memory)); setJustEvaluated(true); }
    if (action === 'MS') setMemory(Number(display) || 0);
    if (action === 'M+') setMemory((m) => (m || 0) + (Number(display) || 0));
    if (action === 'M-') setMemory((m) => (m || 0) - (Number(display) || 0));
  };
  const scientificAction = (label) => {
    if (label === '(' || label === ')') { setExpr((prev) => `${prev}${label}`); setDisplay(label); setJustEvaluated(false); return; }
    if (label === 'xʸ') { const base = justEvaluated ? display : expr || display; setExpr(`${base}**`); setDisplay('^'); setJustEvaluated(false); return; }
    const value = Number(display);
    const fn = { π: () => Math.PI, e: () => Math.E, sin: () => Math.sin(value * Math.PI / 180), cos: () => Math.cos(value * Math.PI / 180), tan: () => Math.tan(value * Math.PI / 180), ln: () => Math.log(value), log: () => Math.log10(value), '10ˣ': () => 10 ** value, 'n!': () => Array.from({ length: Math.min(170, Math.max(0, Math.floor(value))) }, (_, i) => i + 1).reduce((a, b) => a * b, 1) }[label];
    if (!fn) return;
    const result = fn();
    if (!Number.isFinite(result)) { setDisplay('Cannot calculate'); return; }
    const output = String(Number.parseFloat(result.toPrecision(12)));
    setDisplay(output); setExpr(output); setJustEvaluated(true);
  };
  return <div className="calculator-app">
    <div className="calc-header"><div className="calc-mode-wrap"><button className="calc-mode" onClick={() => setMode(mode === 'Standard' ? 'Scientific' : 'Standard')}><Icon name="calculator" size={17}/>{mode}<Icon name="down" size={13}/></button><span className="calc-mem">{memory !== null ? 'M' : ''}</span></div><button className="tbtn2 icon-only" title="History"><Icon name="history" size={17}/></button></div>
    <div className="calc-display"><div className="calc-expr">{expr || '\u00a0'}</div><div className="calc-val" aria-live="polite">{display}</div></div>
    <div className="calc-memory">{['MC', 'MR', 'M+', 'M−', 'MS'].map((action) => <button key={action} onClick={() => memoryAction(action)} disabled={memory === null && ['MC', 'MR'].includes(action)}>{action}</button>)}</div>
    {scientific && <div className="calc-scientific">{['(', ')', 'π', 'e', 'xʸ', 'sin', 'cos', 'tan', 'ln', 'log', '10ˣ', 'n!'].map((label) => <button className="calc-science-btn" key={label} onClick={() => scientificAction(label)}>{label}</button>)}</div>}
    <div className={`calc-grid ${scientific ? 'sci' : ''}`}>{buttons.map((btn) => <button key={btn.label} className={`cbtn ${btn.type === 'op' ? 'op' : ''} ${btn.type === 'equals' ? 'eq' : ''}`} onClick={() => press(btn)}>{btn.label}</button>)}</div>
    {history.length > 0 && <div className="calc-history-list"><div className="calc-history-head">History <button onClick={() => setHistory([])}>Clear</button></div>{history.slice(0, 3).map((item, i) => <button className="calc-history-item" key={i} onClick={() => { setExpr(item.result); setDisplay(item.result); setJustEvaluated(true); }}><span>{item.expr} =</span><strong>{item.result}</strong></button>)}</div>}
  </div>;
}
