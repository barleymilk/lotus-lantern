import * as T from 'three'
import {dancePose, smooth} from './flock.mjs'

const {sin,cos,abs,PI}=Math
const white=new T.Color('#fff4df')

// An open, translucent surface. Its spine follows an earlier point on the
// lantern's orbit, while the folds travel down the fabric at a slower rate.
export function makeOrganza(cpu) {
  const columns=cpu?12:26, rows=cpu?28:54
  const geometry=new T.PlaneGeometry(1,1,columns,rows)
  const position=geometry.attributes.position.setUsage(T.DynamicDrawUsage)
  const color=new T.BufferAttribute(new Float32Array(position.count*4),4).setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('color',color)
  const material=new T.MeshBasicMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,vertexColors:true,
    blending:T.AdditiveBlending,forceSinglePass:true
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.frustumCulled=false
  mesh.renderOrder=1
  mesh.visible=false
  const past={}, tint=new T.Color()
  const path=Array.from({length:rows+1},()=>new T.Vector3())
  const tangent=new T.Vector3(),side=new T.Vector3(),normal=new T.Vector3()
  const up=new T.Vector3(0,0,1)
  function drape(p,index,aspect,time,opacity,day,flow) {
    mesh.visible=opacity>.002
    if(!mesh.visible)return
    const size=p.scale, phase=p.phase
    const depth=18-p.oz
    const delay=1.6*size*14/depth
    const drift=1/Math.max(1,aspect)
    const wind=time*1.64+phase
    tint.set(p.ink).lerp(white,.22)
    past.ox=p.ox;past.oy=p.oy;past.oz=p.oz;past.phase=phase
    past.x=p.x;past.y=p.y;past.z=p.z
    for(let j=0;j<=rows;j++){
      const u=j/rows
      dancePose(past,index,aspect,time-u*delay,flow)
      // Drift and gravity carry the free edge even as the lantern changes direction.
      const wave=wind-u*5.8
      const gust=u*(1.32*sin(wave)+.62*cos(wave*.63+phase))
      const follow=.68*smooth(u*2.6)
      path[j].set(
        (past.sx-p.sx)*drift*follow+size*(gust-.42*p.bank),
        (past.sy-p.sy)*follow-size*(.48+3.1*u+.46*u*cos(wave)),
        (past.sz-p.sz)*follow+size*(.68*u*cos(wave)-.35)
      )
    }
    mesh.position.set(p.sx,p.sy,p.sz)
    for(let j=0;j<=rows;j++){
      const u=j/rows, wave=wind-5.8*u
      // Keep a downward bias when a fold turns back on itself. A tangent
      // parallel to the camera would otherwise flip the cross section.
      const lo=Math.max(0,j-2),hi=Math.min(rows,j+2)
      tangent.subVectors(path[hi],path[lo]).multiplyScalar(rows/((hi-lo)*size))
      tangent.y=-Math.hypot(1.7,Math.min(0,tangent.y))
      tangent.normalize()
      side.crossVectors(up,tangent).normalize()
      normal.crossVectors(tangent,side)
      const width=size*(.34+.76*smooth(u*3))*(1-.46*smooth(u))*(1+.19*sin(wave))
      const twist=.52*sin(wave*.7)+.92*sin(phase-4.5*u+time*.88)
      const dissolve=opacity*smooth(u*6+.28)*(1-smooth((u-.32)/.68))*(1-day*.42)
      const centre=path[j], ct=cos(twist), st=sin(twist)
      for(let i=0;i<=columns;i++){
        const v=i/columns, w=v*2-1
        // Pleated cross section: the grazing folds gather light, the field stays sheer.
        const fold=w*5.7+wave+.58*sin(3*w+wave)
        const ripple=.15*sin(fold)+.052*cos(10*w+wave*.72)
        const slope=.15*(5.7+1.74*cos(3*w+wave))*cos(fold)-.52*sin(10*w+wave*.72)
        const angle=twist+Math.atan(slope)
        const gleam=abs(sin(angle))**8
        const hem=abs(w)**12
        const across=width*(w*ct-ripple*st)
        const out=width*(w*st+ripple*ct)
        const k=j*(columns+1)+i
        position.setXYZ(k,centre.x+across*side.x+out*normal.x,
          centre.y+across*side.y+out*normal.y,centre.z+across*side.z+out*normal.z)
        const sheen=.42*gleam+.32*hem
        color.setXYZW(k,tint.r+sheen,tint.g+sheen,tint.b+sheen,
          dissolve*(.068+.125*gleam+.075*hem+.018*cos(PI*w+wave)))
      }
    }
    position.needsUpdate=color.needsUpdate=true
  }
  return {mesh,drape}
}
