export function paginate(text, graphemes, compact) {
  const columns = compact ? 26 : 46;
  const rows = compact ? 10 : 15;
  const lines = [];
  let line;

  function startLine(start) {
    line = { start, cells: [] };
    lines.push(line);
  }

  let spaces = [];
  function appendSpaces() {
    const available = columns - line.cells.length;
    line.cells.push(...spaces.slice(0, available));
    spaces = [];
  }

  startLine(0);
  for (const token of text.matchAll(/\r\n|[\r\n]|[ \t]+|[^ \t\r\n]+/gu)) {
    const [word] = token;
    if (word[0] === '\n' || word[0] === '\r') {
      appendSpaces();
      startLine(token.index + word.length);
      continue;
    }
    const cells = Array.from(graphemes.segment(word), ({ segment, index }) => ({
      character: segment === '\t' ? ' ' : segment,
      index: token.index + index,
      end: token.index + index + segment.length,
    }));
    if (word[0] === ' ' || word[0] === '\t') {
      spaces = cells;
      continue;
    }

    const wraps = line.cells.length + spaces.length > 0
      && line.cells.length + spaces.length + cells.length > columns;
    appendSpaces();
    if (wraps) startLine(token.index);
    // Only a token wider than the entire paper can break inside a word.
    for (const cell of cells) {
      if (line.cells.length === columns) startLine(cell.index);
      line.cells.push(cell);
    }
  }
  appendSpaces();

  function lineAt(position, preferredLine) {
    let low = 0;
    let high = lines.length;
    while (low + 1 < high) {
      const middle = Math.floor((low + high) / 2);
      if (lines[middle].start <= position) low = middle;
      else high = middle;
    }
    if (low > 0 && preferredLine === low - 1 && lines[low].start === position
      && endOf(lines[preferredLine]) === position) return preferredLine;
    return low;
  }

  function endOf(line) {
    return line.cells.at(-1)?.end ?? line.start;
  }

  function pageAt(position, preferredLine) {
    return Math.floor(lineAt(position, preferredLine) / rows) + 1;
  }

  const pages = Math.ceil(lines.length / rows);
  return {
    pageAt,
    startOf(page) { return lines[(page - 1) * rows].start; },
    pages,
    positionAt(page, row, column) {
      const first = (page - 1) * rows;
      const last = Math.min(first + rows, lines.length) - 1;
      const line = Math.min(first + Math.max(0, row), last);
      const cells = lines[line].cells;
      const offset = first + row > last ? endOf(lines[line])
        : cells[Math.max(0, column)]?.index ?? endOf(lines[line]);
      return { offset, line };
    },
    lineEdge(position, preferredLine, end) {
      const line = lineAt(position, preferredLine);
      return { offset: end ? endOf(lines[line]) : lines[line].start, line };
    },
    layout(position, selectionEnd, page, preferredLine) {
      const lineIndex = lineAt(position, preferredLine);
      const cells = lines[lineIndex].cells;
      const nextCell = cells.findIndex(cell => cell.index >= position);
      const firstRow = (page - 1) * rows;
      return {
        lines: lines.slice(firstRow, firstRow + rows).map(line => line.cells.map(({ character, index }) => ({
          character, selected: index >= position && index < selectionEnd,
        }))),
        row: lineIndex % rows,
        column: nextCell === -1 ? cells.length : nextCell,
        caretLine: lineIndex,
        blank: text.length === 0,
        compact,
        columns,
        page,
        pages,
      };
    },
  };
}
