import {start} from './scene.mjs'
import {colors} from './flower.mjs'
import {cpuRenderer} from './preview-cpu.mjs'

// Shared by the static garden and the standalone download.
export function open(canvas, state) {
  const context = canvas.getContext('webgl2', {alpha:true, antialias:true, powerPreference:'high-performance'})
  return start(canvas, state, {embedded:true, context, fallback:context ? null : cpuRenderer})
}
export const swatches = colors.map(([, value])=>value)
export {createSky} from './sky.mjs'
