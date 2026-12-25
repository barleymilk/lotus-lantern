// The same ids start in the same places on equal-sized screens.
// Use perspective-aware packing for the opening composition, then 3D distances.
const {sin,cos,hypot,max,min}=Math
export function seed(n) {
  return ()=> (n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296
}
export const clamp=(x,a=0,b=1)=>max(a,min(b,x))
export const mix=(a,b,f)=>a+(b-a)*f
export const smooth=x=>clamp(x)**2*(3-2*clamp(x))
export function arrange(items,aspect){
  const portrait=aspect<.87, breadth=clamp(aspect,.32,2.45)
  const used=[]
  return items.map(({id},i)=>{
    const r=seed(Math.imul(id+5,81569))
    const depth=i===0?12.4:i<6?13+r()*6:i<19?18+r()*9:i<38?25+r()*14:39+r()*26
    const scale=(i===0?1.32:.84+r()*.39)*(portrait?clamp(.39+.32*aspect,.51,.68):.95)
    const radius=scale/(depth*.87)
    let best=-1e3, pos
    // Keep some breathing room for paper tags. Further layers can overlap.
    for(let k=0;k<42;k++){
      const u=i===0?0:(r()-.5)*breadth*(i<10?.87:1.07)
      const v=i===0?.059:(r()-.5)*(i<10?.59:.86)+.038
      let rank=3
      for(const p of used){
        const dx=(u-p.u),dy=v-p.v
        rank=min(rank,hypot(dx,dy*.76)/(radius+p.radius))
      }
      if(i>0 && v>.31 && absCenter(u,breadth)>(portrait?0:.25))rank-=1
      if(i>0 && hypot(u-.23*breadth,v-.305)<radius+.07)rank-=1
      if(i>0 && v<-.24 && absCenter(u,breadth)<.18)rank-=1.2
      rank=min(rank,1.53)+r()*.16
      if(rank>best){best=rank;pos={u,v,radius}}
    }
    used.push(pos)
    const x=pos.u*depth*.87,y=pos.v*depth*.87,z=18-depth
    return {id,x,y,z,ox:x,oy:y,oz:z,scale,vx:0,vy:0,vz:0,phase:r()*6.283,light:0,twist:0}
  })
}
const absCenter=(u,w)=>Math.abs(u/w)
export function ripple(list,source,now,strength=1){
  for(const p of list){
    const d=hypot(p.x-source.x,p.y-source.y,(p.z-source.z)*.52)
    const weight=Math.exp(-d*.077)*strength
    if(weight<.06)continue
    p.wave={start:now+d*.075,weight,x:(p.x-source.x)/(d+.1),y:(p.y-source.y)/(d+.1)}
  }
}
// Cohesion, velocity alignment and short-range separation. Integrate at <= 1/60s.
export function step(list,t,dt){
  for(const p of list){
    const phase=p.ox*.25+p.oz*.145+p.oy*.094
    p.ax=.52*(p.ox-p.x)-.82*p.vx+.62*sin(t*.72+phase)+.23*cos(t*.48+p.phase)
    p.ay=.63*(p.oy-p.y)-.9*p.vy+.54*sin(t*.97+phase)+.23*cos(t*.61+p.phase)
    p.az=.55*(p.oz-p.z)-.94*p.vz+.59*cos(t*.65+phase)
    p.light=0
    if(p.wave){
      const a=t-p.wave.start
      if(a>=0){
        const q=p.wave.weight, kick=sin(min(a*5,Math.PI))*q
        p.light=kick
        p.ay+=kick*(3+p.wave.y*2)
        p.ax+=kick*p.wave.x*4.5
        if(a>.66)p.wave=null
      }
    }
  }
  for(let i=0;i<list.length;i++)for(let j=0;j<i;j++){
    const a=list[i],b=list[j],x=b.x-a.x,y=b.y-a.y,z=b.z-a.z
    const d2=x*x+y*y+z*z
    // Avoid obscuring nearby silhouettes from the home camera, even across depth layers.
    const da=18-a.z,db=18-b.z
    const dx=b.x/db-a.x/da,dy=(b.y/db-a.y/da)*.77
    const overlap=(a.scale/da+b.scale/db)*1.04-hypot(dx,dy)
    if(overlap>0){
      const push=overlap*11/(hypot(dx,dy)+.001)
      a.ax-=push*da*dx;a.ay-=push*da*dy
      b.ax+=push*db*dx;b.ay+=push*db*dy
    }
    if(d2>=100)continue
    const d=Math.sqrt(d2)+.0001,spacing=(a.scale+b.scale)*1.33
    const w=(1-d/10)**2
    const f=(min(d-spacing,0)*13+max(d-spacing-.9,0)*.13*w)/d
    const fx=x*f+(b.vx-a.vx)*w*.58,fy=y*f+(b.vy-a.vy)*w*.58,fz=z*f+(b.vz-a.vz)*w*.58
    a.ax+=fx;a.ay+=fy;a.az+=fz;b.ax-=fx;b.ay-=fy;b.az-=fz
  }
  for(const p of list){
    p.vx+=dt*p.ax;p.vy+=dt*p.ay;p.vz+=dt*p.az
    p.x+=dt*p.vx;p.y+=dt*p.vy;p.z+=dt*p.vz
    p.twist+=dt*(-p.vx*.19-p.twist)*3.1
  }
}

// Circulate through the foreground on the way up, returning far behind the flock.
// Keep the simulation intact so a stopped dance can ease back into the breeze.
export function dancePose(p, index, aspect, time, amount) {
  const depth=18-p.oz
  const lane=p.ox/(depth*.87*aspect)
  const stroke=time*2.55+p.phase+lane*2
  // Three staggered passes alternate through the centre at different depths.
  const relay=index===3?0:index===10?1:index===16?2:-1
  const orbit=relay<0 ? index*2.39996+time*(.32+.085*sin(p.phase))+.072*sin(stroke)
    : time*.45+relay*Math.PI*2/3+.04*sin(stroke)
  const front=cos(orbit)
  const distance=depth*(1-.39*front+.075*sin(time*.86+p.phase))
  const across=relay<0 ? lane*.82+.19*sin(orbit*2+lane*3)+.055*sin(time*.67+p.phase)
    : .126*sin(orbit*2+.62*relay)+.028*cos(stroke*.6)
  const altitude=relay<0 ? (.466+.045*cos(p.phase))*sin(orbit)+.055*cos(stroke*.6)+.025
    : .274*sin(orbit)+.018*cos(stroke*.6)
  const d=mix(18-p.z,distance,amount)
  // Blend in projected space to avoid a sudden rush when changing depth.
  p.sx=mix(p.x/(18-p.z),across*.87*aspect,amount)*d
  p.sy=mix(p.y/(18-p.z),altitude*.87,amount)*d
  p.sz=18-d
  p.bank=amount*(.38*sin(orbit*2+lane*3)+.12*cos(stroke))
  p.beat=amount*(.5+.5*cos(stroke))
}
