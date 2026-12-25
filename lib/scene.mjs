import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { makeLantern } from './lantern.mjs'
import { colors, random } from './flower.mjs'
import { drawWish } from './paper.mjs'

function haloMap() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (const [r, a] of [
    [0, 1],
    [0.2, 0.55],
    [0.45, 0.23],
    [0.7, 0.07],
    [1, 0],
  ])
    g.addColorStop(r, 'rgba(255,255,255,' + a + ')')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(canvas)
}

export function start(canvas, initial, options = {}) {
  const renderer = options.fallback ? options.fallback(canvas) : new T.WebGLRenderer({
    context: options.context ?? null,
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'high-performance',
  })
  renderer.outputColorSpace = T.SRGBColorSpace
  const scene = new T.Scene()
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 60)
  const orbit = new OrbitControls(camera, canvas)
  orbit.enablePan = false
  orbit.enableDamping = true
  orbit.dampingFactor = 0.09
  orbit.minZoom = 0.7
  orbit.maxZoom = 3.4
  orbit.minPolarAngle = 0.36
  orbit.maxPolarAngle = 2.79
  const model = makeLantern()
  scene.add(model.root, new T.HemisphereLight(0xfff5ed, 0x987995, 1.6))
  const key = new T.DirectionalLight(0xffeac9, 1.86)
  key.position.set(3, 4, 5)
  scene.add(key)
  const rim = new T.DirectionalLight(0xffb476, 1.3)
  rim.position.set(-2, 1, -4)
  scene.add(rim)
  const extension = new T.Mesh(
    new T.CylinderGeometry(0.009, 0.009, 6, 12),
    new T.MeshStandardMaterial({ color: 0xbd8436 }),
  )
  extension.position.y = 3
  scene.add(extension)
  const map = haloMap()
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  glow.scale.set(5.9, 5.1, 1)
  model.body.add(glow)
  const rand = random(11)
  const sparks = Array.from({ length: 82 }, () => {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        color: rand() < 0.7 ? 0xffca6c : 0xffecb8,
        map,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    const s = 0.018 + rand() ** 3 * 0.11
    sprite.scale.setScalar(s)
    scene.add(sprite)
    return {
      sprite,
      x: (rand() - 0.5) * 11,
      y: rand() * 6,
      z: rand() * 5 - 3,
      phase: rand() * Math.PI * 2,
    }
  })
  let config = {},
    frame = 0,
    last = 0,
    time = 1,
    wind = initial.wind
  function set(next) {
    if (next.color !== config.color) {
      model.tint(next.color)
      glow.material.color.set(colors[next.color][1])
    }
    if (next.wish !== config.wish) drawWish(model.tagMat, next.wish)
    config = next
  }
  set(initial)
  function size() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.setSize(w, h, false)
    const height = options.embedded ? Math.max(4.73, 2.85 * h / w) : Math.max(
      5.25,
      (2.62 * h) / w,
      ((4.32 - 2.31) * 2 * h) / Math.max(h - (w <= 720 ? 292 : 222), h * 0.55),
    )
    camera.left = -(camera.right = (height * w) / h / 2)
    camera.top = height / 2
    camera.bottom = -height / 2
    camera.updateProjectionMatrix()
  }
  const observer = new ResizeObserver(size)
  observer.observe(canvas)
  size()
  function reset() {
    orbit.target.set(0, -2.31, 0)
    camera.position.set(0.48, -2.7, 9)
    camera.zoom = 1
    camera.updateProjectionMatrix()
    orbit.update()
  }
  reset()
  function render(now) {
    if (document.hidden || (options.fallback && now - last < 80)) {
      frame = requestAnimationFrame(render)
      return
    }
    const dt = Math.min(options.fallback ? .12 : .05, (now - last) / 1000)
    last = now
    if (!config.paused) time += dt
    wind += (config.wind - wind) * (1 - Math.exp(-dt * 5))
    model.pose(time, wind)
    glow.material.opacity = 0.53 + 0.04 * Math.sin(time * 2)
    for (const { sprite, x, y, z, phase } of sparks) {
      sprite.position.set(
        x + 0.13 * Math.sin(time * 0.4 + phase),
        ((y + 0.068 * time) % 6) - 5.3,
        z,
      )
      sprite.material.opacity = 0.48 + 0.36 * Math.sin(time * 1.25 + phase)
    }
    orbit.update()
    renderer.render(scene, camera)
    frame = requestAnimationFrame(render)
  }
  frame = requestAnimationFrame(render)
  return {
    set,
    reset,
    async save() {
      const { GLTFExporter } =
        await import('three/addons/exporters/GLTFExporter.js')
      const copy = makeLantern()
      try {
        copy.tint(config.color)
        drawWish(copy.tagMat, config.wish)
        const clip = copy.animation()
        copy.root.updateMatrixWorld(true)
        const glb = await new GLTFExporter().parseAsync(copy.root, {
          binary: true,
          animations: [clip],
        })
        const url = URL.createObjectURL(
          new Blob([glb], { type: 'model/gltf-binary' }),
        )
        const link = document.createElement('a')
        link.href = url
        link.download = 'lanel-wish.glb'
        link.click()
        setTimeout(() => URL.revokeObjectURL(url), 30000)
      } finally {
        copy.dispose()
      }
    },
    dispose() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      orbit.dispose()
      model.dispose()
      extension.material.dispose()
      extension.geometry.dispose()
      glow.material.dispose()
      sparks.forEach((s) => s.sprite.material.dispose())
      map.dispose()
      renderer.dispose()
    },
  }
}
