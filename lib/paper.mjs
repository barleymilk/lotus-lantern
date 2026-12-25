import * as T from 'three'
import { random } from './flower.mjs'

// Only break at spaces. Prefer the most even of all legal one-to-three column layouts.
export function wishColumns(wish) {
  const text = wish.normalize('NFC').trim().replace(/\s+/gu, ' ')
  if (!text) return []
  const words = text.split(' ')
  const count = Math.min(3, words.length, Math.ceil(Array.from(text).length / 10))
  let best, score = Infinity
  function visit(start, columns) {
    const remaining = count - columns.length
    if (remaining === 1) {
      const layout = [...columns, Array.from(words.slice(start).join(' '))]
      const cost = layout.reduce((sum, col) => sum + col.length ** 2, 0)
      if (cost < score) { best = layout; score = cost }
      return
    }
    for (let end = start + 1; end <= words.length - remaining + 1; end++) {
      visit(end, [...columns, Array.from(words.slice(start, end).join(' '))])
    }
  }
  visit(0, [])
  return best
}

// Share only blank paper. Repainting the 12,500 fibres on every keystroke
// used to block input, especially while composing Korean syllables.
const stationery = new Map()
function blankPaper(miniature) {
  if (stationery.has(miniature)) return stationery.get(miniature)
  const canvas = document.createElement('canvas')
  canvas.width = miniature ? 60 : 480
  canvas.height = miniature ? 196 : 1568
  const ctx = canvas.getContext('2d')
  if (miniature) ctx.scale(1/8, 1/8)
  const base = ctx.createLinearGradient(0, 0, 130, 1568)
  base.addColorStop(0, '#f1bd8e')
  base.addColorStop(0.16, '#fff3d5')
  base.addColorStop(1, '#ffe9c5')
  ctx.fillStyle = base
  ctx.fillRect(0, 0, 480, 1568)
  const rand = random(53)
  ctx.strokeStyle = '#9e67252a'
  for (let i = 0; i < (miniature ? 0 : 12500); i++) {
    const x = rand() * 480,
      y = rand() * 1568
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + rand() * 9 - 4, y + rand() * 15 - 4)
    ctx.stroke()
  }
  ctx.lineWidth = 4
  ctx.strokeStyle = '#b87548'
  ctx.strokeRect(22, 22, 436, 1524)
  ctx.lineWidth = 1.5
  ctx.strokeRect(33, 33, 414, 1502)
  stationery.set(miniature, canvas)
  return canvas
}

export function drawWish(material, wish, miniature = false) {
  const paper = blankPaper(miniature)
  const canvas = document.createElement('canvas')
  canvas.width = paper.width
  canvas.height = paper.height
  const ctx = canvas.getContext('2d')
  ctx.drawImage(paper, 0, 0)
  if (miniature) ctx.scale(1/8, 1/8)
  ctx.fillStyle = '#582926'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const split = wishColumns(wish)
  const gap = Math.min(152, 1070 / Math.max(1,...split.map(c=>c.length)))
  const pitch = split.length === 3 ? 128 : 164
  ctx.font = '600 ' + Math.min(118, gap * .88, pitch * .85) +
    'px "Nanum Myeongjo","AppleMyungjo","Batang",serif'
  split.forEach((column, i) => {
    column.forEach((s, j) =>
      ctx.fillText(
        s,
        240 + ((split.length - 1) / 2 - i) * pitch,
        736 + (j - (column.length - 1) / 2) * gap,
      ),
    )
  })
  ctx.fillStyle = '#ba4533'
  ctx.fillRect(179, 1353, 122, 122)
  ctx.strokeStyle = '#ffebd0'
  ctx.lineWidth = 3
  ctx.strokeRect(186, 1360, 108, 108)
  ctx.font = 'bold 84px serif'
  ctx.fillStyle = '#ffebd0'
  ctx.fillText('願', 240, 1419)
  material.map?.dispose()
  material.map = new T.CanvasTexture(canvas)
  material.map.colorSpace = T.SRGBColorSpace
  material.map.anisotropy = 4
  material.color.set(0xffffff)
  material.needsUpdate = true
}
