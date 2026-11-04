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
  // Reserve coordinate headers and two tile widths of breathing room per edge.
  return Math.max(28, Math.min(72, Math.floor(Math.min((width - 28) / (columns + 4), (height - 28) / (rows + 4)))))
}
