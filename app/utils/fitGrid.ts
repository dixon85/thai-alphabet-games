/**
 * Picks the number of columns that makes `count` square cells as large as possible inside a box.
 * Ties (when cells hit their maximum size) go to fewer empty cells, then fewer rows, so a wide screen
 * gets a wide board.
 */
export function fitGrid(count: number, width: number, height: number, gap: number, maxCell = 140): { cols: number, cell: number } {
  let best = { cols: Math.max(1, Math.min(count, 4)), cell: 0, empty: Infinity, rows: Infinity }
  for (let cols = 2; cols <= Math.max(2, count); cols++) {
    const rows = Math.ceil(count / cols)
    const cell = Math.min((width - gap * (cols - 1)) / cols, (height - gap * (rows - 1)) / rows, maxCell)
    const empty = rows * cols - count
    const tie = Math.abs(cell - best.cell) <= 0.5
    if (cell > best.cell + 0.5 || (tie && (empty < best.empty || (empty === best.empty && rows < best.rows)))) best = { cols, cell, empty, rows }
  }
  return { cols: best.cols, cell: Math.floor(Math.max(best.cell, 44)) }
}
