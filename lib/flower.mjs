import * as T from 'three'

export const colors = [
  ['연분홍', '#ff769b', '#95113e', '#fa3268', '#ff7992', '#fff2bd'],
  ['주홍', '#fa6945', '#a51e15', '#ff522b', '#ffa43e', '#fff7ba'],
  ['금빛', '#ffbe50', '#be4f09', '#ffae20', '#ffde70', '#fffeda'],
  ['옥빛', '#58cfb3', '#126554', '#2dc7a4', '#a2f5c6', '#fff9b4'],
  ['연보라', '#b6a1ff', '#55248e', '#a079ff', '#f7b8ee', '#fff6dd'],
  ['백련', '#fff6da', '#ae7364', '#ffdfb7', '#fff2dd', '#fffef6'],
]
const { sin, cos, PI, pow } = Math
const clamp = (n) => Math.min(1, Math.max(0, n))
export function random(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
}

// Vertical folds follow the petal UVs and converge at the curled point.
function crepe() {
  const rand = random(729),
    size = 256,
    pixels = new Uint8Array(size * size * 4)
  const strips = Array.from({ length: size }, () => rand())
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4,
        q = x + 1.6 * sin(0.03 * y + x * 0.07) + 0.45 * sin(0.08 * y + x * 0.6)
      const shade =
        221 +
        12 * sin(q * 1.5) +
        6 * cos(0.46 * q) +
        19 * (strips[Math.floor(q + size) % size] - 0.5) +
        26 * (rand() - 0.5)
      pixels.set([shade, shade, shade, 255], i)
    }
  const map = new T.DataTexture(pixels, size, size)
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

export function bloom(parent, detail = 24) {
  const rand = random(2912),
    grain = crepe()
  // latitude of root and tip, count, stagger, outward curl
  const layers = [
    [-1.34, -0.02, 10, 0, 0.163],
    [-1.05, 0.39, 10, 0.5, 0.143],
    [-0.58, 0.77, 10, 0, 0.115],
    [-0.16, 1.116, 10, 0.5, 0.089],
    [0.34, 1.37, 8, 0.1, 0.052],
    [0.85, 1.5, 6, 0.45, 0.024],
  ]
  const positions = [],
    uvs = [],
    indices = [],
    data = [],
    rgb = []
  function sheet(layer, leaf) {
    const [bottom, top, count, shift, flare] = layer
    const cols = detail,
      rows = detail + 2
    for (let k = 0; k < count; k++) {
      const start = positions.length / 3
      const phase = ((k + shift) * 2 * PI) / count + (rand() - 0.5) * 0.026
      const tilt = (rand() - 0.5) * 0.115,
        length = top - bottom + (rand() - 0.5) * 0.068
      const light = 0.9 + rand() * 0.14,
        twist = 0.06 + rand() * 0.07
      for (let j = 0; j <= rows; j++) {
        const t = j / rows,
          arc = sin(t * PI),
          tip = pow(t, 7)
        const lat = bottom + t * length
        const width =
          ((0.012 +
            1.45 *
              pow(Math.max(0, arc), 0.72) *
              (1.1 - 0.21 * t) *
              (1 - 0.48 * tip)) *
            PI) /
          count
        for (let i = 0; i <= cols; i++) {
          const u = (i / cols) * 2 - 1,
            edge = u * u,
            a = phase + u * width + tilt * t * t + twist * tip
          const pleat =
            0.005 * sin(u * 30 + 3 * t + phase) +
            0.0035 * cos(16 * u - 4 * t + phase)
          const fold =
            (0.067 * (1 - edge) + 0.016 * cos(u * PI) + pleat + 0.018 * u) * arc
          const shell = 0.951 + 0.124 * t + fold
          let r = shell * cos(lat) + flare * tip * 0.82,
            y = 0.794 * shell * sin(lat) + 0.037 * tip - 0.034 * edge * arc
          if (leaf) {
            const fan = leaf === 2
            r = 0.135 + (fan ? 0.847 : 0.75) * t + 0.092 * arc + 0.046 * fold
            y =
              -0.736 +
              (fan ? 0.044 : 0.38) * t +
              (fan ? -0.077 : 0.046) * arc +
              0.6 * fold +
              0.03 * tip +
              0.014 * sin(phase * 7 + t * 3)
          }
          positions.push(r * sin(a), y, r * cos(a))
          uvs.push((u + 1) * 0.5, t)
          const lit =
            light *
            (0.85 + 0.15 * cos(a + 0.72)) *
            (1 + 0.065 * cos(16 * u + 2 * t))
          const value = clamp(
            0.04 +
              0.54 * t +
              0.34 * arc -
              0.42 * edge * arc +
              0.067 * cos(a * 2 + 0.2) +
              0.1 * cos(lat * 3) -
              0.06 * tip,
          )
          if (leaf) {
            const col = new T.Color('#073430')
              .lerp(
                new T.Color('#70bb76'),
                (0.06 + 1.05 * t * t) * (0.86 - 0.32 * edge),
              )
              .multiplyScalar(lit * (leaf === 2 ? 0.66 : 1))
            if (i === cols/2) col.multiplyScalar(1.25)
            rgb.push(col.r, col.g, col.b)
          } else {
            data.push(
              value,
              lit * (0.99 + 0.1 * arc - 0.2 * edge * arc),
              i === 0 || i === cols || j === rows ? 1 : 0,
            )
          }
          if (i < cols && j < rows) {
            const h = start + j * (cols + 1) + i,
              b = h + cols + 1
            indices.push(h, h + 1, b, b, h + 1, b + 1)
          }
        }
      }
    }
  }
  function finish(name, colorArray) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
    g.setAttribute('color', new T.Float32BufferAttribute(colorArray, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    const mat = new T.MeshBasicMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      map: grain,
    })
    mat.name = name
    const obj = new T.Mesh(g, mat)
    obj.name = name
    parent.add(obj)
    positions.length = uvs.length = indices.length = 0
    return g
  }
  layers.forEach((row) => sheet(row, 0))
  const petals = finish('LotusPetals', new Float32Array(data.length))
  sheet([0, 0, 10, 0.5, 0], 1)
  sheet([0, 0, 10, 0, 0], 2)
  finish('LotusSepals', rgb)
  const inner = new T.Mesh(
    new T.SphereGeometry(0.94, detail*2, detail+8),
    new T.MeshBasicMaterial(),
  )
  inner.name = 'PaperLining'
  inner.scale.y = 0.785
  parent.add(inner)
  function tint(index) {
    const palette = colors[index].slice(2).map((c) => new T.Color(c))
    const attr = petals.attributes.color,
      c = new T.Color()
    for (let i = 0; i < attr.count; i++) {
      const v = data[i * 3] * 2.999,
        j = Math.floor(v)
      c.copy(palette[j])
        .lerp(palette[j + 1], v - j)
        .multiplyScalar(data[i * 3 + 1])
      if (data[i * 3 + 2]) c.lerp(palette[3], 0.31)
      attr.setXYZ(i, c.r, c.g, c.b)
    }
    attr.needsUpdate = true
    inner.material.color.copy(palette[0]).multiplyScalar(0.87)
  }
  tint(0)
  return tint
}
