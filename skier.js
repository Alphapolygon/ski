import {surface} from './renderer.js'
import {clamp,ink} from './pixels.js'
import {skins} from './skins.js'
import {landingSlope} from './run.js'
import {takeoffGrade} from './terrain.js'

const cell=96
const sprites=[
  'ski','pushL','pushR','tuck','launch','air','fall','dive',
  'flip','grab','split','cork','star','angel','comet',
  'brace','absorb','land','crash','cheer'
]
const shadow='#142155',yellow='#ffda28'
const tau=2*Math.PI

const turns={flip:-1,cork:1,star:-1,comet:1}
// Keep exact frame boundaries stable after accumulated simulation steps.
const sequenceFrame=fraction=>Math.min(7,Math.floor(8*fraction+1e-10))

export function skierPose(r,slope,t,flatDistance=0) {
  const loop=Math.floor(t*11)%8
  if(r.phase==='air') {
    if(r.brace!==null) {
      return {pose:'brace',frame:sequenceFrame((r.time-r.brace)/.22),angle:r.pitch}
    }
    // The scarf and skis respond to the wind. Only a manual press can
    // pitch the skis far enough to land.
    const fall=clamp(-r.speed/300)
    const angle=.17*fall-Math.atan(takeoffGrade)*clamp(1-r.time/.28)**2
    if(r.move) {
      const pose=r.move.pose??r.move.name.toLowerCase()
      const progress=r.age/r.move.time,frame=sequenceFrame(progress)
      // Interpolate around the hips between the eight drawn silhouettes.
      const spin=(turns[pose]??0)*tau*(progress-frame/8)
      return {pose,frame,angle,spin}
    }
    if(r.time<.32) return {pose:'launch',frame:sequenceFrame(r.time/.32),angle}
    return {pose:fall>.8?'dive':fall>.2?'fall':'air',frame:loop,angle}
  }
  if(r.phase==='finish') {
    if(r.landing==='crash') {
      const frame=sequenceFrame(r.time/.44)
      const pivot=[23,19,17,15,18,14,11,10][frame]
      return {pose:'crash',frame,angle:slope,pivot}
    }
    if(r.time<.32) return {pose:'absorb',frame:sequenceFrame(r.time/.32),angle:slope}
    if(slope>.01) return {pose:'land',frame:sequenceFrame(clamp(1-slope/landingSlope)),angle:slope}
    if(r.landing==='perfect'&&flatDistance>0) {
      return {pose:'cheer',frame:sequenceFrame(flatDistance/86),angle:slope}
    }
  }
  const stroke=(r.time-r.lastPush)/.18
  if(r.phase==='ski'&&!r.tucking&&stroke<1) {
    return {pose:r.pushes%2?'pushL':'pushR',frame:sequenceFrame(stroke),angle:slope}
  }
  return {pose:r.tucking?'tuck':'ski',frame:loop,angle:slope}
}

// Pose the joints in local space, with the hips as pivot. Rasterize each
// pose only once, including foreshortening, the scarf and ski markings.
function pose(stamp,name,i,index) {
  const {coat,light,shade,trim,scarf,ski:base,stripe}=skins[index]
  const elf=index===0, deer=index===2, moon=index===3
  const phase=i/7,a=i/8*tau, wave=Math.sin(a), reach=Math.sin(phase*Math.PI)
  const stride=name==='pushL'?-1:name==='pushR'?1:0
  let squat=0, angle=0, lean=4, kick=0, twist=1, open=0, grab=0
  let wind=0,spread=0,stagger=0
  switch(name) {
    case 'ski': squat=2+wave;lean=9;break
    case 'pushL': case 'pushR':
      squat=2+3*reach;lean=7+4*reach;break
    case 'tuck': squat=6+wave;lean=8;break
    case 'launch':
      squat=6*(1-phase)**2;lean=8-4*phase;open=.75*phase;kick=.2*phase
      wind=-.5*reach;break
    case 'air':
      open=.78+wave*.14;kick=.2+wave*.07;break
    case 'fall':
      lean=5+wave;squat=1;wind=.55;spread=1;stagger=2
      kick=.11+wave*.035;break
    case 'dive':
      lean=8+wave;squat=3+wave;wind=1;spread=.53;stagger=3
      kick=.025*(1+wave);break
    case 'flip': angle=-a;squat=7*reach;lean=9;break
    case 'grab': squat=8*reach; lean=5+reach*5; grab=reach; angle=-.28*reach;kick=.38*reach;break
    case 'split': kick=1.09*reach;open=reach;lean=2;break
    case 'cork': angle=a;twist=Math.cos(a);kick=.57*reach;open=.9*reach; squat=3*reach;break
    case 'star':
      angle=-a;open=1.2*reach;lean=1;kick=1.1*reach;break
    case 'angel':
      twist=Math.cos(a);angle=wave*.48;open=1.3*reach;kick=.65*reach;lean=-3*reach;break
    case 'comet':
      angle=a;twist=Math.cos(a/2)**2;grab=reach;squat=7*reach;kick=.42*reach;lean=11;break
    case 'brace':
      squat=3-phase;lean=8-12*phase;wind=1-phase;spread=.53+.47*phase
      stagger=3*(1-phase);break
    case 'absorb':
      // Flex deeply on impact and rebound with both boots still planted.
      squat=[2,6,9,10,9,7,5,4][i];lean=-4+5*reach;spread=1-.45*phase;break
    case 'land': squat=4-2*phase;lean=-4+13*phase;spread=.55*(1-phase);break
    case 'cheer':
      squat=[2,4,3,1,0,1,2,0][i];lean=9-10*Math.min(1,phase*1.6);break
    case 'crash':
      angle=[-.5,.2,1.05,1.74,2,1.7,1.53,1.6][i]
      squat=[1,6,6,5,4,2,2,1][i]
      lean=2+5*reach;open=.9;wind=reach;kick=.14*reach;break
  }
  const grounded=stride!==0||name==='ski'||name==='tuck'||name==='land'||name==='cheer'
  const offset=grounded||spread||name==='launch'?squat:0
  const cos=Math.cos(angle),sin=Math.sin(angle)
  function pt(x,y) {
    return [Math.round(48+x*cos-y*sin),Math.round(48+offset+x*sin+y*cos)]
  }
  function dot(x,y,r,col) {stamp(...pt(x,y),r,col)}
  function part(x,y,u,v,r,col) {
    const [x0,y0]=pt(x,y),[x1,y1]=pt(u,v)
    const n=Math.max(Math.abs(x0-x1),Math.abs(y0-y1),1)
    for(let j=0;j<=n;j++) stamp(x0+(x1-x0)*j/n,y0+(y1-y0)*j/n,r,col)
  }
  const neck=lean*twist, top=-13+Math.abs(lean)*.42
  function arm(side) {
    const s=side*twist
    let ex=neck+s*(6+open*4)-5, ey=top+6-open*7
    let hx=ex+5+s*2+open*s*3, hy=ey+4-open*9
    if(side<0 && grab) { hx=-13*grab;hy=12*grab }
    if(grounded) { hx=-9+s*5;hy=3+wave }
    if(spread) {
      // The leading hand opens towards the landing, the trailing hand
      // streams behind the shoulder. Keep the two silhouettes distinct.
      ex=neck+s*9*spread-3-5*wind
      ey=top+4-s*2-6*wind+wave
      hx=ex+7*s*spread+2-4*wind
      hy=ey-3*s-6*wind+wave
    }
    if(name==='crash') {
      ex=neck+s*8;ey=top-6
      hx=ex+4*s;hy=ey-7
    }
    if(name==='cheer') {
      const lift=[0,.12,.43,.8,1,.87,.79,1][i]
      ex=neck+s*(6+5*lift)-5*(1-lift)
      ey=top+6-13*lift
      hx=(-9+s*5)*(1-lift)+s*(17+4*reach)*lift
      hy=3-32*lift
    }
    if(stride) {
      // Drive the opposite arm forward as the weighted ski pushes back.
      const swing=side*stride*reach
      ex=neck-8+9*swing
      ey=top+5+3*swing
      hx=neck-11+19*swing
      hy=top+9-6*reach-2*swing
    }
    for(const [size,col] of [[4,ink],[3,side===1?shade:coat],[2,side===1?coat:light]]){
      part(neck,top,ex,ey,size,col)
      part(ex,ey,hx,hy,size,col)
    }
    dot(hx,hy,4,ink)
    dot(hx,hy,3,elf?trim:shadow)
    dot(hx,hy-2,1,'#e1fcff')
  }
  function leg(side) {
    const s=side*twist
    const trail=side===stride?reach:0
    const drive=side===-stride?reach:0
    const kx=5*twist+s*(2+kick*6)+4*drive-10*trail+squat*.38,ky=7-squat*.82-kick*5
    const bx=3*s+side*kick*14+6*drive-14*trail
    const by=15-squat-kick*10-6*trail-(side===1?stagger:0)
    const tilt=name==='crash'?-angle+(.32+.26*side)*reach+.17*side:-side*kick*.85+.17*trail
    function ski(from,to,width,col,dy=0) {
      const skiX=t=>bx+t*Math.cos(tilt)*(.36+.64*Math.abs(twist))
      const skiY=t=>by+5+Math.sin(tilt)*t+dy
      part(skiX(from),skiY(from),skiX(to),skiY(to),width,col)
    }
    ski(-26,29,2,ink)
    ski(28,31,2,ink,-1)
    ski(-26,29,1,base)
    ski(28,31,1,stripe,-1)
    for(const j of [-23,-15,-7,8,16,24]) ski(j,j+2,1,stripe)
    for(const [r,col] of [[5,ink],[4,side<0?coat:shade],[2,shade]]) {
      part(0,0,kx,ky,r,col)
      part(kx,ky,bx,by-1,r-1,col)
    }
    part(bx,by,bx+4*twist,by+1,3,ink)
    part(bx,by,bx+4*twist,by+1,2,'#b3c9f9')
    dot(bx,by-1,1,'#ffffff')
  }
  leg(1)
  arm(1)
  part(0,0,neck,top,7,ink)
  part(0,0,neck,top,6,coat)
  part(1,-2,neck,top-1,4,light)
  part(-3,-2,5,-2,1,ink)
  dot(4,-2,1,yellow)
  leg(-1)
  const tx=neck-16-wind*2,ty=top-1+wave*3-wind*11
  const endY=ty-3+Math.cos(a)*2-wind*5
  for(const [r,col] of [[3,ink],[2,scarf]]) {
    part(neck,top,tx,ty,r,col)
    part(tx,ty,tx-7,endY,r,col)
  }
  dot(tx-6,endY-1,1,'#fffada')
  arm(-1)
  const head=neck+1, y=top-7
  dot(head,y,9,ink)
  dot(head,y-1,8,deer?light:shadow)
  // Use the head's own coordinates so hats turn with flips and corks.
  if(deer) {
    for(const s of [-1,1]) {
      for(const [r,col] of [[2,ink],[1,'#975032']]) {
        part(head+s*4,y-7,head+s*8,y-15,r,col)
        part(head+s*7,y-12,head+s*11,y-14,r,col)
        part(head+s*6,y-11,head+s*4,y-15,r,col)
      }
      part(head+s*7,y-4,head+s*12,y-6,3,ink)
      part(head+s*7,y-4,head+s*12,y-6,2,trim)
    }
    dot(head+3*twist,y-6,4,ink)
    dot(head+3*twist,y-6,3,'#ff1a34')
    dot(head+4*twist,y-7,1,'#ffbaab')
  } else {
    const tip=head-17, end=y-9+wave*2
    for(const [r,col] of [[1,ink],[0,coat]]) {
      for(let j=0;j<=15;j++) {
        const k=j/15
        dot(head-17*k,y-7-6*Math.sin(k*Math.PI)+k*(end-y+7),Math.round(7-6*k)+r,col)
      }
    }
    part(head-2,y-13,head+2,y-11,1,light)
    part(head-8,y-5,head+7,y-5,3,ink)
    part(head-8,y-5,head+7,y-5,2,trim)
    dot(tip,end,4,ink)
    dot(tip,end,3,elf||moon?yellow:'#ffffff')
    dot(tip+1,end-1,1,'#ffffff')
    if(moon) {
      part(tip-4,end,tip+4,end,0,yellow)
      part(tip,end-4,tip,end+4,0,yellow)
    }
    if(elf) {
      part(head-7*twist,y+2,head-13*twist,y-2,3,ink)
      part(head-7*twist,y+2,head-13*twist,y-2,2,'#ffae79')
    } else if(twist>-.6) {
      dot(head+2*twist,y+5,8,ink)
      dot(head+2*twist,y+5,7,'#c7c9fa')
      dot(head+3*twist,y+7,5,'#ffffff')
      dot(head+8*twist,y+6,3,'#ffffff')
    }
  }
  if(twist>-.6) {
    part(head,y+1,head+6*twist,y+1,5,ink)
    part(head,y+1,head+6*twist,y+1,4,moon?'#ff8b16':'#087cef')
    part(head,y,head+6*twist,y,3,moon?yellow:'#16eaff')
    part(head+4*twist,y-2,head+twist,y+1,1,'#ffffff')
  }
}
// Rasterize into a single RGBA buffer. Sending every dot and span to
// the canvas separately makes skin changes expensive on mobile.
function makeAtlas(index) {
  const width=8*cell
  const c=surface(width,cell*sprites.length)
  const image=c.createImageData(width,c.canvas.height)
  const pixels=new Uint32Array(image.data.buffer)
  const palette=new Map()
  let origin=0
  function stamp(x,y,r,hex) {
    let color=palette.get(hex)
    if(color===undefined) {
      const rgb=parseInt(hex.slice(1),16)
      const bytes=Uint8Array.of(rgb>>16,rgb>>8,rgb,255)
      color=new Uint32Array(bytes.buffer)[0]
      palette.set(hex,color)
    }
    x=Math.round(x)
    y=Math.round(y)
    for(let dy=-r;dy<=r;dy++) {
      if(y+dy<0||y+dy>=cell) continue
      const half=Math.round(Math.sqrt(r*r-dy*dy))
      const start=origin+(y+dy)*width
      pixels.fill(color,start+Math.max(0,x-half),start+Math.min(cell,x+half+1))
    }
  }
  sprites.forEach((name,row)=>{
    for(let i=0;i<8;i++){
      origin=(row*width+i)*cell
      pose(stamp,name,i,index)
    }
  })
  c.putImageData(image,0,0)
  return c.canvas
}
export function spriteSheet(index) {
  const atlas=makeAtlas(index)
  return (ctx,name,frame,x,y,angle=0)=>{
    ctx.save()
    ctx.translate(Math.round(x),Math.round(y))
    if(angle) ctx.rotate(angle)
    ctx.drawImage(atlas,(frame%8)*cell,sprites.indexOf(name)*cell,cell,cell,-48,-48,96,96)
    ctx.restore()
  }
}
