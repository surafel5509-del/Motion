export function createMinesweeperGrid(rows, columns, mineCount, safeIndex = -1, random = Math.random) {
  const total = rows * columns;
  const safe = new Set();
  if (safeIndex >= 0 && safeIndex < total) {
    const safeRow = Math.floor(safeIndex / columns);
    const safeColumn = safeIndex % columns;
    for (let row = Math.max(0, safeRow - 1); row <= Math.min(rows - 1, safeRow + 1); row++) {
      for (let column = Math.max(0, safeColumn - 1); column <= Math.min(columns - 1, safeColumn + 1); column++) safe.add(row * columns + column);
    }
  }
  let candidates = Array.from({ length: total }, (_, index) => index).filter((index) => !safe.has(index));
  if (candidates.length < mineCount) candidates = Array.from({ length: total }, (_, index) => index).filter((index) => index !== safeIndex);
  for (let index = candidates.length - 1; index > 0; index--) {
    const target = Math.min(index, Math.max(0, Math.floor(random() * (index + 1))));
    [candidates[index], candidates[target]] = [candidates[target], candidates[index]];
  }
  const mines = new Set(candidates.slice(0, Math.min(mineCount, candidates.length)));
  return Array.from({ length: total }, (_, index) => {
    const row = Math.floor(index / columns);
    const column = index % columns;
    let adjacent = 0;
    for (let nearRow = Math.max(0, row - 1); nearRow <= Math.min(rows - 1, row + 1); nearRow++) {
      for (let nearColumn = Math.max(0, column - 1); nearColumn <= Math.min(columns - 1, column + 1); nearColumn++) {
        if ((nearRow !== row || nearColumn !== column) && mines.has(nearRow * columns + nearColumn)) adjacent++;
      }
    }
    return { mine: mines.has(index), adjacent, revealed: false, flagged: false };
  });
}

export function revealMinesweeper(grid, startIndex, rows, columns) {
  if (!grid[startIndex] || grid[startIndex].revealed || grid[startIndex].flagged) return grid;
  const next = grid.map((cell) => ({ ...cell }));
  next[startIndex].revealed = true;
  if (next[startIndex].mine || next[startIndex].adjacent > 0) return next;
  const queue = [startIndex];
  const queued = new Set(queue);
  while (queue.length) {
    const index = queue.shift();
    const row = Math.floor(index / columns);
    const column = index % columns;
    for (let nearRow = Math.max(0, row - 1); nearRow <= Math.min(rows - 1, row + 1); nearRow++) {
      for (let nearColumn = Math.max(0, column - 1); nearColumn <= Math.min(columns - 1, column + 1); nearColumn++) {
        const neighbor = nearRow * columns + nearColumn;
        if (queued.has(neighbor) || next[neighbor].revealed || next[neighbor].flagged || next[neighbor].mine) continue;
        next[neighbor].revealed = true;
        if (next[neighbor].adjacent === 0) { queued.add(neighbor); queue.push(neighbor); }
      }
    }
  }
  return next;
}

export function toggleMinesweeperFlag(grid, index) {
  if (!grid[index] || grid[index].revealed) return grid;
  const next = grid.slice();
  next[index] = { ...grid[index], flagged: !grid[index].flagged };
  return next;
}

const blank2048 = () => Array.from({ length: 4 }, () => [0, 0, 0, 0]);
export function spawn2048Tile(board, random = Math.random) {
  const next = board.map((row) => row.slice());
  const empty = [];
  for (let row = 0; row < 4; row++) for (let column = 0; column < 4; column++) if (!next[row][column]) empty.push([row, column]);
  if (!empty.length) return next;
  const [row, column] = empty[Math.min(empty.length - 1, Math.max(0, Math.floor(random() * empty.length)))];
  next[row][column] = random() < 0.9 ? 2 : 4;
  return next;
}

export function create2048Board(random = Math.random) {
  return spawn2048Tile(spawn2048Tile(blank2048(), random), random);
}

export function slide2048Line(line) {
  const compact = line.filter(Boolean);
  const merged = [];
  let score = 0;
  for (let index = 0; index < compact.length; index++) {
    if (compact[index] === compact[index + 1]) {
      const value = compact[index] * 2;
      merged.push(value);
      score += value;
      index++;
    } else merged.push(compact[index]);
  }
  while (merged.length < 4) merged.push(0);
  return { line: merged, score };
}

export function move2048Board(board, direction, random = Math.random) {
  const original = board.map((row) => row.slice());
  const next = blank2048();
  let score = 0;
  if (direction === 'left' || direction === 'right') {
    for (let row = 0; row < 4; row++) {
      const source = direction === 'right' ? original[row].slice().reverse() : original[row];
      const result = slide2048Line(source);
      const line = direction === 'right' ? result.line.reverse() : result.line;
      next[row] = line;
      score += result.score;
    }
  } else if (direction === 'up' || direction === 'down') {
    for (let column = 0; column < 4; column++) {
      const source = Array.from({ length: 4 }, (_, row) => original[row][column]);
      if (direction === 'down') source.reverse();
      const result = slide2048Line(source);
      const line = direction === 'down' ? result.line.reverse() : result.line;
      for (let row = 0; row < 4; row++) next[row][column] = line[row];
      score += result.score;
    }
  } else return { board: original, score: 0, moved: false };
  const moved = next.some((row, rowIndex) => row.some((value, column) => value !== original[rowIndex][column]));
  return { board: moved ? spawn2048Tile(next, random) : original, score, moved };
}

export function canMove2048(board) {
  for (let row = 0; row < 4; row++) {
    for (let column = 0; column < 4; column++) {
      if (!board[row][column]) return true;
      if (column < 3 && board[row][column] === board[row][column + 1]) return true;
      if (row < 3 && board[row][column] === board[row + 1][column]) return true;
    }
  }
  return false;
}

export function createSnakeGame(width = 18, height = 14, random = Math.random) {
  const centerX = Math.floor(width / 2);
  const centerY = Math.floor(height / 2);
  const snake = [{ x: centerX, y: centerY }, { x: centerX + 1, y: centerY }, { x: centerX + 2, y: centerY }];
  const free = [];
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (!snake.some((part) => part.x === x && part.y === y)) free.push({ x, y });
  const food = free[Math.min(free.length - 1, Math.max(0, Math.floor(random() * free.length)))];
  return { width, height, snake, direction: 'left', nextDirection: 'left', food, score: 0, status: 'ready' };
}

export function turnSnake(state, direction) {
  const opposite = { left: 'right', right: 'left', up: 'down', down: 'up' };
  if (opposite[state.direction] === direction) return state;
  return { ...state, nextDirection: direction };
}

export function stepSnake(state, random = Math.random) {
  if (state.status !== 'playing') return state;
  const direction = state.nextDirection || state.direction;
  const vectors = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
  const [dx, dy] = vectors[direction] || vectors.left;
  const head = state.snake[0];
  const nextHead = { x: head.x + dx, y: head.y + dy };
  const eating = nextHead.x === state.food.x && nextHead.y === state.food.y;
  const collisionBody = eating ? state.snake : state.snake.slice(0, -1);
  if (nextHead.x < 0 || nextHead.y < 0 || nextHead.x >= state.width || nextHead.y >= state.height || collisionBody.some((part) => part.x === nextHead.x && part.y === nextHead.y)) {
    return { ...state, direction, status: 'over' };
  }
  const snake = [nextHead, ...state.snake];
  if (!eating) snake.pop();
  let food = state.food;
  let status = 'playing';
  if (eating) {
    const occupied = new Set(snake.map((part) => `${part.x},${part.y}`));
    const free = [];
    for (let y = 0; y < state.height; y++) for (let x = 0; x < state.width; x++) if (!occupied.has(`${x},${y}`)) free.push({ x, y });
    if (free.length) food = free[Math.min(free.length - 1, Math.max(0, Math.floor(random() * free.length)))];
    else { food = null; status = 'won'; }
  }
  return { ...state, snake, direction, nextDirection: direction, food, score: state.score + (eating ? 10 : 0), status };
}

export const SUITS = ['♠', '♥', '♣', '♦'];
const cardColor = (suit) => (suit === '♥' || suit === '♦' ? 'red' : 'black');
export function createSolitaireGame(random = Math.random) {
  const deck = SUITS.flatMap((suit, suitIndex) => Array.from({ length: 13 }, (_, rankIndex) => ({
    id: `${suit}-${rankIndex + 1}`,
    suit,
    suitIndex,
    rank: rankIndex + 1,
    color: cardColor(suit),
    faceUp: false,
  })));
  for (let index = deck.length - 1; index > 0; index--) {
    const target = Math.min(index, Math.max(0, Math.floor(random() * (index + 1))));
    [deck[index], deck[target]] = [deck[target], deck[index]];
  }
  const columns = Array.from({ length: 7 }, (_, columnIndex) => {
    const pile = deck.splice(0, columnIndex + 1);
    pile[pile.length - 1].faceUp = true;
    return pile;
  });
  return { stock: deck, waste: [], foundations: [[], [], [], []], columns, moves: 0, score: 0, status: 'playing' };
}

export function solitaireCanDropOnColumn(cards, destination) {
  if (!cards?.length) return false;
  if (!destination?.length) return cards[0].rank === 13;
  const top = destination[destination.length - 1];
  return top.faceUp && top.color !== cards[0].color && top.rank === cards[0].rank + 1;
}

export function solitaireCanDropOnFoundation(card, foundation) {
  if (!card || !card.faceUp) return false;
  if (!foundation?.length) return card.rank === 1;
  const top = foundation[foundation.length - 1];
  return top.suit === card.suit && top.rank + 1 === card.rank;
}

function getSolitaireCards(state, from) {
  if (from.type === 'waste') return state.waste.length ? [state.waste[state.waste.length - 1]] : [];
  if (from.type === 'foundation') return Number.isInteger(from.index) && from.index >= 0 && from.index < state.foundations.length ? state.foundations[from.index].slice(-1) : [];
  if (from.type === 'column') {
    const pile = Number.isInteger(from.index) && from.index >= 0 ? state.columns[from.index] : null;
    if (!pile || !Number.isInteger(from.cardIndex) || from.cardIndex < 0 || from.cardIndex >= pile.length) return [];
    return pile.slice(from.cardIndex);
  }
  return [];
}

export function moveSolitaireCards(state, from, to) {
  const moving = getSolitaireCards(state, from).map((card) => ({ ...card }));
  if (!moving.length) return state;
  if (from.type === to.type && from.index === to.index) return state;
  if (to.type === 'column' && (!Number.isInteger(to.index) || to.index < 0 || to.index >= state.columns.length || !solitaireCanDropOnColumn(moving, state.columns[to.index]))) return state;
  if (to.type === 'foundation' && (!Number.isInteger(to.index) || to.index < 0 || to.index >= state.foundations.length || moving.length !== 1 || !solitaireCanDropOnFoundation(moving[0], state.foundations[to.index]))) return state;
  if (to.type !== 'column' && to.type !== 'foundation') return state;
  const next = {
    ...state,
    stock: state.stock.map((card) => ({ ...card })),
    waste: state.waste.map((card) => ({ ...card })),
    foundations: state.foundations.map((pile) => pile.map((card) => ({ ...card }))),
    columns: state.columns.map((pile) => pile.map((card) => ({ ...card }))),
    moves: state.moves + 1,
    score: state.score + (to.type === 'foundation' ? 10 : 0),
  };
  if (from.type === 'waste') next.waste.pop();
  else if (from.type === 'foundation') next.foundations[from.index].pop();
  else if (from.type === 'column') {
    next.columns[from.index].splice(from.cardIndex);
    const top = next.columns[from.index].at(-1);
    if (top && !top.faceUp) { top.faceUp = true; next.score += 5; }
  }
  if (to.type === 'column') next.columns[to.index].push(...moving);
  else next.foundations[to.index].push(...moving);
  if (next.foundations.reduce((sum, pile) => sum + pile.length, 0) === 52) next.status = 'won';
  return next;
}

export function drawSolitaireCard(state) {
  const next = {
    ...state,
    stock: state.stock.slice(),
    waste: state.waste.slice(),
    foundations: state.foundations.map((pile) => pile.slice()),
    columns: state.columns.map((pile) => pile.slice()),
    moves: state.moves + 1,
  };
  if (next.stock.length) {
    const card = next.stock.pop();
    next.waste.push({ ...card, faceUp: true });
  } else if (next.waste.length) {
    next.stock = next.waste.slice().reverse().map((card) => ({ ...card, faceUp: false }));
    next.waste = [];
  } else return state;
  return next;
}
