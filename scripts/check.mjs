import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { duration, makeLantern } from '../lib/lantern.mjs'
import sharp from 'sharp'

globalThis.self = globalThis
globalThis.createImageBitmap = async (blob) => {
  const b = await sharp(Buffer.from(await blob.arrayBuffer()))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  return { data: b.data, width: b.info.width, height: b.info.height }
}
const bytes = await readFile(new URL('../public/lanel.glb', import.meta.url))
const { scene, animations } = await new GLTFLoader().parseAsync(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
  '',
)
export { scene, animations }
const original = makeLantern()
const paper = scene.getObjectByName('WishPaper')
assert.ok(paper.isSkinnedMesh)
assert.ok(paper.material.map.image.width > 0)
assert.equal(animations[0].duration, duration)
const mixer = new T.AnimationMixer(scene)
const action = mixer.clipAction(animations[0])
action.setLoop(T.LoopOnce, 1)
action.clampWhenFinished = true
action.play()
const get = (obj, i) =>
  obj.localToWorld(obj.getVertexPosition(i, new T.Vector3()))
let first,
  last,
  peak = 0
for (let i = 0; i <= 72; i++) {
  const t = (duration * i) / 72
  mixer.setTime(t)
  scene.updateMatrixWorld(true)
  original.pose(t)
  original.root.updateMatrixWorld(true)
  for (const j of [0, 5, 181, 337, 528, 538]) {
    const pt = get(paper, j),
      expected = get(original.paper, j)
    assert.ok(
      pt.distanceTo(expected) < 0.002,
      'skinned vertex mismatch at ' +
        t +
        ' / ' +
        j +
        ': ' +
        pt.distanceTo(expected),
    )
  }
  last = get(paper, 533)
  first ??= last
  peak = Math.max(peak, last.distanceTo(first))
}
assert.ok(last.distanceTo(first) < 0.0001 && peak > 0.1)
console.log(
  '73 sampled poses match the source. Loop seam:',
  last.distanceTo(first),
  'Peak tag motion:',
  peak,
)
original.dispose()
