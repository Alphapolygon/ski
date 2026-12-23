import {surface} from './renderer.js'
import {disc,ink} from './pixels.js'
import {skins} from './skins.js'

const cell=96, sprites=['ski','pushL','pushR','tuck','air','flip','grab','split','cork','star','angel','comet','land','crash']
const shadow='#142155',yellow='#ffda28'
const tau=2*Math.PI

// Pose the joints in local space, with the hips as pivot. Rasterize each
// pose only once, including foreshortening, the scarf and ski markings.
function pose(c,name,i,index) {
  const {coat,light,shade,trim,scarf,ski:base,stripe}=skins[index]
  const elf=index===0, deer=index===2, moon=index===3
  const a=i/8*tau, wave=Math.sin(a), reach=Math.sin(i/7*Math.PI)
  const stride=name==='pushL'?-1:name==='pushR'?1:0
  let squat=0, angle=0, lean=4, kick=0, twist=1, open=0, grab=0
  switch(name) {
    case 'ski': squat=2+wave;lean=9;break
    case 'pushL': case 'pushR':
      squat=2+3*reach;lean=7+4*reach;break
    case 'tuck': squat=6+wave;lean=8;break
    case 'air': open=.65+wave*.16; kick=.22+wave*.07;break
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
    case 'land': squat=5+wave;lean=1;break
    case 'crash': angle=-1.42;open=1;kick=.42;lean=6+wave;break
  }
  const grounded=stride!==0||['land','ski','tuck'].includes(name)
  const offset=grounded?squat:0
  function pt(x,y) {
    return [Math.round(48+x*Math.cos(angle)-y*Math.sin(angle)),Math.round(48+offset+x*Math.sin(angle)+y*Math.cos(angle))]
  }
  function dot(x,y,r,col) {disc(c,...pt(x,y),r,col)}
  function part(x,y,u,v,r,col) {
    const [x0,y0]=pt(x,y),[x1,y1]=pt(u,v)
    const n=Math.max(Math.abs(x0-x1),Math.abs(y0-y1),1)
    for(let j=0;j<=n;j++) disc(c,x0+(x1-x0)*j/n,y0+(y1-y0)*j/n,r,col)
  }
  const neck=lean*twist, top=-13+lean*.42
  function arm(side) {
    const s=side*twist
    let ex=neck+s*(6+open*4)-5, ey=top+6-open*7
    let hx=ex+5+s*2+open*s*3, hy=ey+4-open*9
    if(side<0 && grab) { hx=-13*grab;hy=12*grab }
    if(grounded) { hx=-9+s*5;hy=3+wave }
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
    const kx=5*twist+s*(2+kick*6)+4*drive-10*trail,ky=7-squat*.82-kick*5
    const bx=3*s+side*kick*14+6*drive-14*trail, by=15-squat-kick*10-6*trail
    const tilt=-side*kick*.85+.17*trail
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
    dot(bx,by-1,1,'white')
  }
  leg(1)
  arm(1)
  part(0,0,neck,top,7,ink)
  part(0,0,neck,top,6,coat)
  part(1,-2,neck,top-1,4,light)
  part(-3,-2,5,-2,1,ink)
  dot(4,-2,1,yellow)
  leg(-1)
  const tx=neck-16,ty=top-1+wave*3
  for(const [r,col] of [[3,ink],[2,scarf]]) {
    part(neck,top,tx,ty,r,col)
    part(tx,ty,tx-7,ty-3+Math.cos(a)*2,r,col)
  }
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
    dot(tip,end,3,elf||moon?yellow:'#fff')
    dot(tip+1,end-1,1,'#fff')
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
      dot(head+3*twist,y+7,5,'#fff')
      dot(head+8*twist,y+6,3,'#fff')
    }
  }
  if(twist>-.6) {
    part(head,y+1,head+6*twist,y+1,5,ink)
    part(head,y+1,head+6*twist,y+1,4,moon?'#ff8b16':'#087cef')
    part(head,y,head+6*twist,y,3,moon?yellow:'#16eaff')
    part(head+4*twist,y-2,head+twist,y+1,1,'#fff')
  }
}
export function spriteSheet(index) {
  const c=surface(8*cell,cell*sprites.length)
  sprites.forEach((name,row)=>{
    for(let i=0;i<8;i++){
      c.save()
      c.translate(i*cell,row*cell)
      pose(c,name,i,index)
      c.restore()
    }
  })
  return (ctx,name,frame,x,y,angle=0)=>{
    ctx.save()
    ctx.translate(Math.round(x),Math.round(y))
    if(angle) ctx.rotate(angle)
    ctx.drawImage(c.canvas,(frame%8)*cell,sprites.indexOf(name)*cell,cell,cell,-48,-48,96,96)
    ctx.restore()
  }
}
