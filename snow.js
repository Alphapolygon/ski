import {surface} from './renderer.js'
import {box,clamp,line,mod,random,text,ink,gold,panel,star,disc} from './pixels.js'
import {rampY,hillY,lipHeight,sectionLength as strip} from './terrain.js'
import {lip,jumpStart} from './run.js'

const red='#e62948'
const width=lip+650, top=Math.ceil(185-rampY(-lip))
const rampLightX=[-174,-392,-610,-828,-994,-lip-148,-lip-366,-lip-584]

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

// Start gantry on the level deck. Bake the frame into the snow and draw
// only the hinged start wand separately as the skier leaves.
function startGate(c,x,y) {
  c.save()
  c.translate(Math.round(x),Math.round(y))
  for(let i=0;i<5;i++){
    line(c,33+i,-17,9+i,17,'#90b9ef')
    line(c,40+i,-17,16+i,17,red)
  }
  for(const side of [-1,1]) {
    const p=side*48
    // Striped uprights, steel feet and shadows on the snow.
    for(let i=0;i<10;i++) line(c,p-5+i,-13,p+14+i,2,'#acccf6')
    box(c,p-6,-109,13,97,ink)
    for(let i=-4;i<=4;i++) for(let j=0;j<83;j++) {
      const stripe=mod(j+i,18)<9
      box(c,p+i,-102+j,1,1,i>1?(stripe?'#ae1b46':'#98bfea'):(stripe?'#ff3656':'#fffbea'))
    }
    panel(c,p-9,-27,19,15,ink)
    box(c,p-7,-25,15,10,'#38528e')
    box(c,p-7,-25,15,3,'#9bcbff')
    for(const dx of [-4,4]) disc(c,p+dx,-18,1,'#ffeeae')
    box(c,p-1,-137,3,33,ink)
    box(c,p,-136,1,28,'#fff')
    for(let j=0;j<27;j++){
      const dy=Math.floor(2*Math.sin(j/6))
      box(c,p+2+j,-134+dy,1,14-Math.floor(j/2),side>0?'#ff2446':'#02b487')
      box(c,p+2+j,-134+dy,1,2,side>0?'#ff856b':'#58ffe1')
    }
    disc(c,p,-137,3,ink)
    disc(c,p,-137,2,gold)
  }
  panel(c,-61,-114,123,36,ink,5)
  panel(c,-58,-111,117,30,'#ae1249',3)
  panel(c,-58,-111,117,25,red,3)
  panel(c,-37,-108,75,25,ink,3)
  text(c,'START',0,-103,2,gold)
  for(const side of [-1,1]) {
    for(let i=0;i<4;i++) for(let j=0;j<4;j++)
      box(c,side*48-8+i*4,-104+j*4,4,4,(i+j)%2?ink:'#fffdf6')
    star(c,side*48,-79,3,gold)
  }
  panel(c,-62,-117,125,9,'#a9d8ff')
  panel(c,-61,-118,123,7,'#fffdf7')
  for(let i=-55;i<60;i+=11) {
    const depth=3+Math.round(2*Math.cos(i))
    box(c,i,-112,4,depth,'#fffdf7')
    box(c,i+1,-112+depth,2,2,'#bde6ff')
  }
  c.restore()
}

function startWand(c,x,y,open) {
  const angle=2.52+open*2.19
  const dx=Math.cos(angle),dy=Math.sin(angle)
  for(let i=33;i>=0;i--) disc(c,x+dx*i,y+dy*i,4,ink)
  for(let i=33;i>=0;i--) disc(c,x+dx*i,y+dy*i,2,i%12<6?red:'#fff')
  disc(c,x,y,6,ink)
  disc(c,x,y,4,gold)
  disc(c,x,y,2,'#71445f')
}

// Both sides of the track use the same oblique projection. The near
// edge is 17 pixels left and 21 down from the ski line, even at the lip.
const dx=17,dy=21,deep='#4e69b4'
function lane(c,x,back,front,center,marked) {
  box(c,x,back,1,front-back+1,'#f8faff')
  box(c,x,back,1,Math.round((front-back)*.21),'#d4e4ff')
  box(c,x,back,1,2,'#fffbea')
  box(c,x,front-3,1,4,'#fffbea')
  if(center!==null){
    box(c,x,center-3,1,1,'#b3d1fa')
    box(c,x,center+3,1,1,'#d6e5ff')
  }
  if(marked) {
    if(mod(x-dx,30)<15) box(c,x,back-1,1,3,red)
    if(mod(x+dx,30)<15) box(c,x,front-1,1,3,red)
  }
}

function bank(c,x,y,relief,variant=0) {
  const u=mod(x,strip),a=u*2*Math.PI/strip
  const streak=Math.round(Math.sin(2*a)*4+Math.sin(a)*6)
  const ridge=relief*Math.max(0,1-Math.abs(u-(variant?81:44))/38)
  const cut=relief*Math.max(0,1-Math.abs(u-(variant?39:83))/27)
  box(c,x,y,1,c.canvas.height,deep)
  box(c,x,y,1,133+streak+ridge*92+cut*45,'#5778c2')
  box(c,x,y,1,108+streak+cut*63+ridge*36,'#6489d0')
  if(ridge>.3) box(c,x,y+83+streak,1,(ridge-.3)*86,'#7199d9')
  box(c,x,y,1,96+streak,'#7695d9')
  box(c,x,y,1,57+streak,'#94b4ef')
  box(c,x,y,1,25+streak*.6,'#c9ddff')
  box(c,x,y,1,4,'#fffbea')
}

function landing(c,start,yAt,variant=0) {
  const front=x=>yAt(x+dx)+dy
  const back=x=>yAt(x-dx)-dy
  const relief=yAt(strip)===yAt(0)?.12:1
  for(let x=start;x<strip;x++){
    bank(c,x,front(x),relief,variant)
    lane(c,x,back(x),front(x),yAt(x),true)
  }
  powder(c,0,strip-14,x=>front(x)+8,489+variant,78)
  const x=67
  pole(c,x,back(x),!variant)
  line(c,x,back(x),x+23,yAt(x+23)-13,'#92a9dc',2)
  line(c,x,front(x)+3,x+28,front(x+28)+15,'#9fb5e3',2)
  if(!variant) for(let j=0;j<3;j++)
    line(c,x-10+j*3,yAt(x)+14,x+8+j*3,yAt(x)-11,'#6ab0ed',2)
}

// Project the colour change across the lane, with the centre of the seam
// at the same world coordinate used by the input handler.
function paintJumpZone(c,yAt,back,front) {
  const start=jumpStart-lip
  for(let x=start-dx;x<=dx;x++){
    const seam=yAt(start)-Math.round((x-start)*dy/dx)
    const far=Math.max(back(x),seam)
    const near=x<-dx?front(x):Math.round(-x*dy/dx)
    const depth=near-far+1
    box(c,x,far,1,depth,'#ffb419')
    box(c,x,far,1,Math.round(depth*.74),'#ffdc31')
    box(c,x,far,1,Math.min(3,depth),'#fff4a8')
    box(c,x,near-1,1,2,'#ff8124')
    if(x<=start+dx) box(c,x,seam,1,3,'#fffdf4')
    if(x>=-dx) box(c,x,near-2,1,3,'#fff4a8')
  }
  // White chevrons follow the bend and keep the boundary legible in motion.
  for(let x=start+11;x<-16;x+=23){
    for(const side of [-1,1]){
      const u=x+side*7,v=yAt(x)-side*9
      line(c,u,v+2,x+13,yAt(x+13)+2,'#e48a22',3)
      line(c,u,v,x+13,yAt(x+13),'#fffdf4',3)
    }
  }
}

// Bake the approach, end wall and first downhill section together. The
// lower edge of the wall is the start of the landing lane across its width.
function makeStart() {
  const c=surface(width+strip,top+lipHeight+370)
  c.translate(width,top)
  const yAt=x=>Math.round(rampY(x))
  const front=x=>yAt(x+dx)+dy
  const back=x=>yAt(x-dx)-dy
  landing(c,-dx,x=>lipHeight+Math.round(hillY(x)))
  for(let x=-width;x<=dx;x++){
    const wall=Math.round(-x*dy/dx)
    const edge=x<-dx?front(x):wall
    if(x<-dx){
      const f=clamp((x+dx+138)/138)
      const bottom=Math.round(edge+(lipHeight+dy-edge)*f*f*(3-2*f))
      bank(c,x,bottom,.15)
      const depth=bottom-edge
      box(c,x,edge,1,depth,'#92aeea')
      box(c,x,edge,1,depth*.6,'#bad0fc')
      box(c,x,edge,1,depth*.17,'#d6e8ff')
    } else {
      box(c,x,wall,1,lipHeight,'#5475bb')
      box(c,x,wall,1,lipHeight*.63,'#7595d9')
      box(c,x,wall,1,6,'#a8baf0')
      box(c,x,wall+lipHeight,1,3,'#9ab8ed')
    }
    lane(c,x,back(x),edge,x<-25?yAt(x):null,x>-198&&x<-dx)
    if(x>=-dx&&Math.abs(x)>10) box(c,x,wall-1,1,3,red)
  }
  paintJumpZone(c,yAt,back,front)
  powder(c,-width,-90,x=>front(x)+8,6,36)
  for(let x=-229;x>-width;x-=109) if(Math.abs(x+lip)>74) pole(c,x,back(x),false)
  startGate(c,-lip,yAt(-lip))
  return c.canvas
}

// Subsequent sections abut the first one. Each includes the neighboring
// grades in its edge calculation so there is no seam where the hill bends.
const pad=110
function makeSection(start,knee,variant=0) {
  const c=surface(strip,610)
  const yAt=x=>Math.round(pad+hillY(start+x,knee)-hillY(start,knee))
  landing(c,0,yAt,variant)
  return c.canvas
}
const start=makeStart()
const flat=makeSection(4*strip,2*strip)
const curve=makeSection(2*strip,2*strip)
const faces=[makeSection(2*strip,Infinity),makeSection(2*strip,Infinity,1)]
function section(x,knee) {
  if(x>knee) return flat
  return x===knee?curve:faces[(x/strip)%2]
}

export function drawSnow(render,v,lamp) {
  const c=render.ctx,s=v.scale,w=c.canvas.width
  const ox=Math.round(v.originX),oy=Math.round(v.originY)
  const left=-ox/s,right=(w-ox)/s,bottom=(480-oy)/s
  const showStart=left<strip&&bottom>-top-lipHeight
  if(showStart) for(const x of rampLightX){
    if(x>left-20&&x<right+20) lamp(render,ox+x*s,oy+(rampY(x-dx)-dy-lipHeight)*s,s)
  }
  // Snap shared boundaries once. Fractional canvas transforms can blend
  // adjacent tile edges with the sky even with nearest-neighbor sampling.
  const screenX=x=>Math.round(ox+x*s)
  const screenY=y=>Math.round(oy+y*s)
  function drawTile(tile,x,y) {
    const x0=screenX(x),y0=screenY(y)
    const span=screenX(x+tile.width)-x0,end=screenY(y+tile.height)
    c.drawImage(tile,x0,y0,span,end-y0)
    if(end<480) box(c,x0,end,span,480-end,deep)
  }
  if(showStart) {
    drawTile(start,-width,-top-lipHeight)
    if(-lip>left-65&&-lip<right+65) {
      c.save()
      c.translate(screenX(-lip),screenY(rampY(-lip)-lipHeight))
      c.scale(s,s)
      startWand(c,48,-34,v.gate)
      c.restore()
    }
  }
  const first=Math.max(strip,Math.floor(left/strip)*strip)
  for(let x=first;x<right;x+=strip) {
    const y=Math.round(hillY(x,v.knee))-pad
    if(y>=bottom) break
    drawTile(section(x,v.knee),x,y)
  }
  // Project the shadow onto the actual curve under the bindings. Keep
  // it on the snow during the rollout instead of dropping it at impact.
  if(v.runout>dx) {
    const near=clamp(1-(v.ground-v.feet)/172)
    const span=Math.round(29*near*Math.cos(v.slope)*s)
    for(let i=-span;i<span;i++){
      const x=v.runout+i/s
      const h=Math.round(5*near*Math.sqrt(1-(i/span)**2))
      const y=screenY(hillY(x,v.knee))
      box(c,v.skierX+i,y-h+2,1,2*h,'#506ab84a')
      if(h>=3) box(c,v.skierX+i,y+4-h,1,2*h-4,'#293c8959')
    }
  }
}
