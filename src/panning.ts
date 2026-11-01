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
