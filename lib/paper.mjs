import * as T from 'three'
import { random } from './flower.mjs'

export function drawWish(material, wish, miniature = false) {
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
  ctx.fillStyle = '#582926'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const str = Array.from(wish.trim().normalize('NFC')).slice(0, 18)
  let split =
    str.length > 9
      ? [
          str.slice(0, Math.ceil(str.length / 2)),
          str.slice(Math.ceil(str.length / 2)),
        ]
      : [str]
  if (split.length===2) {
    const i=str.findIndex((s,k)=>s===' ' && k<=9 && str.length-k<=10 && Math.abs(k-str.length/2)<2)
    if(i>0)split=[str.slice(0,i),str.slice(i+1)]
  }
  split.forEach((column, i) => {
    const gap = Math.min(152, 1070 / column.length)
    ctx.font =
      '600 ' +
      Math.min(118, gap * 0.88) +
      'px "Nanum Myeongjo","AppleMyungjo","Batang",serif'
    column.forEach((s, j) =>
      ctx.fillText(
        s,
        split.length === 1 ? 240 : 322 - 164 * i,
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
