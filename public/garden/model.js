'use strict'
// Atmospheric backdrops. Generate noise only when the viewport changes.
function paintSky(canvas,day){
  const {clientWidth:vw,clientHeight:vh}=canvas
  if(!vw||!vh)return
  // Apply both resolution limits to one scale so the sky keeps its aspect ratio.
  const scale=Math.min(1.28,1800/vw,1400/vh)
  const w=canvas.width=Math.max(2,Math.round(vw*scale))
  const h=canvas.height=Math.max(2,Math.round(vh*scale))
  const ctx=canvas.getContext('2d')
  let state=128
  const rand=()=> (state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296
  const grid=Float32Array.from({length:65536},rand)
  const mix=(a,b,t)=>a+(b-a)*t
  const smooth=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)}
  function noise(x,y){
    const ix=Math.floor(x),iy=Math.floor(y),u=smooth(x-ix),v=smooth(y-iy)
    const i=ix+iy*256
    return mix(mix(grid[i&65535],grid[(i+1)&65535],u),mix(grid[(i+256)&65535],grid[(i+257)&65535],u),v)
  }
  function cloud(x,y){
    let v=0,k=.54
    for(let j=0;j<7;j++){v+=k*noise(x,y);k*=.48;const a=x*1.93+y*.65;y=y*1.93-x*.65;x=a}
    return v
  }
  const tile=document.createElement('canvas')
  const width=tile.width=Math.round(w*.46),height=tile.height=Math.round(h*.46)
  const c=tile.getContext('2d'),im=c.createImageData(width,height),data=im.data
  const palette=day?[[75,156,214],[160,214,243],[252,225,195]]:[[6,10,35],[26,37,85],[176,96,111]]
  const cloudBase=day?[199,207,236]:[45,48,96], rim=day?[255,249,230]:[255,169,136]
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const u=i/width,v=j/height,x=u*w/h
    const a=cloud(x*2+11,v*3+2),b=cloud(x*3.2+3,v*6.4+a*1.45)
    const n=.32*a+.68*b, y=v+n*.54+.07*Math.cos(u*6.28)
    const cover=smooth((y-.91)*7),shading=smooth((y-1.01)*5)
    const soft=day?.27:.35
    const cirrus=smooth((a-.41)*3)*soft
    const dust=(rand()-.5)*3
    for(let k=0;k<3;k++){
      let s=mix(mix(palette[0][k],palette[1][k],v),palette[2][k],v**3)
      s=mix(s,day?255:[112,79,149][k],cirrus)
      const base=mix(rim[k],cloudBase[k],shading*.92+.08*n)
      data[(j*width+i)*4+k]=mix(s,base,cover*(day?.97:.58))+dust
    }
    data[(j*width+i)*4+3]=255
  }
  c.putImageData(im,0,0);ctx.drawImage(tile,0,0,w,h)
  if(!day)for(let i=0;i<w*h/1050;i++){
    const x=rand()*w,y=rand()*h*.88,r=.26+rand()**6*1.45
    ctx.fillStyle='rgba(255,239,207,'+(.25+.72*rand())*(1-y/h)+')'
    ctx.beginPath();ctx.arc(x,y,r,0,6.284);ctx.fill()
    if(r>1.5){ctx.fillRect(x-3,y-.32,6,.64);ctx.fillRect(x-.32,y-3,.64,6)}
  }
  const x=w*.73,y=h*.195,r=Math.min(w,h)*(day?.061:.042)
  const sun=ctx.createRadialGradient(x,y,r*.7,x,y,r*5)
  sun.addColorStop(0,day?'#fffadaeb':'#ffdeb895')
  sun.addColorStop(.18,day?'#ffefbf55':'#ffd2bb36')
  sun.addColorStop(1,'#ffd2bb00')
  ctx.fillStyle=sun;ctx.fillRect(0,0,w,h)
  const moon=document.createElement('canvas')
  moon.width=moon.height=Math.ceil(2*r+4)
  const m=moon.getContext('2d')
  m.translate(r+2,r+2)
  m.fillStyle=day?'#ffffef':'#fff1d2';m.beginPath();m.arc(0,0,r,0,Math.PI*2);m.fill()
  if(!day){
    m.globalCompositeOperation='destination-out'
    m.beginPath();m.arc(.45*r,-.36*r,r*.95,0,Math.PI*2);m.fill()
  }
  ctx.drawImage(moon,x-r-2,y-r-2)
}
