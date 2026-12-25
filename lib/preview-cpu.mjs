import * as T from 'three'

// Orthographic fallback for browsers without WebGL 2. Use the original model,
// bone transforms and wish texture, with a depth buffer for the layered petals.
export function cpuRenderer(canvas) {
  const ctx=canvas.getContext('2d')
  const {min,max,ceil,floor}=Math
  const key=new T.Vector3(3,4,5).normalize(), fill=new T.Vector3(-2,1,-4).normalize()
  const color=new T.Color(), v=new T.Vector3(), normal=new T.Vector3()
  const clip=new T.Matrix4(), projection=new T.Matrix4()
  let frame, depth, width, height, ratio
  const textures=new WeakMap()
  let verts=new Float32Array(0)
  function draw(obj) {
    if(!obj.isMesh || !obj.visible) return
    const {attributes:a,index}=obj.geometry,idx=index.array,mat=obj.material
    const additive=mat.blending===T.AdditiveBlending && a.color?.itemSize===4
    const image=mat.map?.image
    const paper=image?.getContext!=null
    if(paper && !textures.has(image)){
      textures.set(image,image.getContext('2d').getImageData(0,0,image.width,image.height).data)
    }
    const bitmap=paper?textures.get(image):image?.data
    clip.multiplyMatrices(projection,obj.matrixWorld)
    if(verts.length<a.position.count*8)verts=new Float32Array(a.position.count*8)
    for(let i=0,j=0;i<a.position.count;i++,j+=8) {
      obj.getVertexPosition(i,v).applyMatrix4(clip)
      if(a.color)color.fromBufferAttribute(a.color,i).multiply(mat.color)
      else color.copy(mat.color)
      if(!mat.isMeshBasicMaterial){
        normal.fromBufferAttribute(a.normal,i).transformDirection(obj.matrixWorld)
        color.multiplyScalar(.54+.59*max(0,key.dot(normal))+.41*max(0,fill.dot(normal))).add(mat.emissive)
      }
      color.convertLinearToSRGB()
      verts[j]=(1+v.x)*width*.5
      verts[j+1]=(1-v.y)*height*.5
      verts[j+2]=v.z
      verts[j+3]=color.r;verts[j+4]=color.g;verts[j+5]=color.b
      verts[j+6]=a.uv.getX(i);verts[j+7]=paper?1-a.uv.getY(i):a.uv.getY(i)
    }
    const pixels=frame.data
    for(let i=0;i<idx.length;i+=3) {
      const A=idx[i]*8,B=idx[i+1]*8,C=idx[i+2]*8
      const x=verts[A], y=verts[A+1], bx=verts[B], by=verts[B+1], cx=verts[C], cy=verts[C+1]
      const l=max(0,ceil(min(x,bx,cx))),r=min(width-1,floor(max(x,bx,cx)))
      const t=max(0,ceil(min(y,by,cy))),b=min(height-1,floor(max(y,by,cy)))
      const det=(bx-x)*(cy-y)-(by-y)*(cx-x)
      if(l>r||t>b||Math.abs(det)<1e-7)continue
      const du=(cy-y)/det,dv=(y-by)/det,eu=(x-cx)/det,ev=(bx-x)/det
      for(let row=t;row<=b;row++) {
        let u=(l-x)*du+(row-y)*eu,v=(l-x)*dv+(row-y)*ev
        for(let col=l,p=row*width+l;col<=r;col++,p++,u+=du,v+=dv) {
          const w=1-u-v
          if(u<-.000001||v<-.000001||w<-.000001)continue
          const z=w*verts[A+2]+u*verts[B+2]+v*verts[C+2]
          if(z>=depth[p])continue
          if(additive){
            // Match the transparent mesh pass on the WebGL canvas.
            const alpha=w*a.color.getW(A/8)+u*a.color.getW(B/8)+v*a.color.getW(C/8)
            const old=pixels[p*4+3]/255
            const next=min(1,old+alpha)
            if(next>0){
              for(let m=0;m<3;m++){
                const j=m+3
                const light=w*verts[A+j]+u*verts[B+j]+v*verts[C+j]
                pixels[p*4+m]=(old*pixels[p*4+m]+255*alpha*light)/next
              }
              pixels[p*4+3]=255*next
            }
            continue
          }
          depth[p]=z
          let tex=0
          if(bitmap){
            const s=w*verts[A+6]+u*verts[B+6]+v*verts[C+6]
            const q=w*verts[A+7]+u*verts[B+7]+v*verts[C+7]
            tex=4*(max(0,min(image.height-1,floor(q*image.height)))*image.width+max(0,min(image.width-1,floor(s*image.width))))
          }
          for(let m=0;m<3;m++) {
            const j=m+3
            const amount=bitmap?(paper?bitmap[tex+m]:Math.sqrt(255*bitmap[tex+m])):255
            pixels[p*4+m]=amount*(w*verts[A+j]+u*verts[B+j]+v*verts[C+j])
          }
          pixels[p*4+3]=255
        }
      }
    }
  }
  return {
    setPixelRatio(value){ratio=value},
    setSize(w,h) {
      const scale=min(ratio,840/h,900/w)
      width=canvas.width=max(1,Math.round(w*scale))
      height=canvas.height=max(1,Math.round(h*scale))
      frame=ctx.createImageData(width,height)
      depth=new Float32Array(width*height)
    },
    render(scene,camera) {
      if(!frame)return
      frame.data.fill(0);depth.fill(Infinity)
      scene.updateMatrixWorld(true);camera.updateMatrixWorld()
      projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
      const translucent=[]
      scene.traverseVisible(obj=>{
        if(obj.material?.transparent)translucent.push(obj)
        else draw(obj)
      })
      for(const obj of translucent)draw(obj)
      ctx.putImageData(frame,0,0)
    },
    dispose(){ frame=depth=verts=null }
  }
}
