// highlight.ts: which cord is "selected" (pointer wins over keyboard focus) and how the selection is painted (thicker cord, others faded); pure, so it is testable without a canvas.
// highlightBox is the old full-height rectangle: no longer drawn by KhipuCanvas, kept only for the legacy control tests.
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

/** How cord `i` is painted while `sel` is the selected cord (-1 for none): `level` is its alpha from the reading level / dim set.
 *  The selected cord is fully opaque and thicker; every other cord fades while a selection exists. Pure, so it is testable without a canvas. */
export function cordEmphasis(i: number, sel: number, level: number): { alpha: number; extra: number } {
  if (sel < 0) return { alpha: level, extra: 0 };
  if (i === sel) return { alpha: 1, extra: 3 };
  return { alpha: level * 0.4, extra: 0 };
}
