import {box,panel,text,star,ink,ice,gold,line,mod,random,logo} from './pixels.js'
import {gift} from './holiday.js'
import {skins,available} from './skins.js'

const mark=logo()
const rand=random(56)
const flecks=Array.from({length:450},()=>[rand(),rand(),rand()])
export function snow(c,t,altitude=0) {
  const w=c.canvas.width
  for(let i=0;i<Math.min(450,w*.38);i++){
    const [x,y,z]=flecks[i]
    const size=z>.83?2:1
    const px=mod(w*x-t*(6+z*13)+4*Math.sin(y*100+t)-altitude*.45,w)
    const py=mod(480*y+t*(10+z*19),480)+altitude*(1+z)
    box(c,px,py,size,size,z>.6?'#ffffffdd':'#b0d7ff9a')
  }
}
export function trophy(c,x,y) {
  panel(c,x,y,17,9,'#ff912a',2)
  box(c,x+2,y+2,13,5,ink)
  box(c,x+7,y+9,3,6,gold)
  panel(c,x+3,y-1,11,12,'#ffab21',2)
  box(c,x+4,y,8,7,gold)
  box(c,x+5,y,2,5,'#fffcc0')
  box(c,x+4,y+14,9,2,'#ffae22')
  box(c,x+3,y+15,11,2,gold)
}
export function audioIcon(c,x,y,muted) {
  panel(c,x-15,y-15,30,31,ink)
  panel(c,x-13,y-13,26,26,'#778ad1')
  panel(c,x-12,y-12,24,24,'#1c255d')
  box(c,x-9,y-3,5,7,'white')
  for(let i=0;i<5;i++) box(c,x-6+i,y-3-i,1,7+i*2,'white')
  if(muted) {
    line(c,x+2,y-3,x+8,y+3,'#ff5b73',2)
    line(c,x+2,y+3,x+8,y-3,'#ff5b73',2)
  } else for(const i of [0,4]) {
    const dy=2+i*.75
    box(c,x+3+i,y-dy,2,dy*2+1,ice)
    for(const s of [-1,1]) box(c,x+1+i,y+s*(dy+1),2,2,ice)
  }
}
export function button(c,cx,cy,w,h,label,style='blue',icon='',down=false,size=2) {
  const x=Math.round(cx-w/2),y=Math.round(cy-h/2)+(down?2:0)
  const colors={
    yellow:['#ff7821','#fffcb1','#ffdc31','#ffb419',ink],
    red:['#840c39','#ffbd9b','#ee2540','#ca1232','white'],
    green:['#044049','#a3ffdb','#049967','#037355','white'],
    blue:['#111141','#83c5ff','#344185','#252962','#ffffff'],
    pink:['#8c1253','#ffbbcc','#ff5475','#e93766','#ffffff'],
    teal:['#036895','#a5ffff','#40f5eb','#18ceef',ink]
  }[style]
  panel(c,x-3,y-3,w+6,h+9,ink,6)
  panel(c,x,y,w,h+3,colors[0],4)
  panel(c,x,y,w,h-1,colors[1],4)
  panel(c,x+2,y+3,w-4,h-6,colors[2],2)
  box(c,x+2,y+Math.floor(h*.55),w-4,Math.floor(h*.45)-4,colors[3])
  box(c,x+5,y+2,8,2,'#ffffffaa')
  const ty=y+Math.floor((h-7*size)/2)-1
  const gap=icon?12:0
  text(c,label,cx+gap,ty,size,colors[4],'center',colors[4]!==ink)
  const ix=Math.floor(cx+gap-label.length*(6*size+(size>=2?1:0))/2)-22
  if(icon==='play') for(let i=0;i<7;i++) box(c,ix+2*i,ty+i+3,2,15-i*2,ink)
  if(icon==='gift') gift(c,ix+8,ty+7,'#05ac7c')
  if(icon==='cup') trophy(c,ix,ty)
  if(icon==='pad'){
    panel(c,ix-1,ty+1,18,11,'white',2)
    box(c,ix+4,ty+10,7,3,colors[2])
    box(c,ix+1,ty+5,6,2,ink)
    box(c,ix+3,ty+3,2,6,ink)
    box(c,ix+10,ty+6,2,2,'#ec2666')
    box(c,ix+13,ty+4,2,2,'#2537a1')
  }
}
function portrait(c,hero,index,m,y,size) {
  c.drawImage(hero,index%2*400,Math.floor(index/2)*268,400,268,
    m-Math.round(size/2),Math.round(y),size,Math.round(size*.67))
}
export function title(render,t,hero,best,skin) {
  const c=render.ctx,w=c.canvas.width,m=Math.round(w/2)
  const scale=Math.min(.94,(w-5)/276)
  const width=Math.round(276*scale),height=Math.round(132*scale)
  const top=Math.max(39,146-height)
  const yy=Math.round(180+Math.sin(t*2.7)*3)
  const size=Math.round(Math.min(w*.8,185))
  const left=m-Math.round(size/2)
  // Powder ribbon trailing the tips.
  for(let i=0;i<420;i++){
    const [x,y,z]=flecks[i]
    const k=mod(x+t*.6,1)
    const px=left+size*.36-k*size*1.35
    const py=yy+size*.62+size*(k*k*.64+k*.06+(y-.5)*k*.43)
    box(c,px,py,1+z*3,1+z*2,i%3===0?'#84eaff':'#ffffffcf')
  }
  portrait(c,hero,skin,m,yy,size)
  c.drawImage(mark,m-Math.round(width/2),top,width,height)
  const y=top+height-5
  for(let i=0;i<12;i++){
    const inset=3-Math.floor(Math.abs(5-i)/2)
    box(c,m-64+inset,y+5+i,128-2*inset,1,'#a71139')
  }
  panel(c,m-54,y-1,108,19,ink)
  panel(c,m-52,y,104,15,'#ed1f38')
  box(c,m-49,y,98,1,'#ffb96a')
  text(c,'CHRISTMAS',m,y+4,1,'#fffada')
  for(const s of [-1,1]) star(c,m+s*39,y+7,4,gold)
  for(const [x,y] of [[-94,17],[95,43],[-74,104],[33,73]]) {
    const xx=m+Math.round(x*scale),sy=top+Math.floor(y*scale)
    const r=Math.round(3+2*Math.sin(t*3+x))
    star(c,xx,sy,r)
    render.light(xx,sy,19+r*4,.28,.31,.38)
  }
  panel(c,10,10,86,30,ink,4)
  panel(c,12,12,82,26,'#1c2459',3)
  trophy(c,17,17)
  text(c,'BEST',41,16,1,gold,'left')
  text(c,String(best).padStart(6,'0'),41,26,1,'#ffffff','left')
  button(c,m,321,164,36,'PLAY','yellow','play',false,3)
  button(c,m,365,164,29,'SCORES','blue','cup')
  button(c,m,405,164,29,'SKINS','red','gift')
  button(c,m,445,164,29,'CONTROLS','green','pad')
}
export function wardrobe(c,t,hero,best,skin,preview) {
  const m=c.canvas.width/2,{name,goal}=skins[preview]
  const unlocked=available(preview,best)
  sheet(c,'SKINS')
  text(c,name,m,129,2)
  portrait(c,hero,preview,m,155+Math.sin(t*2.7)*2,135)
  for(const s of [-1,1]) {
    const x=m+78*s
    button(c,x,199,28,34,'','green')
    for(let i=0;i<6;i++) box(c,x+s*(4-i*2),198-i,2,1+i*2,'#fff')
  }
  skins.forEach((s,i)=>{
    const x=m-18+i*12
    if(i===preview) star(c,x,256,4,gold)
    else box(c,x-2,254,5,5,best>=s.goal?ice:'#495081')
  })
  if(unlocked) {
    text(c,preview===skin?'EQUIPPED':'UNLOCKED',m,274,1,ice)
    button(c,m,314,148,32,preview===skin?'PLAY':'EQUIP','yellow')
  } else {
    text(c,'BEST SCORE TO UNLOCK',m,274,1,ice)
    text(c,best+' / '+goal,m,294,2,gold)
    panel(c,m-73,319,146,9,'#35487d',2)
    box(c,m-71,321,142*best/goal,5,'#38e6a1')
  }
  button(c,m,366,148,32,'BACK','green')
}
export function sheet(c,heading) {
  const m=Math.round(c.canvas.width/2)
  panel(c,m-109,66,218,347,ink,8)
  panel(c,m-106,69,212,340,'#7fcbff',6)
  panel(c,m-104,71,208,336,'#242a6b',5)
  panel(c,m-100,75,200,328,'#10143f',4)
  text(c,heading,m,93,2,gold)
  box(c,m-80,118,160,1,'#4863a2')
}
export function guide(c,touch) {
  sheet(c,'HOW TO PLAY')
  const m=Math.round(c.canvas.width/2)
  const rows=[
    ['1  TAKEOFF',touch?'TAP SKATE FAST FOR SPEED.':'TAP SKATE OR SPACE FAST.', 'HOLD TO TUCK.', 'RELEASE ON GOLD TO JUMP.'],
    ['2  TRICKS',touch?'TAP A TRICK IN THE AIR.':'PRESS A S D F IN THE AIR.','NEW MOVES EXTEND YOUR CLIMB.','NO LIFT WHILE FALLING.'],
    ['3  LANDING',touch?'TAP LAND TO PITCH FORWARD.':'TAP LAND OR PRESS SPACE.','MATCH THE SLOPE AT CONTACT.','A CRASH LOSES ALL POINTS.']
  ]
  rows.forEach(([label,...body],i)=>{
    const y=[130,201,272][i]
    text(c,label,m,y,2,ice)
    body.forEach((s,j)=>text(c,s,m,y+23+13*j))
  })
  button(c,m,364,151,35,'BACK')
}
