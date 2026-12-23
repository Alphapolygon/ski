// Scalar port of the supplied energy / fluence sketch. Each node stores
// forward and reverse radiance, throughput, and two emission derivatives.
export function fluence(e, opacity, n) {
  const grad = new Float32Array(n*n)
  const cone = (l,d) => Math.atan(Math.min(1,(d+.5)/l))-Math.atan(Math.max(-1,(d-.5)/l))
  for (const transpose of [false,true]) {
    const index = (x,y) => transpose ? x*n+y : y*n+x
    const leaves = Array.from(e,(v,i)=>({ f:v, b:v, t:1-opacity[i], df:0, db:0 }))
    const layers = []
    let rays = new Map()
    for (let d=-1;d<=1;d++) {
      const row = []
      for(let y=0;y<n;y++) for(let k=0;k<2;k++) for(let x=0;x<n;x++)
        row.push(y+k<n ? leaves[index((x+k*d+n)%n,y+k)] : {f:0,b:0,t:0,df:0,db:0})
      rays.set(d,row)
    }
    for(let l=1;l<=n;l*=2) {
      const out = new Map(), joins = []
      for(let d=-l;d<=l;d++) {
        const w = cone(l,d)/2, row = []
        for(let y=0;y<n/l;y++) for(let x=0;x<n;x++) {
          const r = { f:0,b:0,t:0,df:0,db:0 }
          for(const a of [Math.floor(d/2),Math.floor((d+1)/2)]) {
            const p=rays.get(a)[2*y*n+x]
            const q=rays.get(d-a)[(2*y+1)*n+(x+a+n)%n]
            // Differentiate the local energy term w*p.f*q.b.
            p.df+=w*q.b
            q.db+=w*p.f
            r.f+=(q.f+q.t*p.f)/2
            r.b+=(p.b+p.t*q.b)/2
            r.t+=p.t*q.t/2
            joins.push({p,q,r})
          }
          row.push(r)
        }
        out.set(d,row)
      }
      layers.push(joins)
      rays=out
    }
    for (const layer of layers.reverse()) for (const {p,q,r} of layer) {
      p.df+=r.df*q.t/2
      q.df+=r.df/2
      p.db+=r.db/2
      q.db+=r.db*p.t/2
    }
    leaves.forEach((v,i)=>{ grad[i]+=(v.df+v.db)/2 })
  }
  return grad.map((v,i)=>opacity[i]>0 ? 2*Math.PI*e[i] : v)
}

export function lightMap() {
  const n=32, e=new Float32Array(n*n)
  for(let i=0;i<e.length;i++)
    if(Math.hypot(i%n-15.5,(i>>5)-15.5)<3) e[i]=1
  const flux=fluence(e,e,n)
  const map=document.createElement('canvas')
  map.width=map.height=n
  const ctx=map.getContext('2d'), pixels=ctx.createImageData(n,n)
  for(let i=0;i<e.length;i++) {
    const r=Math.hypot(i%n-15.5,(i>>5)-15.5)/16
    const value=255*Math.min(1,flux[i]*.95)*Math.max(0,1-r)**1.4
    pixels.data.set([value,value,value,255],4*i)
  }
  ctx.putImageData(pixels,0,0)
  return map
}
