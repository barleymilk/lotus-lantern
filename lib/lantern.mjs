import * as T from 'three'
import { bloom } from './flower.mjs'

const { PI, sin, cos } = Math
export const duration = 18

export function makeLantern() {
  function add(parent, obj, name, y = 0) {
    obj.name = name
    obj.position.y = y
    parent?.add(obj)
    return obj
  }
  const root = add(null, new T.Group(), 'WishLantern')
  const pivot = add(root, new T.Group(), 'Suspension')
  const body = add(pivot, new T.Group(), 'Lotus', -1.93)
  const tint = bloom(body)
  const brass = new T.MeshStandardMaterial({
    color: 0xe7aa52,
    roughness: 0.32,
    metalness: 0.54,
  })
  const silk = new T.MeshStandardMaterial({ color: 0xa32e27, roughness: 0.8 })
  const jade = new T.MeshStandardMaterial({ color: 0x25806b, roughness: 0.32 })
  const thread = new T.MeshStandardMaterial({ color: 0xe1b870, roughness: 0.8 })
  function part(parent, geo, material, name, y) {
    return add(parent, new T.Mesh(geo, material), name, y)
  }
  function bead(parent, name, y, rad, height, mat) {
    const b = part(parent, new T.SphereGeometry(rad, 24, 16), mat, name, y)
    b.scale.y = height / rad
    return b
  }
  function band(parent, name, y, radius, tube, vertical = false) {
    const ring = part(
      parent,
      new T.TorusGeometry(radius, tube, 10, 48),
      brass,
      name,
      y,
    )
    if (!vertical) ring.rotation.x = PI / 2
    return ring
  }
  function rope(parent, name, from, to, radius, mat, turns) {
    for (let n = 0; n < 2; n++) {
      const pts = []
      for (let i = 0; i <= turns * 10; i++) {
        const t = i / (turns * 10),
          a = turns * 2 * PI * t + n * PI
        pts.push(
          new T.Vector3(
            radius * cos(a),
            from + (to - from) * t,
            radius * sin(a),
          ),
        )
      }
      part(
        parent,
        new T.TubeGeometry(
          new T.CatmullRomCurve3(pts),
          turns * 10,
          radius * 1.09,
          6,
          false,
        ),
        mat,
        name + n,
        0,
      )
    }
  }
  rope(pivot, 'Hemp', 0, -1.005, 0.0055, thread, 24)
  band(body, 'CrownLoop', 0.875, 0.069, 0.011, true)
  bead(body, 'Crown', 0.8, 0.155, 0.049, brass)
  band(body, 'CrownTrim', 0.795, 0.15, 0.014)
  bead(body, 'Calyx', -0.746, 0.247, 0.058, jade)
  band(body, 'Foot', -0.785, 0.198, 0.016)
  bead(body, 'Finial', -0.8, 0.13, 0.044, brass)
  band(body, 'Hanger', -0.854, 0.045, 0.009, true)
  const tail = add(body, new T.Group(), 'SilkKnot', -0.894)
  rope(tail, 'RedThread', 0.008, -0.235, 0.006, silk, 6)
  bead(tail, 'TopStop', -0.037, 0.025, 0.016, brass)
  bead(tail, 'JadeBead', -0.075, 0.044, 0.044, jade)
  bead(tail, 'BottomStop', -0.118, 0.025, 0.015, brass)
  const length = 1.17,
    width = 0.358,
    joints = 12,
    offset = 0.189
  const geo = new T.PlaneGeometry(width, length, 10, 48)
  geo.translate(0, -length / 2 - offset, 0)
  const idx = [],
    weights = [],
    pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      t = T.MathUtils.clamp((-pos.getY(i) - offset) / length, 0, 1)
    pos.setZ(
      i,
      0.01 * sin(13 * x + 3 * t) + 0.018 * sin(7 * t) * t + 0.006 * cos(21 * x),
    )
    const low = Math.min(joints - 1, Math.floor(t * joints)),
      w = t * joints - low
    idx.push(low, low + 1, 0, 0)
    weights.push(1 - w, w, 0, 0)
  }
  geo.computeVertexNormals()
  geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(idx, 4))
  geo.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
  const tagMat = new T.MeshStandardMaterial({
    color: 0xffefd2,
    roughness: 1,
    side: T.DoubleSide,
    emissive: 0x44250b,
  })
  const paper = add(tail, new T.SkinnedMesh(geo, tagMat), 'WishPaper')
  const bones = []
  for (let i = 0; i <= joints; i++) {
    const b = add(
      i ? bones[i - 1] : paper,
      new T.Bone(),
      'Paper_' + i,
      i ? -length / joints : -offset,
    )
    bones.push(b)
  }
  root.updateMatrixWorld(true)
  paper.bind(new T.Skeleton(bones))
  const eye = band(bones[0], 'Eyelet', -0.054, 0.02, 0.007, true)
  eye.position.z = 0.018
  const pin = bead(bones[0], 'Knot', -0.054, 0.014, 0.014, silk)
  pin.position.z = 0.023

  // Suspended mass, a lighter cord, then a travelling bend along the paper.
  // Integer harmonics keep every joint continuous at the clip boundary.
  function pose(seconds, wind = 1) {
    const p = (seconds * 2 * PI) / duration
    const gust = (0.76 + 0.19 * sin(2 * p - 0.5) + 0.1 * sin(3 * p)) * wind
    pivot.rotation.set(
      0.028 * sin(4 * p + 0.9) * gust,
      0.118 * sin(2 * p - 0.25) * wind,
      (0.054 * sin(4 * p) + 0.013 * sin(7 * p + 0.6)) * gust,
    )
    tail.rotation.set(
      (0.17 * sin(4 * p - 0.92) + 0.063 * sin(9 * p)) * gust,
      0.22 * sin(3 * p - 0.6) * gust,
      (0.154 * sin(4 * p - 1.03) + 0.049 * sin(7 * p - 0.3)) * gust,
    )
    bones.forEach((b, i) => {
      const f = i / joints,
        q = p - 0.116 * f
      b.rotation.set(
        (0.043 * sin(6 * q - 1.4 * f) +
          0.023 * sin(11 * q - 2.6 * f) +
          0.013 * cos(15 * q)) *
          gust *
          (0.4 + f),
        0.021 * sin(5 * q - 2 * f) * gust,
        0.013 * sin(6 * q - 2.1 * f) * gust,
      )
    })
  }
  function animation() {
    const nodes = [pivot, tail, ...bones]
    const times = [],
      values = nodes.map(() => [])
    for (let i = 0; i <= duration * 18; i++) {
      const s = i / 18
      times.push(s)
      pose(s)
      nodes.forEach((n, j) => values[j].push(...n.quaternion.toArray()))
    }
    pose(0, 0)
    return new T.AnimationClip(
      'TempleBreeze',
      duration,
      nodes.map(
        (n, i) =>
          new T.QuaternionKeyframeTrack(
            n.name + '.quaternion',
            times,
            values[i],
          ),
      ),
    )
  }
  function dispose() {
    const assets = new Set()
    root.traverse((obj) => {
      if (!obj.isMesh) return
      assets.add(obj.geometry)
      assets.add(obj.material)
      if (obj.material.map) assets.add(obj.material.map)
      if (obj.skeleton) assets.add(obj.skeleton)
    })
    assets.forEach((a) => a.dispose())
  }
  return { root, body, tagMat, paper, tint, pose, animation, dispose }
}
