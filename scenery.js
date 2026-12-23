import {surface} from './renderer.js'
import {christmasTrees} from './holiday.js'
import {box,disc,line,star,clamp,random,mod} from './pixels.js'

function moon(r,earth=false) {
  const a=surface(2*r+1,2*r+1), rand=random(72)
  const spots=Array.from({length:42},()=>[rand()*2-1,rand()*2-1,.02+rand()**3*.19])
  const shades=earth?['#8dfff9','#55edff','#419afa','#285cce','#1e339c','#191e65']:
    ['#fff4cf','#ffe2b7','#ffcaa8','#f3a5ae','#c07eb2','#9965b4']
  for(let y=-r;y<=r;y++) for(let x=-r;x<=r;x++){
    const u=x/r,v=y/r,d=u*u+v*v
    if(d>1) continue
    const z=Math.sqrt(1-d)
    let k=Math.floor(clamp((.55+.45*v-.36*u-.42*z)*5,0,5))
    if(earth) {
      if(Math.sin(u*11+v*5)+Math.cos(v*18-z*6)+Math.sin(u*5+v*37)>1.35) k=Math.max(0,k-2)
      if(Math.sin(v*56+Math.sin(7*u)*2)+Math.sin(5*v+6*u)>1.3) {
        box(a,x+r,y+r,1,1,'#aff7ff')
        continue
      }
    } else for(const [cx,cy,s] of spots) {
      const t=((u-cx)**2+(v-cy)**2)/s**2
      if(t<1.1) { k+=t>.76?-1:1;break }
    }
    box(a,x+r,y+r,1,1,d>.92?(earth?'#83fdff':'#fffad9'):shades[clamp(k,0,5)])
  }
  return a.canvas
}
function fir(c,x,y,h,rand,near) {
  const cols=near?['#080c30','#142362','#2d4d9d','#678ade','#b6ddff']:['#101542','#222966','#454e97','#767ed3','#9fa2e9']
  const dir=x<c.canvas.width/2?1:-1
  box(c,x-1,y-h,3,h,cols[0])
  for(let a=2;a<h*.94;a+=1+Math.ceil(rand()*h/17)) {
    const w=(.14+rand()*.1)*a+1
    for(const side of [-1,1]){
      const len=w*(.6+rand()*.55)
      for(let i=len;i>=0;i--) {
        const yy=y-h+a+i*.7+rand()*2
        const thick=(len-i)*.56+2
        box(c,x+side*i,yy,2,thick,cols[0])
        box(c,x+side*i,yy-1,2,thick*.35,cols[1])
        if(i>len*.25) {
          box(c,x+side*i,yy-2,2,2,cols[2])
          if(side===dir || rand()>.7) box(c,x+side*i,yy-3,2,1,cols[side===dir?4:3])
        }
      }
    }
  }
}
function forest(w,near) {
  const c=surface(w,206), rand=random(near?5:91)
  const floor=x=>192-(near?45:75)*Math.abs(x/w*2-1)**1.4+Math.sin(x*.04)*3
  for(let x=0;x<w;x++){
    const y=floor(x)
    box(c,x,y,1,210-y,near?'#080c30':'#101542')
  }
  for(let x=-10;x<w+10;x+=near?16:6) {
    const h=(near?20:13)+rand()*28+Math.abs(x/w*2-1)**3*rand()*95
    fir(c,x,floor(x)+6,h,rand,near)
  }
  return c.canvas
}
function stars(w,h,seed) {
  const c=surface(w,h),rand=random(seed)
  for(let i=0;i<w*h/450;i++) {
    const x=rand()*w,y=rand()*h
    const col=['#7b84f5','#c6ebff','#ffffff','#ffc4f4'][i%4]
    if(rand()>.944) star(c,x,y,rand()>.75?3:1,col)
    else box(c,x,y,1,1,col)
  }
  return c.canvas
}
function fog(w,h) {
  const c=surface(w,h),rand=random(199)
  for(let i=0;i<34;i++){
    const x=rand()*w,y=rand()*h
    for(let j=0;j<75;j++){
      const u=x+rand()*140-70
      box(c,u,y+Math.sin(u*.023)*17+rand()*25,rand()*35,rand()*4,i%2?'#4143ea17':'#d357df0f')
    }
  }
  return c.canvas
}
function aurora() {
  const c=surface(640,265),rand=random(108)
  for(let k=0;k<2;k++){
    const color=k?'#45ffd3':'#9358ff'
    const g=c.createLinearGradient(0,0,0,120)
    g.addColorStop(0,color+'00')
    g.addColorStop(.8,color+'70')
    g.addColorStop(1,color+'00')
    for(let x=0;x<640;x+=2) {
      const a=x*Math.PI/320+k*3
      const y=68+34*Math.sin(2*a)+21*Math.sin(3*a+Math.sin(7*a))+.7*Math.sin(x)
      c.globalAlpha=.42+rand()*.56
      c.setTransform(1,0,0,1,x,Math.round(y))
      box(c,0,0,2,120,g)
      if(rand()>.74) box(c,0,94,2,2,color+'80')
    }
  }
  return c.canvas
}
export function scenery(image) {
  const luna=moon(112), earth=moon(75,true),lights=aurora()
  const far=stars(640,512,1),near=stars(560,500,2),nebula=fog(600,680)
  const trees=forest(600,false),pines=forest(610,true)
  let ridge
  function repeat(c,s,x,y,vertical=false) {
    for(let i=Math.round(mod(x,s.width))-s.width;i<c.canvas.width;i+=s.width) {
      if(vertical) for(let j=Math.round(mod(y,s.height))-s.height;j<480;j+=s.height)
        c.drawImage(s,i,j)
      else c.drawImage(s,i,Math.round(y))
    }
  }
  return function world(render,t,alt,travel,title,rise=0) {
    const c=render.ctx, w=c.canvas.width,m=w/2
    // The distant skyline travels less than the course, keeping the
    // valley in view behind the flags during the final approach.
    const valley=alt*.11+rise*.32
    const pan=title?0:Math.round(148*clamp(1-valley/430))
    const up=Math.round(valley*.74)-pan
    if(!ridge||ridge.width!==w) {
      const h=clamp(w*.48,352,404), rw=Math.max(w,Math.min(2*h,w*1.17))
      const a=surface(w,480)
      // Extend the mountain artwork with a fixed, opaque strip of night sky.
      const horizon=Math.round(480-h)
      const sky=a.createLinearGradient(0,0,0,horizon)
      sky.addColorStop(0,'#060524')
      sky.addColorStop(1,'#070262')
      box(a,0,0,w,horizon,sky)
      a.drawImage(image,Math.round((w-rw)/2),horizon,rw,480-horizon)
      ridge=a.canvas
    }
    box(c,0,0,w,480,'#060524')
    if(up<480) c.drawImage(ridge,0,up)
    repeat(c,nebula,-travel*.03,alt*.19,true)
    repeat(c,far,-travel*.025,alt*.11,true)
    // The aurora and nearby stars occupy a band above the treeline.
    const band=Math.round(rise*.81)
    if(band<780) repeat(c,lights,-travel*.1,band-265)
    for(let y=band-near.height;y>-near.height;y-=near.height) repeat(c,near,-travel*.15,y)
    const mx=Math.round(m+Math.min(w*.295,246)-clamp(rise/1100)*Math.min(w*.12,92))
    const my=Math.round((w<410?184:107)-pan*.32)
    const r=Math.round(clamp(w*.061,21,41)+clamp((rise-380)/740)*82)
    render.light(mx,my,r*9,.12,.08,.13)
    c.drawImage(luna,mx-r,my-r,r*2,r*2)
    // Earth clears the left edge on the way back into the valley.
    const size=Math.round(clamp(168-(alt-310)*.11,70,168))
    const x=Math.round(m-Math.min(w*.328,260)-Math.max(0,870-rise)*(.36+w*.00065))
    const y=Math.round(234+(alt-920)*.06)
    if(x+size*1.5>0) {
      c.drawImage(earth,x-Math.floor(size/2),y,size,size)
      render.light(x,y+size/2,size*3,.03,.13,.23)
    }
    for(let i=0;i<3;i++){
      const k=mod(t*.15+i*.39+.06,1)
      if(k>.31) continue
      const x=Math.floor(w*(i*.31+.23-k*.8)),y=Math.floor(23+i*59+k*290)
      for(let j=0;j<24;j++) {
        c.globalAlpha=(1-j/24)*(1-k/.32)
        box(c,x+j,y-j*.5,2,1,'#a4f6ff')
      }
      star(c,x,y,2)
      c.globalAlpha=1
    }
    if(268+valley*1.24-pan<480) {
      const base=296+valley*1.78-pan
      repeat(c,trees,m-300-travel*.23,268+valley*1.24-pan)
      repeat(c,pines,m-305-travel*.55,base)
      if(title) christmasTrees(render,t)
      else if(base+205<480) box(c,0,base+205,w,480,'#080c30')
    }
    if(title) {
      // Snow banks at the very front of the valley.
      for(let x=0;x<w;x++) {
        const y=477-65*Math.abs(x/m-1)**1.7+Math.sin(x*.027)*4+Math.sin(x*.065)*2
        box(c,x,y,1,60,'#a5cbff')
        box(c,x,y+3,1,60,'#5871c3')
        box(c,x,y+9+4*Math.sin(x*.037),1,60,'#293a8a')
        box(c,x,y+19+6*Math.cos(x*.05),1,60,'#121954')
      }
    }
  }
}

