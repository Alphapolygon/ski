import {surface} from './renderer.js'
import {box,clamp,line,mod,random,text,ink,gold,panel,star,disc} from './pixels.js'
import {rampY,hillY,lipHeight,sectionLength as strip} from './terrain.js'
import {lip} from './run.js'

const red='#e62948'
const width=1112, top=444
const rampLightX=[-174,-610,-828,-1046]

function pole(c,x,y,flag) {
  box(c,x-1,y-29,3,31,'#334369')
  box(c,x,y-28,1,29,'#ffe9d0')
  box(c,x-1,y-30,3,10,red)
  if(flag) for(let j=0;j<14;j++)
    box(c,x+1+j,y-29+Math.floor(j/3),1,10-Math.floor(j*.65),red)
}

function powder(c,from,to,yAt,seed,depth) {
  const rand=random(seed)
  for(let i=0;i<to-from;i++) {
    const x=Math.floor(from+rand()*(to-from)),d=rand()**1.4*depth
    const l=2+Math.floor(rand()*11)
    const col=i%3?'#7b98d853':'#fffdf7aa'
    line(c,x,yAt(x)+d,x+l,yAt(x+l)+d,col)
  }
}

// The jumping surface is offset on both sides of the ski track. The
// painted edges, lip and end wall share the same projection.
function makeTakeoff() {
  const c=surface(width+92,800)
  const yAt=x=>Math.round(top+rampY(x-width))
  const rand=random(132)
  for(let x=0;x<width+92;x++) {
    const z=x-width
    const y=yAt(Math.min(x,width-137))
    // Let the bank taper into the bowl instead of ending in a cut-off wall.
    const toe=Math.max(0,z-17)
    const base=y+36+Math.max(0,z+137)*.18+toe*.64+toe**2*.049
    if(base>=800) continue
    box(c,x,base,1,800-base,'#829cdc')
    box(c,x,base,1,32+Math.sin(x*.068)*4,'#becff7')
    box(c,x,base+53+Math.sin(x*.047)*6,1,34,'#6483cb')
    box(c,x,base+94+16*Math.sin(x*.017),1,340,'#455fa9')
  }
  // Both painted edges follow the same single jumping lane.
  for(let x=0;x<=width+17;x++) {
    const front=yAt(Math.min(x+17,width))+21
    const back=yAt(x-17)-21
    const z=x-width
    const base=yAt(Math.min(x,width-137))+42+Math.max(0,z+137)*.15
    // Compacted banks with a bright upper crust and deeper blue in the cut.
    const bottom=Math.round(base+4*Math.sin(x*.037)+rand()*2)
    box(c,x,front,1,bottom-front+2,'#92aeea')
    box(c,x,front,1,(bottom-front)*.6,'#bad0fc')
    box(c,x,front,1,(bottom-front)*.17,'#d6e8ff')
    if(z>-17) {
      const wall=Math.round(top-z*21/17)
      box(c,x,wall,1,bottom-wall+2,'#5475bb')
      box(c,x,wall,1,(bottom-wall)*.6,'#7595d9')
      box(c,x,wall,1,6,'#a8baf0')
    }
    const edge=z>-17?Math.round(top-z*21/17):front
    box(c,x,back,1,edge-back+1,'#f8faff')
    box(c,x,back+1,1,(edge-back)*.22,'#d4e4ff')
    box(c,x,edge-3,1,4,'#fffbea')
    if(z<-26) {
      const y=yAt(x)
      box(c,x,y-3,1,1,'#b3d1fa')
      box(c,x,y+3,1,1,'#d6e5ff')
      if(rand()<.4) box(c,x,y+7,2,1,'#d2e0fa')
    }
    // Red safety dye follows the two edges, with square lip corners.
    if(z>-198&&z<=-17&&(mod(z+17,28)<14||z>-28)) box(c,x,front-1,1,3,red)
    if(z>-164&&(mod(z-17,28)<14||z>8)) box(c,x,back-1,1,3,red)
    if(z>=-17&&Math.abs(z)>10) box(c,x,top-z-1,1,3,red)
  }
  powder(c,0,width-90,x=>yAt(x)+26,6,24)
  for(let x=width-229;x>0;x-=109) if(Math.abs(x-width+lip)>74) pole(c,x,yAt(x-17)-21,false)
  return c.canvas
}
const takeoff=makeTakeoff()

// Each pre-rendered section follows the same hill profile as the skier.
// Cache in short strips so the long descent needs no enormous bitmap.
const pad=100
function makeSection(start) {
  const c=surface(strip,610)
  const rand=random(start+504)
  const yAt=x=>Math.round(pad+hillY(start+x,2*strip)-hillY(start,2*strip))
  for(let x=0;x<strip;x++) {
    const at=start+x,y=yAt(x)
    const streak=Math.round(Math.sin(at*.061)*4+Math.sin(at*.026)*6)
    box(c,x,y-25,1,640,'#4e69b4')
    box(c,x,y-25,1,146+streak,'#7695d9')
    box(c,x,y-25,1,107+streak,'#94b4ef')
    box(c,x,y-25,1,75+streak*.6,'#c9ddff')
    box(c,x,y-25,1,54,'#eef5ff')
    box(c,x,y-25,1,5,'#fff8e6')
    box(c,x,y-18,1,2,'#c4ddff')
    box(c,x,y+22,1,3,'white')
    // Blue course boundaries and parallel grooming grooves.
    for(const dy of [-13,17]) box(c,x,y+dy,1,2,'#4994df')
    for(let i=-9;i<=13;i+=4) if(rand()>.26)
      box(c,x,y+i,1,1,'#dceaff')
    if(mod(at,28)<14) box(c,x,y-22,1,2,red)
    if(mod(at,36)<15) box(c,x,y+31,1,2,'#e96178')
  }
  powder(c,0,strip-14,x=>yAt(x)+38,start+489,78)
  for(let x=60;x<strip;x+=strip) {
    const y=yAt(x)
    pole(c,x,y-23,true)
    line(c,x,y-23,x+23,yAt(x+23)-13,'#92a9dc',2)
    line(c,x+8,y+24,x+38,yAt(x+38)+38,'#9fb5e3',2)
    for(let j=0;j<3;j++)
      line(c,x-10+j*3,y+14,x+8+j*3,y-11,'#6ab0ed',2)
  }
  return c.canvas
}
const [flat,shoulder,face,curve]=[-strip,0,strip,2*strip].map(makeSection)
function section(x,knee) {
  if(x<0||x>knee) return flat
  if(x===0) return shoulder
  return x===knee?curve:face
}

export function drawSnow(render,v,lamp) {
  const c=render.ctx,w=c.canvas.width,s=v.scale
  const drawAt=x=>Math.round(v.originX+x*s)
  const groundAt=x=>Math.round(v.originY+hillY(x,v.knee)*s)
  const first=Math.floor(-v.originX/(s*strip))*strip
  for(let x=first;drawAt(x)<w;x+=strip) {
    const y=groundAt(x)-Math.round(pad*s)
    if(y>=480) continue
    const screenX=drawAt(x), len=drawAt(x+strip)-screenX
    c.drawImage(section(x,v.knee),screenX,y,len,Math.round(610*s))
    if(y+610*s<480) box(c,screenX,y+Math.round(610*s),len,480,'#4e69b4')
  }
  const left=drawAt(-width),right=drawAt(takeoff.width-width)
  const rampTop=v.originY-lipHeight*s
  const y=Math.round(rampTop-top*s)
  if(right>0 && left<w && y<480) {
    for(const dx of rampLightX) {
      const x=drawAt(dx)
      if(x>-20&&x<w+20) lamp(render,x,rampTop+(rampY(dx)-21)*s,s)
    }
    c.drawImage(takeoff,left,y,right-left,Math.round(takeoff.height*s))
  }
  if(v.airborne && v.ground<380) {
    const length=clamp(1-(v.ground-v.feet)/140)
    const span=Math.round(32*length)
    for(let i=-span;i<span;i++){
      const y=groundAt(v.runout+i/s)
      box(c,v.skierX+i,y-1,1,3,'#34549970')
    }
  }
}
