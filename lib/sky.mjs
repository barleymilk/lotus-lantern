import * as T from 'three'
import {bloom,colors} from './flower.mjs'
import {makeLantern} from './lantern.mjs'
import {drawWish} from './paper.mjs'
import {makeOrganza} from './organza.mjs'
import {cpuRenderer} from './preview-cpu.mjs'
import {arrange,step,seed,clamp,mix,smooth,ripple,dancePose} from './flock.mjs'

const {sin,cos,min,max,abs,hypot}=Math
const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches
const V=T.Vector3

// Reuse one set of geometries per colour. The original skinned lantern replaces
// the lighter mesh at exactly the same world position during the dolly.
function prototypes(cpu){
  const shared=new T.Group(), tint=bloom(shared,cpu?4:8)
  const petal=shared.getObjectByName('LotusPetals')
  const inner=shared.getObjectByName('PaperLining')
  const originals=[]
  function part(name,parent,geom,color,y){
    const obj=new T.Mesh(geom,new T.MeshBasicMaterial({color,side:T.DoubleSide}))
    obj.position.y=y;obj.name=name;parent.add(obj)
    return obj
  }
  const ball=new T.SphereGeometry(1,10,6)
  part('Crown',shared,ball,0xffc477,.813).scale.set(.135,.078,.135)
  part('Foot',shared,ball,0xd18e35,-.79).scale.set(.22,.07,.22)
  part('Ring',shared,new T.TorusGeometry(.072,.013,5,18),0xe1ad4f,.9)
  const tail=new T.Group()
  tail.name='Tail';tail.position.y=-.84;shared.add(tail)
  part('thread',tail,new T.CylinderGeometry(.017,.017,.26,5),0xa93029,-.119)
  part('bead',tail,ball,0xffce79,-.125).scale.setScalar(.05)
  part('paper',tail,new T.PlaneGeometry(.358,1.17),0xffe6bd,-.828)

  for(let i=0;i<6;i++){
    tint(i)
    const proto=shared.clone()
    const pp=proto.getObjectByName('LotusPetals')
    pp.geometry=petal.geometry.clone()
    pp.material=petal.material.clone()
    proto.getObjectByName('PaperLining').material=inner.material.clone()
    originals.push(proto)
  }
  return originals
}

export function createSky(canvas,onPick){
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'})
  const cpu=!context
  const renderer=cpu?cpuRenderer(canvas):new T.WebGLRenderer({canvas,context,alpha:true,antialias:true})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(47,1,.05,150)
  const ambient=new T.HemisphereLight(0xfff4ec,0xe3b6ac,1.92)
  const key=new T.DirectionalLight(0xffecd9,2.1)
  key.position.set(1,3,6);scene.add(ambient,key)
  function readingModel(){
    const model=makeLantern(),holder=new T.Group()
    model.root.traverse(m=>{if(m.name.startsWith('Hemp'))m.visible=false})
    holder.add(model.root);model.root.position.y=1.93;holder.visible=false;scene.add(holder)
    return {...model,holder,petals:model.root.getObjectByName('LotusPetals').material,
      lining:model.root.getObjectByName('PaperLining').material}
  }
  let high=readingModel(),previous=null,travel=null
  const travelDuration=.76
  const models=prototypes(cpu)
  // Reuse a small pool of translucent veils on foreground lanterns.
  const veils=[]
  const projection=new V(),goal=new V(),follow=new V()
  const glow=document.querySelector('#light'),ctx=glow.getContext('2d')
  const rand=seed(13)
  const specks=Array.from({length:95},()=>[rand(),rand(),.45+rand()**3*1.85,rand()*6.28])
  let width=0,height=0,ratio=1,t=0,last=0,viewX=0,viewY=0,zoom=0,panX=0,panY=0,dolly=0
  let items=[],flock=[],hits=[],active=null,focus=0,close=false,day=0,dayTarget=0,hover=null
  let locked=false,lastPulse=-10,nextPulse=4
  let launch=null
  let dancing=false,danceTime=0,danceLevel=0
  let entrance=null
  function reveal(){
    if(!reduced)entrance={elapsed:0}
  }
  function dance(enabled){
    dancing=enabled
    if(enabled)panX=panY=dolly=0
  }
  function stopLaunch(){
    if(!launch)return
    high.petals.color.copy(launch.petals)
    high.lining.color.copy(launch.lining)
    launch=null
  }
  function ignite(){
    entrance=null
    travel=null
    if(reduced||!active)return
    active.birth=t-5
    focus=1
    panX=panY=dolly=0
    launch={start:t,petals:high.petals.color.clone(),lining:high.lining.color.clone(),sent:false}
  }
  function size(){
    width=canvas.clientWidth;height=canvas.clientHeight
    // Limit fill cost on high-density mobile screens, preserving aspect ratio.
    ratio=min(min(width,height)<=540?1.4:1.7,window.devicePixelRatio||1)
    camera.aspect=width/height;camera.updateProjectionMatrix()
    renderer.setPixelRatio(ratio);renderer.setSize(width,height,false)
    glow.width=width*ratio;glow.height=height*ratio;ctx.setTransform(ratio,0,0,ratio,0,0)
    const placement=arrange(items,camera.aspect)
    for(const [i,p] of flock.entries())Object.assign(p,placement[i])
  }
  size();window.addEventListener('resize',size)
  function impulse(p,strength=1){
    if(!p||reduced)return
    ripple(flock,p,t,strength);lastPulse=t
  }
  function set(rows,animate){
    // Preserve the animated mesh when a pending row receives its database id.
    for(const p of flock)p.id=p.row.id
    const prev=new Map(flock.map(p=>[p.id,p]))
    items=rows
    if(rows.length===flock.length&&rows.every((row,i)=>row===flock[i].row))return
    const next=arrange(rows,camera.aspect)
    flock=rows.map((entry,i)=>{
      if(prev.has(entry.id)){
        const p=prev.get(entry.id);prev.delete(entry.id)
        return p
      }
      const p=next[i]
      p.row=entry;p.birth=animate&&!reduced?t:-5
      p.node=models[entry.color].clone()
      p.tail=p.node.getObjectByName('Tail')
      p.petal=p.node.getObjectByName('LotusPetals')
      p.petal.material=p.petal.material.clone()
      const slip=p.node.getObjectByName('paper')
      p.slip=slip.material=slip.material.clone()
      drawWish(p.slip,entry.wish||'마음에 간직한 소원',true)
      p.ink=colors[entry.color][1]
      scene.add(p.node)
      return p
    })
    for(const p of prev.values()){
      scene.remove(p.node);p.petal.material.dispose();p.slip.map.dispose();p.slip.dispose()
      if(p===hover)hover=null
      if(p===active){stopLaunch();active=null;locked=false;focus=0;travel=null}
    }
    if(animate)impulse(flock.at(-1),1.45)
  }
  function beginTravel(direction){
    // Keep both paper textures alive until the outgoing lantern leaves the frame.
    // Repeated taps early in a slide only change the destination.
    if(travel&&travel.direction===direction&&travel.elapsed<travelDuration*.42){
      travel.camera.copy(camera.position)
      travel.retargeted=travel.elapsed
      return
    }
    if(travel&&travel.elapsed===0){
      // Opposite inputs between frames cancel before the new model is drawn.
      const unused=high
      high=previous;previous=unused;travel=null
      return
    }
    const outgoing=high
    high=previous||readingModel()
    previous=outgoing
    const from=previous.holder.position.clone().sub(camera.position)
    const reverse=travel&&travel.direction!==direction
    travel={direction,elapsed:0,retargeted:0,camera:camera.position.clone(),from,
      incoming:reverse?high.holder.position.clone().sub(camera.position):null}
  }
  function select(id,text,direction=0){
    stopLaunch()
    const p=flock.find(n=>n.id===id)
    if(!p){locked=false;close=false;return}
    if(!reduced&&active!==p&&(direction||locked)&&(high.holder.visible||travel)){
      beginTravel(direction||1)
      focus=1
      p.approach=0
    }else if(active!==p)travel=null
    active=p;locked=true;close=false
    high.id=id;high.ink=p.ink
    high.tint(p.row.color)
    if(p.row.wish!==text)drawWish(p.slip,text,true)
    drawWish(high.tagMat,text)
    impulse(p,1.1)
  }
  function project(x,y,z){
    projection.set(x,y,z).project(camera)
    return [(projection.x+1)*width*.5,(1-projection.y)*height*.5]
  }
  function halo(x,y,r,color,opacity){
    if(opacity<.008||r<1||x< -r||y< -r||x>width+r||y>height+r)return
    const grad=ctx.createRadialGradient(x,y,0,x,y,r)
    grad.addColorStop(0,color);grad.addColorStop(.28,color+'a5');grad.addColorStop(.55,color+'47');grad.addColorStop(1,color+'00')
    ctx.globalAlpha=min(1,opacity);ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,r*2,r*2)
  }
  function support(id){
    const p=flock.find(item=>item.id===id)
    if(!p||reduced)return
    p.supported=t
    impulse(p,1.85)
  }
  function fulfill(id){
    const p=flock.find(item=>item.id===id)
    if(!p||reduced)return
    p.celebrate=t
    impulse(p,2.2)
  }
  function sparkle(x,y,r,alpha,distant=false){
    // Crossfade warm night light into cool, translucent daylight.
    const daylight=smooth(day)
    halo(x,y,r*2.7,'#ffd180',alpha*.82*(1-daylight))
    halo(x,y,r*1.95,'#d5edff',alpha*.26*daylight)
    ctx.globalAlpha=alpha*(1-daylight*(distant ? .36 : .18))
    ctx.fillStyle='rgb('+Math.round(255-17*daylight)+','+Math.round(246+3*daylight)+','+Math.round(203+52*daylight)+')'
    ctx.beginPath()
    ctx.moveTo(x,y-r*1.4)
    for(const [a,b] of [[1,0],[0,1.4],[-1,0],[0,-1.4]])ctx.quadraticCurveTo(x,y,x+r*a,y+r*b)
    ctx.fill()
  }
  function drawStar(p,x,y,r,fade,elapsed){
    const size=clamp(r*.48,10,16)*(1-.16*day)*(1+.06*sin(2*t+p.phase))*(hover===p?1.25:1)
    sparkle(x,y,size,fade,true)
    const burst=clamp((elapsed-.78)/1.24)
    if(burst>0&&burst<1){
      for(let i=0;i<16;i++){
        const a=i*2.4,d=(1-(1-burst)**3)*size*(3+i%5)
        sparkle(x+cos(a)*d,y+sin(a)*d+burst**2*24,1.6+i%3,fade*(1-burst),true)
      }
    }
  }
  function drawSupport(x,y,r,elapsed){
    const progress=smooth(elapsed/.87)
    if(progress<1){
      for(let i=0;i<9;i++){
        const u=clamp(progress-i*.025)
        const px=x-sin(Math.PI*u)*min(width*.32,r*1.48)
        const py=mix(height*.87,y-r*.28,u)
        sparkle(px,py,(i===0?6:2.8)*(1-i*.07),1-i/10)
      }
    }
    const wave=clamp((elapsed-.52)/1.28)
    if(wave>0&&wave<1){
      halo(x,y,r*2.6,'#fff2aa',sin(Math.PI*wave)*.86)
      for(let i=0;i<24;i++){
        const a=i*Math.PI/12+.24*wave,d=r*(.82+wave*.85)
        sparkle(x+cos(a)*d,y+sin(a)*d*.84,1.6+i%3,sin(Math.PI*wave))
      }
    }
  }
  function render(now){
    requestAnimationFrame(render)
    if(document.hidden || document.querySelector('#compose').open || now-last<(cpu?70:15))return
    const dt=min(.09,(now-last)/1000);last=now
    const k=reduced?1:1-Math.exp(-dt*6)
    if(!reduced){
      let remaining=dt
      while(remaining>0){const s=min(remaining,1/60);t+=s;step(flock,t,s);remaining-=s}
      if(t>nextPulse&&!active&&flock.length){
        impulse(flock[Math.floor(rand()*min(flock.length,15))],.83);nextPulse=t+5+rand()*2
      }
    }
    if(entrance&&flock.length){
      entrance.elapsed+=dt
      if(entrance.elapsed>2.65)entrance=null
    }
    const playing=dancing&&!active
    danceLevel=clamp(danceLevel+(playing?dt/1.45:-dt/1.2))
    const flow=smooth(danceLevel)
    danceTime+=dt*flow
    for(const [i,p] of flock.entries()){
      if(flow>0) dancePose(p,i,camera.aspect,danceTime,flow)
      else {p.sx=p.x;p.sy=p.y;p.sz=p.z;p.bank=p.beat=0}
      // Ease into a stable position away from the header and bottom controls.
      // Use the same point for projection, camera focus and pointer targeting.
      if(p.row.fulfilled_at){
        const drift=smooth((t-(p.celebrate??-10)-.44)/.94)
        // Beyond the rear lanterns. Preserve the resting composition as the
        // star recedes, with less parallax during a drag than the near lights.
        const depth=74+6*sin(p.phase), scale=depth/(18-p.oz)
        p.sx=mix(p.sx,p.ox*.72*scale+.15*sin(t*.36+p.phase),drift)
        p.sy=mix(p.sy,p.oy*.48*scale+depth*.055+.15*cos(t*.48+p.phase),drift)
        p.sz=mix(p.sz,18-depth,drift)
      }
      if(entrance){
        // A sweep from far to near, with a slight left-to-right delay.
        const wait=.88*Math.exp(-i/14)+.24*(p.ox/(18-p.oz)/camera.aspect+.5)+.14*sin(p.phase)
        const left=(1-clamp((entrance.elapsed-wait)/1.45))*(1-flow)*(1-smooth(focus))
        p.sy-=left**3*(18-p.z)*1.12
        p.sx+=left**2*(18-p.z)*.17*sin(p.phase+left*2)
        p.sz-=left**2*4
        p.bank+=left*.31*cos(p.phase)
        p.beat+=sin(left*Math.PI)*(1-flow)
      }
    }
    day=mix(day,dayTarget,k*.68)
    viewX=mix(viewX,panX,k);viewY=mix(viewY,panY,k);zoom=mix(zoom,dolly,k)
    const age=launch?t-launch.start:0
    const flame=smooth(age/.78)
    const flare=sin(Math.PI*smooth((age-.48)/1.8))
    if(launch){
      high.petals.color.copy(launch.petals).multiplyScalar(.22+.78*flame+.48*flare)
      high.lining.color.copy(launch.lining).multiplyScalar(.1+.9*flame+1.3*flare)
      if(age>1.05&&!launch.sent){impulse(active,2);launch.sent=true}
      focus=1-clamp((age-1.05)/2.05)
      if(!focus)onPick(null)
    }else focus=clamp(focus+(locked?1:-1)*(reduced?1:dt/(locked?1.35:.94)))
    if(focus===0&&!locked){
      active=null
      travel=null
    }
    const f=smooth(focus), settle=smooth((focus-.35)/.65)
    const drift=reduced?0:sin(t*.19)*.37
    goal.set(viewX+drift,viewY+sin(t*.23)*.15,18-zoom)
    if(active){
      // Frame the entire hanging tag even on portrait screens.
      const size=active.scale
      const approach=active.approach=mix(active.approach??0,close?1:0,k)
      const extra=clamp((800-height)/500)*.52
      const distance=(4.42+extra-(1.61+extra*.55)*approach)*size
      const offset=(1.28+.36*approach+clamp((820-height)/940,0,.44))*size
      // Interpolate distance logarithmically and screen position independently.
      // A linear world-space dolly makes a distant pick jump at the very end.
      const start=goal.z-active.sz
      const depth=start*(distance/start)**f
      follow.set(active.sx+(goal.x-active.sx)*(1-f)*depth/start,
        active.sy+((goal.y-active.sy)/start*(1-f)-f*offset/distance)*depth,active.sz+depth)
      goal.copy(follow)
    }
    const focal=height*.5/Math.tan(47*Math.PI/360)
    if(previous)previous.holder.visible=false
    camera.position.copy(goal)
    let slide=1,enterX=0
    if(travel){
      travel.elapsed+=dt*(locked?1:2)
      slide=smooth(travel.elapsed/travelDuration)
      const progress=(travel.elapsed-travel.retargeted)/(travelDuration-travel.retargeted)
      camera.position.lerpVectors(travel.camera,goal,smooth(progress))
      // Track the camera in 3D so even widely separated wishes pass side by
      // side. Cover the extra width of a landscape screen near the edges.
      const shift=u=>travel.direction*height/focal*(.46*u+(.5*camera.aspect-.03)*u**3)
      const out=previous.holder,from=travel.from
      out.visible=slide<1
      out.position.copy(camera.position).add(from)
      out.position.x+=from.z*shift(slide)-from.x*slide
      out.position.z+=from.z*.18*slide
      previous.pose(t,.065)
      enterX=shift(1-slide)
      if(slide===1)travel=null
    }
    camera.updateMatrixWorld()
    ctx.clearRect(0,0,width,height)
    ctx.globalCompositeOperation=day>.5?'source-over':'lighter'
    for(const [u,v,size,phase] of specks){
      const x=u*width+sin(t*.31+phase)*19-viewX*size*3,y=((v+1-t*.011*size%1)%1)*height
      halo(x,y,size*4,'#ffcc85',(.16+.09*cos(phase+t))*(1-day))
      ctx.globalAlpha=(.37+.32*sin(phase+t))*(1-day*.52)
      ctx.fillStyle=day>.5?'#ffffff':'#ffe7b1';ctx.beginPath();ctx.arc(x,y,size*.66,0,Math.PI*2);ctx.fill()
    }
    ctx.globalCompositeOperation='source-over'
    if(travel){
      const out=previous.holder
      const [x,y]=project(out.position.x,out.position.y,out.position.z)
      const radius=focal*out.scale.x/(camera.position.z-out.position.z)
      const power=.61*(1-day*.84)*(1-slide)
      halo(x,y,radius*2.8,previous.ink,power)
      halo(x,y,radius*1.59,'#ffbf71',power*.69)
    }
    const holder=high.holder
    holder.visible=false;hits=[]
    let used=0
    for(const [index,p] of flock.entries()){
      const main=active===p, rise=smooth((t-p.birth)/(main ? .87 : 1.35))
      const lifting=main&&launch
      const lift=lifting ? .75*(1-clamp(age/1.65))**2 : 0
      const elapsed=t-(p.celebrate??-10)
      const star=!!p.row.fulfilled_at&&(!main||(!locked&&focus<.3))
      let px=p.sx,y=p.sy-(1-rise)*3.7-lift*p.scale,pz=p.sz
      if(main&&travel){
        const start=travel.incoming
        px=camera.position.x+(start?mix(start.x,px-goal.x,slide):px-goal.x+(goal.z-pz)*enterX)
        y=camera.position.y+(start?mix(start.y,y-goal.y,slide):y-goal.y)
        pz=camera.position.z+(start?mix(start.z,pz-goal.z,slide):(pz-goal.z)*(1+.18*(1-slide)))
      }
      const depth=camera.position.z-pz
      const [x,cy]=project(px,y,pz)
      const sc=p.scale*(.17+.83*rise)
      const R=focal*sc/max(.01,depth)
      const off=depth<.5||x< -R*2||cy< -R*2.6||x>width+R*2||cy>height+R*1.2
      let fade=1
      if(active&&!main){
        // Clear the camera corridor for a distant pick without cutting to a modal.
        const near=hypot(x-width*.5,cy-height*.5)
        const keep=smooth((near-R*1.15-min(width,height)*.11)/(min(width,height)*.31))
        fade=(1-smooth(focus*1.63)*(1-keep))*(1-.33*f)
        if(travel){
          fade*=p.id===previous.id?smooth((slide-.65)/.35):1-.9*sin(Math.PI*slide)
        }
        // Keep nearby tags from crossing in front of either reading model.
        const clearance=mix(1.35,5.5,settle)
        fade*=smooth((depth-clearance)/(1.65+settle))
      }
      const detailed=main&&focus>.34
      const lit=clamp(p.light+min(.35,.08*Math.log2(1+(p.row.lights||0)))+.72*p.beat+(hover===p ? .42 : 0),0,1.6)
      p.node.visible=!off&&!detailed&&fade>.045
      if(off)continue
      // The light canvas sits behind all 3D petals, paper and silk.
      if(star&&elapsed>=.78){
        p.node.visible=false
        if(fade>.045){
          drawStar(p,x,cy,R,fade,elapsed)
          if(!locked&&focus<.08)hits.push({p,x,y:cy,r:clamp(R*.6,20,24),depth,star:true})
        }
        continue
      }
      const sinceLight=t-(p.supported??-10)
      if(sinceLight<1.8)drawSupport(x,cy,R,sinceLight)
      if(elapsed<.9)halo(x,cy,R*3,'#ffe68d',smooth(elapsed/.7))
      const motion=main?1-settle:1
      const roll=clamp(p.twist+.05*sin(t*.84+p.phase),-.29,.29)*motion-p.bank
      if(detailed){
        holder.visible=true;holder.position.set(px,y,pz)
        holder.scale.setScalar(sc)
        holder.rotation.set(.06*sin(t+p.phase)*motion,(p.phase-Math.round(p.phase/6.283)*6.283)*motion,roll)
        high.pose(t,.065+motion*.28)
      }else if(p.node.visible){
        p.node.position.set(p.sx,y,pz)
        p.node.scale.setScalar(sc*fade)
        p.node.rotation.set(.075*sin(t*.79+p.phase)+flow*.3*sin(danceTime*1.3+p.phase),p.phase+.12*sin(t*.51)+flow*.8*sin(danceTime+p.phase),roll)
        p.tail.rotation.set(.14*sin(t*1.54+p.phase),-p.node.rotation.y+.27*sin(t*.72+p.phase),.19*sin(t*1.28+p.phase)+roll+p.bank*1.5)
        const brightness=.98+.15*day+lit*.88
        p.petal.material.color.setRGB(brightness,brightness*(1+.09*lit),brightness*(1+.04*lit))
        if(!locked && focus<.08)hits.push({p,x,y:cy,r:R,depth})
      }
      if(flow>.01 && !main && index<(cpu?7:13) && fade>.2){
        if(!veils[used]){
          const veil=makeOrganza(cpu)
          scene.add(veil.mesh)
          veils.push(veil)
        }
        const strength=smooth((R/height-.019)/.042)*flow*fade
        veils[used++].drape(p,index,camera.aspect,danceTime,strength,day,flow)
      }
      const power=(.61+.59*lit)*(1-day*.84)*fade*(lifting?flame:1)
      if(lifting){
        halo(x,cy,R*2.2,'#ffab52',flare*.56)
        halo(x,cy,R*.85,'#ffefac',flare*.92)
        for(let i=0;i<18;i++){
          const u=clamp((age-.65-i*.031)/1.53)
          const angle=i*2.4+u*.48
          halo(x+cos(angle)*R*(.5+u),cy+R*(sin(angle)*.58-1.6*u),max(2,R*.043),'#ffdf91',sin(Math.PI*u)*.88)
        }
      }
      halo(x,cy,R*(2.8+lit*.65),p.ink,power)
      halo(x,cy,R*1.59,'#ffbf71',power*.69)
    }
    for(let i=used;i<veils.length;i++)veils[i].mesh.visible=false
    ctx.globalAlpha=1
    hits.sort((a,b)=>Number(!!a.star)-Number(!!b.star)||a.depth-b.depth)
    renderer.render(scene,camera)
  }
  function hit(x,y){
    return (hits.find(h=>!h.star&&hypot(x-h.x,(y-h.y)*1.15)<h.r*1.01)||
      hits.find(h=>!h.star&&abs(x-h.x)<max(7,h.r*.26)&&y>h.y+.65*h.r&&y<h.y+2.28*h.r)||
      hits.find(h=>h.star&&hypot(x-h.x,y-h.y)<h.r)||
      hits.find(h=>!h.star&&hypot(x-h.x,y-h.y)<max(14,h.r*1.07)))?.p
  }
  const fingers=new Map()
  let press=null,space=0
  function span(){const [a,b]=fingers.values();return hypot(a.x-b.x,a.y-b.y)}
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId)
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    press={x:e.clientX,y:e.clientY,panX,panY,drag:fingers.size>1,p:hit(e.clientX,e.clientY)}
    if(fingers.size===2)space=span()
  }
  canvas.onpointermove=e=>{
    if(!fingers.has(e.pointerId)){
      const p=hit(e.clientX,e.clientY)
      if(p&&p!==hover&&t-lastPulse>.25)impulse(p,.65)
      hover=p;canvas.style.cursor=p||active?'pointer':'grab'
      return
    }
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
    if(fingers.size===2){
      const d=span();if(!active)dolly=clamp(dolly+(d-space)*.033,-13,5)
      space=d;return
    }
    if(!press)return
    const dx=e.clientX-press.x,dy=e.clientY-press.y
    if(hypot(dx,dy)>5)press.drag=true
    if(press.drag&&!active){
      panX=clamp(press.panX-dx/height*13,-8,8)
      panY=clamp(press.panY+dy/height*13,-5,5)
      if(press.p&&t-lastPulse>.45)impulse(press.p,1.1)
    }
  }
  canvas.onpointerleave=()=>{hover=null}
  canvas.onpointerup=e=>{
    fingers.delete(e.pointerId)
    if(press&&!press.drag){
      if(active)onPick(null)
      else if(press.p)onPick(press.p.id)
      else {
        const nearest=[...hits].sort((a,b)=>hypot(a.x-e.clientX,a.y-e.clientY)-hypot(b.x-e.clientX,b.y-e.clientY))[0]
        impulse(nearest?.p,1.4)
      }
    }
    press=null
  }
  canvas.onpointercancel=e=>{fingers.delete(e.pointerId);press=null}
  canvas.onwheel=e=>{e.preventDefault();if(!active)dolly=clamp(dolly-e.deltaY*.014,-13,5)}
  requestAnimationFrame(render)
  return {set,select,ignite,reveal,dance,support,fulfill,theme(value){dayTarget=value},enlarge(value){close=value},
    reset(){panX=panY=dolly=0},pulse(){impulse(flock[0],1.45)}}
}
