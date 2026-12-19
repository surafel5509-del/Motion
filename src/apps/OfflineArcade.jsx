import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from '../lib/icons.jsx';
import {
  canMove2048, create2048Board, createMinesweeperGrid, createSolitaireGame, createSnakeGame,
  drawSolitaireCard, move2048Board, moveSolitaireCards, revealMinesweeper,
  stepSnake, toggleMinesweeperFlag, turnSnake,
} from '../lib/games.js';

const GAME_MENU = [
  { id: 'solitaire', name: 'Solitaire', subtitle: 'A classic, thoughtfully dealt.', icon: 'cards', tint: 'violet', label: 'KLONDIKE' },
  { id: 'minesweeper', name: 'Minesweeper', subtitle: 'Clear the field. Trust your logic.', icon: 'bomb', tint: 'rose', label: 'LOGIC' },
  { id: '2048', name: '2048', subtitle: 'Slide, merge, reach the tile.', icon: 'grid', tint: 'amber', label: 'PUZZLE' },
  { id: 'snake', name: 'Snake', subtitle: 'One more apple. One more turn.', icon: 'activity', tint: 'green', label: 'ARCADE' },
];
const MINE_LEVELS = {
  easy: { rows: 9, columns: 9, mines: 10, label: 'Beginner' },
  medium: { rows: 16, columns: 16, mines: 40, label: 'Intermediate' },
  hard: { rows: 16, columns: 24, mines: 70, label: 'Expert' },
};
const DIRECTIONS = {
  ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down',
  ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right',
};
function newMineSession(level = 'easy') {
  const config = MINE_LEVELS[level] || MINE_LEVELS.easy;
  return {
    level,
    ...config,
    grid: Array.from({ length: config.rows * config.columns }, () => ({ mine: false, adjacent: 0, revealed: false, flagged: false })),
    started: false,
    status: 'ready',
    seconds: 0,
    flagMode: false,
  };
}
function cardRank(rank) { return rank === 1 ? 'A' : rank === 11 ? 'J' : rank === 12 ? 'Q' : rank === 13 ? 'K' : String(rank); }
function cardDescription(card) { return `${cardRank(card.rank)} of ${({ '♠': 'spades', '♥': 'hearts', '♣': 'clubs', '♦': 'diamonds' })[card.suit]}`; }
function formatClock(seconds) { return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`; }
function neighborIndexes(index, rows, columns) {
  const row = Math.floor(index / columns);
  const column = index % columns;
  const result = [];
  for (let y = Math.max(0, row - 1); y <= Math.min(rows - 1, row + 1); y++) {
    for (let x = Math.max(0, column - 1); x <= Math.min(columns - 1, column + 1); x++) {
      const candidate = y * columns + x;
      if (candidate !== index) result.push(candidate);
    }
  }
  return result;
}

function ArcadeScore({ label, value, icon = 'trophy' }) {
  return <div className="arcade-score"><span className="arcade-score-icon"><Icon name={icon} size={15} /></span><span><small>{label}</small><strong>{value}</strong></span></div>;
}

export function OfflineArcade({ appData, setAppData, showToast }) {
  const savedArcade = appData?.arcade || {};
  const initialGame = GAME_MENU.some((game) => game.id === savedArcade.activeGame) ? savedArcade.activeGame : 'solitaire';
  const [activeGame, setActiveGame] = useState(initialGame);
  const highScores = savedArcade.highScores || {};
  const bestTimes = savedArcade.bestTimes || {};

  const selectGame = (gameId) => {
    setActiveGame(gameId);
    setAppData((current) => ({ ...current, arcade: { ...(current.arcade || {}), activeGame: gameId } }));
  };
  const recordScore = useCallback((gameId, score) => {
    if (!Number.isFinite(score) || score <= 0) return;
    setAppData((current) => {
      const arcade = current.arcade || {};
      const scores = arcade.highScores || {};
      if (score <= (scores[gameId] || 0)) return current;
      return { ...current, arcade: { ...arcade, highScores: { ...scores, [gameId]: score } } };
    });
  }, [setAppData]);
  const recordBestTime = useCallback((gameId, seconds) => {
    if (!Number.isFinite(seconds) || seconds <= 0) return;
    setAppData((current) => {
      const arcade = current.arcade || {};
      const times = arcade.bestTimes || {};
      if (times[gameId] && times[gameId] <= seconds) return current;
      return { ...current, arcade: { ...arcade, bestTimes: { ...times, [gameId]: seconds } } };
    });
  }, [setAppData]);
  const selected = GAME_MENU.find((game) => game.id === activeGame) || GAME_MENU[0];
  const bestLabel = activeGame === 'minesweeper'
    ? (bestTimes.minesweeper ? formatClock(bestTimes.minesweeper) : '—')
    : (highScores[activeGame] ? highScores[activeGame].toLocaleString() : '—');

  return <div className="arcade-app">
    <header className="arcade-topbar"><div className="arcade-brand-mark"><Icon name="gamepad" size={20} /></div><div className="arcade-brand-copy"><strong>Offline Arcade</strong><small>FOUR CLASSICS · ZERO CONNECTION REQUIRED</small></div><div className="arcade-top-spacer" /><span className="arcade-session-badge"><i />Saved on this device</span></header>
    <div className="arcade-layout">
      <aside className="arcade-library">
        <div className="arcade-library-caption">YOUR ARCADE</div>
        <div className="arcade-game-list">{GAME_MENU.map((game, index) => <button key={game.id} className={`arcade-game-link ${activeGame === game.id ? 'active' : ''}`} onClick={() => selectGame(game.id)} aria-current={activeGame === game.id ? 'page' : undefined}><span className={`arcade-game-icon ${game.tint}`}><Icon name={game.icon} size={18} /></span><span className="arcade-game-link-copy"><strong>{game.name}</strong><small>{game.subtitle}</small></span><span className="arcade-game-index">0{index + 1}</span></button>)}</div>
        <div className="arcade-library-bottom"><span className="arcade-offline-seal"><Icon name="shield" size={15} /></span><span><strong>Play offline</strong><small>No sign-in. No ads. No network.</small></span></div>
      </aside>
      <main className="arcade-main">
        <header className="arcade-game-heading"><div className={`arcade-heading-icon ${selected.tint}`}><Icon name={selected.icon} size={23} /></div><div className="arcade-heading-copy"><span className="arcade-eyebrow">{selected.label} · CLASSICS COLLECTION</span><h1>{selected.name}</h1><p>{selected.subtitle}</p></div><div className="arcade-heading-score"><ArcadeScore label={activeGame === 'minesweeper' ? 'BEST TIME' : 'PERSONAL BEST'} value={bestLabel} /></div></header>
        <section className={`arcade-game-viewport ${activeGame === 'solitaire' ? 'active' : ''}`} aria-hidden={activeGame !== 'solitaire'}><SolitaireGame active={activeGame === 'solitaire'} bestScore={highScores.solitaire || 0} recordScore={recordScore} showToast={showToast} /></section>
        <section className={`arcade-game-viewport ${activeGame === 'minesweeper' ? 'active' : ''}`} aria-hidden={activeGame !== 'minesweeper'}><MinesweeperGame active={activeGame === 'minesweeper'} bestTime={bestTimes.minesweeper || 0} recordBestTime={recordBestTime} showToast={showToast} /></section>
        <section className={`arcade-game-viewport ${activeGame === '2048' ? 'active' : ''}`} aria-hidden={activeGame !== '2048'}><Game2048 active={activeGame === '2048'} bestScore={highScores['2048'] || 0} recordScore={recordScore} /></section>
        <section className={`arcade-game-viewport ${activeGame === 'snake' ? 'active' : ''}`} aria-hidden={activeGame !== 'snake'}><SnakeGame active={activeGame === 'snake'} bestScore={highScores.snake || 0} recordScore={recordScore} /></section>
      </main>
    </div>
    <footer className="arcade-footer"><span><Icon name="shield" size={13} />Your games and records stay in local app storage.</span><span>Keyboard and touch controls supported</span></footer>
  </div>;
}

function SolitaireGame({ active, bestScore, recordScore, showToast }) {
  const [game, setGame] = useState(() => createSolitaireGame());
  const [selection, setSelection] = useState(null);
  const dragSource = useRef(null);
  const wonNotice = useRef(false);
  const won = game.status === 'won';

  useEffect(() => { if (game.score > bestScore) recordScore('solitaire', game.score); }, [bestScore, game.score, recordScore]);
  useEffect(() => {
    if (won && !wonNotice.current) { wonNotice.current = true; showToast('Beautifully played — you cleared the deck.'); }
    if (!won) wonNotice.current = false;
  }, [showToast, won]);

  const newGame = () => { setGame(createSolitaireGame()); setSelection(null); wonNotice.current = false; };
  const moveCards = (from, to) => {
    const next = moveSolitaireCards(game, from, to);
    if (next === game) return false;
    setGame(next);
    setSelection(null);
    return true;
  };
  const moveToFoundation = (from) => {
    for (let index = 0; index < 4; index++) if (moveCards(from, { type: 'foundation', index })) return true;
    return false;
  };
  const selectSource = (source) => {
    if (!selection) { setSelection(source); return; }
    if (selection.type === source.type && selection.index === source.index && selection.cardIndex === source.cardIndex) { setSelection(null); return; }
    if (!moveCards(selection, source.type === 'waste' ? { type: 'waste' } : source.type === 'foundation' ? { type: 'foundation', index: source.index } : { type: 'column', index: source.index })) setSelection(source);
  };
  const selectDestination = (destination) => {
    if (selection && !moveCards(selection, destination)) setSelection(null);
  };
  const draw = () => { setGame((current) => drawSolitaireCard(current)); setSelection(null); };
  const dragStart = (event, source) => {
    dragSource.current = source;
    setSelection(source);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', 'card');
  };
  const dragEnd = () => { dragSource.current = null; };
  const dropOn = (event, destination) => {
    event.preventDefault();
    const source = dragSource.current;
    if (source) moveCards(source, destination);
    dragSource.current = null;
  };
  const autoMove = (source) => { if (!moveToFoundation(source)) showToast('No legal foundation move for that card yet.'); };
  const quickMove = () => {
    const sources = [
      ...(game.waste.length ? [{ type: 'waste' }] : []),
      ...game.columns.flatMap((pile, index) => pile.length ? [{ type: 'column', index, cardIndex: pile.length - 1 }] : []),
    ];
    for (const source of sources) if (moveToFoundation(source)) return;
    showToast('No legal foundation move for that card yet.');
  };

  const renderCard = (card, source, extraClass = '', draggable = true, onCardClick = null) => {
    if (!card) return null;
    const isSelected = selection && selection.type === source.type && selection.index === source.index && selection.cardIndex === source.cardIndex;
    return <button type="button" key={card.id} className={`solitaire-card ${card.faceUp ? 'face-up' : 'face-down'} ${card.color === 'red' ? 'red' : ''} ${isSelected ? 'selected' : ''} ${extraClass}`} aria-label={card.faceUp ? cardDescription(card) : 'Face-down card'} aria-pressed={!!isSelected} disabled={!card.faceUp} draggable={card.faceUp && draggable} onClick={(event) => { if (!card.faceUp) return; event.stopPropagation(); if (onCardClick) onCardClick(); else selectSource(source); }} onDoubleClick={(event) => { event.stopPropagation(); if (card.faceUp && (source.type !== 'column' || source.cardIndex === game.columns[source.index].length - 1)) autoMove(source); }} onDragStart={(event) => dragStart(event, source)} onDragEnd={dragEnd}>
      {card.faceUp ? <><span className="solitaire-card-corner"><b>{cardRank(card.rank)}</b><i>{card.suit}</i></span><span className="solitaire-card-center">{card.suit}</span><span className="solitaire-card-corner bottom"><b>{cardRank(card.rank)}</b><i>{card.suit}</i></span></> : <span className="solitaire-card-back-pattern"><i /><i /><i /><i /><i /><i /><i /><i /><i /></span>}
    </button>;
  };

  return <div className="solitaire-game">
    <div className="arcade-board-toolbar"><div className="solitaire-stats"><span><small>MOVES</small><strong>{game.moves}</strong></span><i /><span><small>SCORE</small><strong>{game.score}</strong></span><i /><span><small>BEST</small><strong>{bestScore || '—'}</strong></span></div><div className="arcade-toolbar-actions"><button className="arcade-secondary-button" onClick={quickMove}><Icon name="sparkles" size={15} /><span>Quick move</span></button><button className="arcade-primary-button" onClick={newGame}><Icon name="refresh" size={15} /><span>New deal</span></button></div></div>
    <div className="solitaire-table" aria-label="Klondike Solitaire game board">
      <div className="solitaire-top-row">
        <div className="solitaire-stock-area"><button type="button" className={`solitaire-card solitaire-stock ${game.stock.length ? 'has-card' : ''}`} aria-label={game.stock.length ? `Draw from stock, ${game.stock.length} cards remaining` : game.waste.length ? 'Recycle waste into stock' : 'Stock empty'} onClick={draw}>{game.stock.length ? <span className="solitaire-card-back-pattern"><i /><i /><i /><i /><i /><i /><i /><i /><i /></span> : <span className="solitaire-recycle"><Icon name="refresh" size={21} /></span>}</button><small>{game.stock.length ? game.stock.length : game.waste.length ? 'REDEAL' : 'EMPTY'}</small></div>
        <div className="solitaire-waste-area" aria-label="Waste pile">{game.waste.slice(-3).map((card, index, visible) => <span className="solitaire-waste-card" key={card.id} style={{ left: `${index * 20}px`, zIndex: index + 1 }}>{renderCard(card, { type: 'waste' }, '', index === visible.length - 1)}</span>)}{!game.waste.length && <div className="solitaire-slot"><span>WASTE</span></div>}</div>
        <div className="solitaire-top-spacer" />
        <div className="solitaire-foundations">{game.foundations.map((pile, index) => <div key={index} className={`solitaire-foundation ${selection ? 'drop-target' : ''}`} onDragOver={(event) => event.preventDefault()} onDrop={(event) => dropOn(event, { type: 'foundation', index })}>{pile.length ? renderCard(pile[pile.length - 1], { type: 'foundation', index }, '', true, () => selection ? selectDestination({ type: 'foundation', index }) : selectSource({ type: 'foundation', index })) : <button type="button" className="solitaire-foundation-empty" aria-label={`Empty foundation ${index + 1}`} onClick={() => selection && selectDestination({ type: 'foundation', index })}><span>{['♠', '♥', '♣', '♦'][index]}</span></button>}</div>)}</div>
      </div>
      <div className="solitaire-columns">{game.columns.map((pile, columnIndex) => <div className="solitaire-column" key={columnIndex} onDragOver={(event) => event.preventDefault()} onDrop={(event) => dropOn(event, { type: 'column', index: columnIndex })}>
        {pile.length ? pile.map((card, cardIndex) => <div className="solitaire-column-card" style={{ '--card-step': cardIndex === pile.length - 1 ? 'var(--arcade-card-height)' : card.faceUp ? '31px' : '20px' }} key={card.id}>{renderCard(card, { type: 'column', index: columnIndex, cardIndex }, '', true)}</div>) : <button type="button" className="solitaire-empty-column" aria-label={`Empty column ${columnIndex + 1}`} onClick={() => selectDestination({ type: 'column', index: columnIndex })}><span>K</span></button>}
      </div>)}</div>
      {won && <div className="arcade-win-banner"><Icon name="trophy" size={17} /><span><strong>Deck complete.</strong> The board is yours.</span><button onClick={newGame}>Deal again</button></div>}
    </div>
    <div className="solitaire-hint"><Icon name="info" size={14} /><span>Drag cards, or select a card then a destination. Double-click a card to send it to a foundation.</span></div>
  </div>;
}

function MinesweeperGame({ active, bestTime, recordBestTime, showToast }) {
  const [game, setGame] = useState(() => newMineSession('easy'));
  const notice = useRef('');
  const flagCount = useMemo(() => game.grid.filter((cell) => cell.flagged).length, [game.grid]);

  useEffect(() => {
    if (!active || game.status !== 'playing' || !game.started) return undefined;
    const timer = window.setInterval(() => setGame((current) => ({ ...current, seconds: current.seconds + 1 })), 1000);
    return () => window.clearInterval(timer);
  }, [active, game.started, game.status]);
  useEffect(() => {
    if (game.status === 'won') {
      recordBestTime('minesweeper', game.seconds);
      if (notice.current !== 'won') showToast(`Field cleared in ${formatClock(game.seconds)}. Nicely done.`);
      notice.current = 'won';
    } else if (game.status === 'lost') {
      if (notice.current !== 'lost') showToast('That was a mine. Reset the board and try again.');
      notice.current = 'lost';
    } else notice.current = '';
  }, [game.seconds, game.status, recordBestTime, showToast]);

  const newGame = (level = game.level) => { setGame(newMineSession(level)); notice.current = ''; };
  const checkResult = (grid, current) => {
    if (grid.some((cell) => cell.revealed && cell.mine)) return { ...current, grid: grid.map((cell) => cell.mine ? { ...cell, revealed: true } : cell), status: 'lost' };
    const revealed = grid.filter((cell) => cell.revealed && !cell.mine).length;
    if (revealed === current.rows * current.columns - current.mines) return { ...current, grid, status: 'won' };
    return { ...current, grid, status: 'playing' };
  };
  const revealCell = (index) => {
    setGame((current) => {
      if (current.status === 'won' || current.status === 'lost' || current.flagMode) return current;
      const firstClick = !current.started;
      let grid = firstClick ? createMinesweeperGrid(current.rows, current.columns, current.mines, index) : current.grid;
      if (firstClick) grid = grid.map((cell, cellIndex) => ({ ...cell, flagged: current.grid[cellIndex]?.flagged || false }));
      if (grid[index]?.flagged) return current;
      const clicked = grid[index];
      if (clicked?.revealed && clicked.adjacent > 0) {
        const neighbors = neighborIndexes(index, current.rows, current.columns);
        const adjacentFlags = neighbors.filter((near) => grid[near].flagged).length;
        if (adjacentFlags === clicked.adjacent) {
          neighbors.filter((near) => !grid[near].flagged && !grid[near].revealed).forEach((near) => { grid = revealMinesweeper(grid, near, current.rows, current.columns); });
        } else return current;
      } else grid = revealMinesweeper(grid, index, current.rows, current.columns);
      const prepared = { ...current, started: true, seconds: firstClick ? 0 : current.seconds };
      return checkResult(grid, prepared);
    });
  };
  const toggleFlag = (index) => setGame((current) => {
    if (current.status === 'won' || current.status === 'lost') return current;
    const grid = toggleMinesweeperFlag(current.grid, index);
    return grid === current.grid ? current : { ...current, grid };
  });
  const setLevel = (level) => newGame(level);

  return <div className="minesweeper-game">
    <div className="arcade-board-toolbar"><div className="mine-status-group"><div className="mine-counter"><span className="mine-counter-icon"><Icon name="flag" size={16} /></span><span><small>MINES LEFT</small><strong>{game.mines - flagCount}</strong></span></div><div className="mine-counter"><span className="mine-counter-icon timer"><Icon name="stopwatch" size={16} /></span><span><small>TIME</small><strong>{formatClock(game.seconds)}</strong></span></div><div className="mine-counter mine-best"><span><small>BEST</small><strong>{bestTime ? formatClock(bestTime) : '—'}</strong></span></div></div><div className="arcade-toolbar-actions"><label className="mine-level-select"><span>Level</span><select value={game.level} onChange={(event) => setLevel(event.target.value)} aria-label="Minesweeper difficulty"><option value="easy">Beginner</option><option value="medium">Intermediate</option><option value="hard">Expert</option></select></label><button className="arcade-primary-button" onClick={() => newGame()}><Icon name="refresh" size={15} /><span>New game</span></button></div></div>
    <div className="mine-play-space"><div className={`mine-board-shell ${game.level === 'hard' ? 'wide' : ''}`}>
      <div className="mine-board-caption"><span><i className={game.status === 'lost' ? 'danger' : game.status === 'won' ? 'success' : ''} />{game.status === 'ready' ? 'READY WHEN YOU ARE' : game.status === 'playing' ? 'FIELD ACTIVE' : game.status === 'won' ? 'FIELD CLEARED' : 'MINE DETECTED'}</span><button className={`mine-flag-mode ${game.flagMode ? 'active' : ''}`} aria-pressed={game.flagMode} onClick={() => setGame((current) => ({ ...current, flagMode: !current.flagMode }))}><Icon name="flag" size={14} /><span>{game.flagMode ? 'Flag mode on' : 'Flag mode'}</span></button></div>
      <div className={`mine-grid ${game.level === 'hard' ? 'expert' : ''}`} style={{ '--mine-columns': game.columns, '--mine-count': game.rows * game.columns }} onContextMenu={(event) => event.preventDefault()}>
        {game.grid.map((cell, index) => <button type="button" key={index} className={`mine-cell ${cell.revealed ? 'revealed' : ''} ${cell.mine && cell.revealed ? 'mine-hit' : ''} ${cell.adjacent ? `number-${cell.adjacent}` : ''}`} aria-label={cell.revealed ? cell.mine ? `Mine at row ${Math.floor(index / game.columns) + 1}, column ${index % game.columns + 1}` : cell.adjacent ? `${cell.adjacent} adjacent mines` : 'Empty cleared square' : cell.flagged ? 'Flagged square' : `Hidden square, row ${Math.floor(index / game.columns) + 1}, column ${index % game.columns + 1}`} disabled={game.status === 'won' || game.status === 'lost'} onClick={() => game.flagMode ? toggleFlag(index) : revealCell(index)} onContextMenu={(event) => { event.preventDefault(); toggleFlag(index); }}>
          {cell.flagged ? <Icon name="flag" size={12} /> : cell.revealed && cell.mine ? <Icon name="bomb" size={13} /> : cell.revealed && cell.adjacent ? cell.adjacent : null}
        </button>)}
      </div>
      {(game.status === 'won' || game.status === 'lost') && <div className={`mine-result ${game.status}`}><span className="mine-result-icon"><Icon name={game.status === 'won' ? 'trophy' : 'bomb'} size={20} /></span><div><strong>{game.status === 'won' ? 'Field cleared!' : 'Mine found.'}</strong><small>{game.status === 'won' ? `Finished in ${formatClock(game.seconds)}.` : 'Every new board is a fresh start.'}</small></div><button onClick={() => newGame()}>Play again</button></div>}
      </div><p className="mine-help">Tap a square to reveal it. Right-click or turn on flag mode to mark a suspected mine. Your first reveal is always safe.</p></div>
  </div>;
}

function Game2048({ active, bestScore, recordScore }) {
  const [game, setGame] = useState(() => ({ board: create2048Board(), score: 0, status: 'playing', hasWon: false }));
  const touchStart = useRef(null);
  const move = useCallback((direction) => {
    setGame((current) => {
      if (current.status === 'over' || current.status === 'won') return current;
      const result = move2048Board(current.board, direction);
      if (!result.moved) return current;
      const score = current.score + result.score;
      let status = 'playing';
      let hasWon = current.hasWon;
      if (!hasWon && result.board.some((row) => row.some((value) => value >= 2048))) { status = 'won'; hasWon = true; }
      else if (!canMove2048(result.board)) status = 'over';
      return { board: result.board, score, status, hasWon };
    });
  }, []);
  useEffect(() => { if (game.score > bestScore) recordScore('2048', game.score); }, [bestScore, game.score, recordScore]);
  useEffect(() => {
    if (!active) return undefined;
    const onKeyDown = (event) => {
      if (!DIRECTIONS[event.key] || event.target?.closest?.('input,textarea,select')) return;
      event.preventDefault(); move(DIRECTIONS[event.key]);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, move]);
  const newGame = () => setGame({ board: create2048Board(), score: 0, status: 'playing', hasWon: false });
  const handleTouchStart = (event) => { const touch = event.touches[0]; touchStart.current = { x: touch.clientX, y: touch.clientY }; };
  const handleTouchEnd = (event) => {
    if (!touchStart.current) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - touchStart.current.x;
    const dy = touch.clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    move(Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'down' : 'up');
  };

  return <div className="game2048">
    <div className="arcade-board-toolbar"><div className="game2048-scores"><ArcadeScore label="SCORE" value={game.score.toLocaleString()} icon="activity" /><ArcadeScore label="BEST" value={bestScore ? bestScore.toLocaleString() : '—'} /></div><div className="arcade-toolbar-actions"><span className="game2048-hint">Join the numbers. Reach <strong>2048</strong>.</span><button className="arcade-primary-button" onClick={newGame}><Icon name="refresh" size={15} /><span>New game</span></button></div></div>
    <div className="game2048-play-space"><div className="game2048-board-wrap" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}><div className="game2048-board" role="application" aria-label="2048 game board. Use arrow keys or swipe to move tiles." tabIndex={0}>{game.board.flatMap((row, rowIndex) => row.map((value, columnIndex) => <div key={`${rowIndex}-${columnIndex}`} className={`game2048-tile ${value ? `tile-${Math.min(value, 2048)}` : 'empty'}`} aria-label={value ? String(value) : 'Empty'}>{value || ''}</div>))}</div>
      {game.status === 'won' && <div className="game2048-overlay"><span className="game2048-result-icon"><Icon name="trophy" size={24} /></span><h2>You made it.</h2><p>2048 is on the board. Keep going if you like.</p><button className="arcade-primary-button" onClick={() => setGame((current) => ({ ...current, status: 'playing' }))}>Keep playing</button><button className="arcade-quiet-button" onClick={newGame}>Start over</button></div>}
      {game.status === 'over' && <div className="game2048-overlay"><span className="game2048-result-icon"><Icon name="grid" size={24} /></span><h2>No moves left</h2><p>Your best tile was {Math.max(...game.board.flat()).toLocaleString()}.</p><button className="arcade-primary-button" onClick={newGame}>Try again</button></div>}
      </div><div className="game2048-tips"><div><span className="game2048-tip-icon"><Icon name="sparkles" size={16} /></span><strong>Plan the corners</strong><small>Keep your largest tile anchored in one corner.</small></div><div><span className="game2048-tip-icon"><Icon name="activity" size={16} /></span><strong>Build a chain</strong><small>Keep values in order along one edge.</small></div></div></div>
  </div>;
}

function SnakeGame({ active, bestScore, recordScore }) {
  const [game, setGame] = useState(() => createSnakeGame());
  const touchStart = useRef(null);
  const speed = Math.max(72, 145 - Math.floor(game.score / 50) * 5);
  useEffect(() => { if (game.score > bestScore) recordScore('snake', game.score); }, [bestScore, game.score, recordScore]);
  useEffect(() => {
    if (!active || game.status !== 'playing') return undefined;
    const timer = window.setInterval(() => setGame((current) => stepSnake(current)), speed);
    return () => window.clearInterval(timer);
  }, [active, game.status, speed]);
  const startGame = () => setGame({ ...createSnakeGame(), status: 'playing' });
  const changeDirection = (direction) => setGame((current) => {
    const base = current.status === 'ready' || current.status === 'paused' ? { ...current, status: 'playing' } : current;
    return turnSnake(base, direction);
  });
  useEffect(() => {
    if (!active) return undefined;
    const onKeyDown = (event) => {
      const direction = DIRECTIONS[event.key];
      if (!direction || event.target?.closest?.('input,textarea,select')) return;
      event.preventDefault();
      changeDirection(direction);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, game.direction, game.nextDirection]);
  const handleTouchStart = (event) => { const touch = event.touches[0]; touchStart.current = { x: touch.clientX, y: touch.clientY }; };
  const handleTouchEnd = (event) => {
    if (!touchStart.current) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - touchStart.current.x;
    const dy = touch.clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    changeDirection(Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'down' : 'up');
  };
  const occupied = useMemo(() => new Map(game.snake.map((part, index) => [`${part.x},${part.y}`, index])), [game.snake]);

  return <div className="snake-game">
    <div className="arcade-board-toolbar"><div className="game2048-scores"><ArcadeScore label="SCORE" value={game.score.toLocaleString()} icon="activity" /><ArcadeScore label="BEST" value={bestScore ? bestScore.toLocaleString() : '—'} /></div><div className="arcade-toolbar-actions"><span className="snake-speed-label"><i />{game.status === 'playing' ? `PACE ${speed} ms` : 'READY'}</span><button className="arcade-primary-button" onClick={() => game.status === 'playing' ? setGame((current) => ({ ...current, status: 'paused' })) : game.status === 'paused' ? setGame((current) => ({ ...current, status: 'playing' })) : startGame()}><Icon name={game.status === 'playing' ? 'pause' : game.status === 'paused' ? 'play' : 'refresh'} size={15} /><span>{game.status === 'playing' ? 'Pause' : game.status === 'paused' ? 'Resume' : 'New game'}</span></button></div></div>
    <div className="snake-play-space"><div className="snake-board-wrap" onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}><div className="snake-board" role="application" aria-label="Snake game board. Use arrow keys, WASD, or swipe to move." style={{ '--snake-columns': game.width, '--snake-rows': game.height }} tabIndex={0}>{Array.from({ length: game.width * game.height }, (_, index) => {
        const x = index % game.width;
        const y = Math.floor(index / game.width);
        const partIndex = occupied.get(`${x},${y}`);
        const isHead = partIndex === 0;
        const isFood = game.food?.x === x && game.food?.y === y;
        return <span key={index} className={`snake-cell ${partIndex !== undefined ? isHead ? 'head' : 'body' : ''} ${isFood ? 'food' : ''}`}>{isFood && <i />}</span>;
      })}
      {(game.status === 'ready' || game.status === 'paused' || game.status === 'over' || game.status === 'won') && <div className="snake-overlay"><span className="snake-overlay-icon"><Icon name={game.status === 'over' ? 'refresh' : game.status === 'won' ? 'trophy' : game.status === 'paused' ? 'pause' : 'gamepad'} size={24} /></span><h2>{game.status === 'ready' ? 'Ready when you are.' : game.status === 'paused' ? 'Game paused.' : game.status === 'won' ? 'Perfect run.' : 'That’s the wall.'}</h2><p>{game.status === 'ready' ? 'Collect the glowing apples. Try not to meet yourself.' : game.status === 'paused' ? 'Take a breath, then pick up where you left off.' : game.status === 'won' ? 'You filled the whole board.' : `You scored ${game.score} points. Give it another go?`}</p><button className="arcade-primary-button" onClick={() => game.status === 'paused' ? setGame((current) => ({ ...current, status: 'playing' })) : startGame()}>{game.status === 'ready' ? 'Start game' : game.status === 'paused' ? 'Resume' : 'Play again'}</button></div>}
      </div><div className="snake-controls"><span className="snake-controls-label">TOUCH CONTROLS</span><button aria-label="Move up" onClick={() => changeDirection('up')}><Icon name="up" size={16} /></button><div><button aria-label="Move left" onClick={() => changeDirection('left')}><Icon name="back" size={16} /></button><button aria-label="Move down" onClick={() => changeDirection('down')}><Icon name="down" size={16} /></button><button aria-label="Move right" onClick={() => changeDirection('right')}><Icon name="forward" size={16} /></button></div></div></div>
    </div>
  </div>;
}
