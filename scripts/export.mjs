import { writeFile } from 'node:fs/promises'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import * as T from 'three'
import sharp from 'sharp'
import { makeLantern } from '../lib/lantern.mjs'

// Only RGBA DataTextures are passed to the exporter in Node.
globalThis.ImageData = class {
  constructor(data) {
    this.data = data
  }
}
globalThis.OffscreenCanvas = class {
  getContext() {
    return {
      putImageData: (image) => {
        this.bytes = image.data
      },
    }
  }
  async convertToBlob() {
    const png = await sharp(this.bytes, {
      raw: { width: this.width, height: this.height, channels: 4 },
    })
      .png()
      .toBuffer()
    return new Blob([png], { type: 'image/png' })
  }
}
globalThis.FileReader = class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}

const model = makeLantern()
const tag =
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="1046">
<defs><linearGradient id="p" x2="0" y2="1"><stop stop-color="#ebbd86"/><stop offset=".19" stop-color="#fff6dd"/><stop offset="1" stop-color="#ffe9c4"/></linearGradient></defs>
<rect width="320" height="1046" fill="url(#p)"/>
<path fill="none" stroke="#b87643" stroke-width="3" d="M14 14H306V1032H14Z M21 21H299V1025H21Z"/>
<g transform="translate(160 915)" stroke="#ae3929" stroke-width="6" fill="none">
<rect x="-43" y="-43" width="86" height="86" rx="8"/>
<path d="M0 24Q-27 8 0-28Q27 8 0 24Q-24 22-28-10L-10 1M0 24Q24 22 28-10L10 1"/></g>
</svg>`)
const bytes = await sharp(tag).ensureAlpha().flip().raw().toBuffer()
const texture = new T.DataTexture(new Uint8Array(bytes), 320, 1046)
texture.colorSpace = T.SRGBColorSpace
texture.needsUpdate = true
model.tagMat.map = texture
model.tagMat.color.set(0xffffff)
const clip = model.animation()
model.root.updateMatrixWorld(true)
const glb = await new GLTFExporter().parseAsync(model.root, {
  binary: true,
  animations: [clip],
})
await writeFile(
  new URL('../public/lanel.glb', import.meta.url),
  new Uint8Array(glb),
)
console.log('Animated lotus', glb.byteLength, 'bytes')
model.dispose()
