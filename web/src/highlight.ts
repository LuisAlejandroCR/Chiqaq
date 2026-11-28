// highlight.ts: which cord is "selected" (pointer wins over keyboard focus) and where its highlight box goes; pure, so it is testable without a canvas.
/** The single selected cord index, or -1: the pointer's cord when there is one, otherwise the keyboard-focused cord. */
export function selectedCord(hover: number, focus: number): number {
  return hover >= 0 ? hover : focus;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Highlight box around the cord whose top is at `cordX`: one cell wide, centered on that cord. */
export function highlightBox(cordX: number, cell: number, height: number): Box {
  return { x: cordX - cell / 2 + 2, y: 2, w: cell - 4, h: height - 4 };
}
