import { describe, expect, it } from 'vitest';
import {
  canMove2048, create2048Board, createMinesweeperGrid, createSolitaireGame,
  createSnakeGame, drawSolitaireCard, move2048Board, moveSolitaireCards,
  revealMinesweeper, slide2048Line, solitaireCanDropOnColumn, stepSnake, toggleMinesweeperFlag,
} from './games.js';

describe('offline game engines', () => {
  it('creates first-click-safe Minesweeper boards and flood-reveals empty areas', () => {
    const grid = createMinesweeperGrid(8, 8, 10, 27, () => 0.42);
    expect(grid).toHaveLength(64);
    expect(grid[27].mine).toBe(false);
    expect(grid.reduce((sum, cell) => sum + Number(cell.mine), 0)).toBe(10);
    const revealed = revealMinesweeper(grid, 27, 8, 8);
    expect(revealed[27].revealed).toBe(true);
    expect(revealed.filter((cell) => cell.revealed).length).toBeGreaterThan(1);
    const flagged = toggleMinesweeperFlag(revealed, 1);
    expect(flagged[1].flagged).toBe(true);
  });

  it('merges each 2048 tile once per move and tracks the merge score', () => {
    expect(slide2048Line([2, 2, 2, 2])).toEqual({ line: [4, 4, 0, 0], score: 8 });
    expect(slide2048Line([2, 2, 4, 0])).toEqual({ line: [4, 4, 0, 0], score: 4 });
    const board = [[2, 2, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
    const result = move2048Board(board, 'left', () => 0.5);
    expect(result.moved).toBe(true);
    expect(result.score).toBe(4);
    expect(result.board[0][0]).toBe(4);
    expect(result.board.flat().filter(Boolean)).toHaveLength(2);
    expect(create2048Board(() => 0.5).flat().filter(Boolean)).toHaveLength(2);
    expect(canMove2048(result.board)).toBe(true);
  });

  it('starts a snake game and ends cleanly at a wall collision', () => {
    let game = createSnakeGame(8, 8, () => 0);
    game = { ...game, status: 'playing', snake: [{ x: 0, y: 0 }], direction: 'left', nextDirection: 'left' };
    expect(stepSnake(game).status).toBe('over');
  });

  it('deals a complete Solitaire game, draws stock, and validates legal stacking', () => {
    const game = createSolitaireGame(() => 0.7);
    expect(game.columns.map((pile) => pile.length)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(game.columns.flat().length + game.stock.length).toBe(52);
    const drawn = drawSolitaireCard(game);
    expect(drawn.waste).toHaveLength(1);
    expect(drawn.stock).toHaveLength(game.stock.length - 1);
    const king = { rank: 13, color: 'red', faceUp: true };
    const queen = { rank: 12, color: 'black', faceUp: true };
    expect(solitaireCanDropOnColumn([king], [])).toBe(true);
    expect(solitaireCanDropOnColumn([queen], [king])).toBe(true);
    const unchanged = moveSolitaireCards(game, { type: 'waste' }, { type: 'foundation', index: 0 });
    expect(unchanged).toBe(game);
    const invalidTarget = moveSolitaireCards(drawn, { type: 'waste' }, { type: 'foundation', index: 99 });
    expect(invalidTarget).toBe(drawn);
  });
});
