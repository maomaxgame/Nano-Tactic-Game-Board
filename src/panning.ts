import { boardExtent } from './isometric.js'

export function startPan(x: number, y: number, left: number, top: number) {
  let dragging = false
  return (currentX: number, currentY: number): { left: number, top: number } | null => {
    const dx = currentX - x
    const dy = currentY - y
    if (!dragging && Math.hypot(dx, dy) < 5) return null
    dragging = true
    return { left: left - dx, top: top - dy }
  }
}

export function fitTileSize(width: number, height: number, rows: number, columns: number): number {
  // Reserve two tile widths of breathing room per edge.
  const extent = boardExtent(rows, columns, 1)
  return Math.max(28, Math.min(72, Math.floor(Math.min(width / (extent.width + 4), height / (extent.height + 4)))))
}

export function wheelZoom(current: number, delta: number, mode: number, pageHeight: number): number {
  const pixels = delta * (mode === 1 ? 16 : mode === 2 ? pageHeight : 1)
  const step = Math.max(-120, Math.min(120, pixels))
  return Math.max(.5, Math.min(2, current * Math.exp(-step * .0015)))
}

type BoardBounds = { left: number, top: number, width: number, height: number }

export function zoomScrollOffset(before: BoardBounds, after: BoardBounds, x: number, y: number): { left: number, top: number } {
  return {
    left: after.left + (x - before.left) * after.width / before.width - x,
    top: after.top + (y - before.top) * after.height / before.height - y,
  }
}
