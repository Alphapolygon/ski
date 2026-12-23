import {surface} from './renderer.js'
import {box,disc,line,star,ink,gold,random} from './pixels.js'
import {holidayFir} from './holiday.js'
import {hillY,sectionLength} from './terrain.js'

const snow='#f4fdff',timber='#48203b'
const lights=['#ff3857','#ffe850','#31ffd1','#ffa74a']

function windowPane(c,x,y,w,h) {
  box(c,x-2,y-2,w+4,h+5,ink)
  box(c,x,y,w,h,'#f77b27')
  box(c,x+1,y+2,w-2,h-2,'#ffd44e')
  box(c,x+1,y+h/2,w-2,h/2,'#fff5b0')
  box(c,x+w/2-1,y,2,h,timber)
  box(c,x,y+h*.4,w,2,timber)
  box(c,x-4,y+h+1,w+8,3,'#7b84ba')
  box(c,x-3,y+h,w+6,2,snow)
}

function chalet() {
  const c=surface(360,164),rand=random(54)
  holidayFir(c,48,158,109)
  holidayFir(c,294,154,125,1)
  // Timber gable, side wing and the snow-covered chimney.
  box(c,65,84,190,80,ink)
  box(c,68,85,134,79,'#a64636')
  box(c,202,85,50,79,'#65263a')
  box(c,135,20,50,62,'#6680bf')
  box(c,135,16,50,7,'#c6ebff')
  box(c,135,15,50,3,snow)
  box(c,135,33,50,3,'#96b7eb')
  box(c,212,15,16,48,ink)
  box(c,214,17,12,43,'#a84936')
  for(let i=0;i<6;i++) box(c,214,20+6*i,12,1,timber)
  box(c,209,14,22,6,timber)
  box(c,208,12,24,5,snow)
  for(let x=0;x<84;x++) {
    const top=21+x*.75
    box(c,183+x,top,1,92-top,'#6680bf')
    box(c,183+x,top-5,1,7,'#c6ebff')
    box(c,183+x,top-6,1,3,snow)
    if(x<68)box(c,183+x,top+12,1,3,'#96b7eb')
  }
  for(let x=0;x<164;x++) {
    const y=22+Math.abs(x-82)*.75
    box(c,x+53,y,1,100-y,ink)
    if(x>13&&x<151) box(c,x+53,y+6,1,94-y,'#a64636')
  }
  for(let i=0;i<22;i++) {
    const half=Math.min(67,i*8)
    box(c,135-half,34+i*6,2*half,2,'#70263a')
    box(c,135-half,33+i*6,2*half,1,'#c85f37')
  }
  for(const x of [70,104,133,164,197,245]) box(c,x,84,5,80,timber)
  for(const x of [80,114,142,174,217]) windowPane(c,x,87,14,19)
  windowPane(c,124,50,22,22)
  box(c,65,109,190,6,timber)
  box(c,63,107,193,4,snow)
  box(c,204,86,62,7,timber)
  box(c,204,82,62,6,'#a9c7ff')
  box(c,204,81,62,3,snow)
  for(let x=0;x<164;x++){
    const y=Math.round(22+Math.abs(x-82)*.75)
    box(c,x+53,y,1,13,timber)
    box(c,x+53,y+5,1,2,'#ea8145')
    box(c,x+53,y-6,1,9+rand()*4,'#a2c6fc')
    box(c,x+53,y-8,1,7+rand()*2,snow)
    if(rand()<.09) box(c,x+53,y+1,1,4+rand()*8,'#cff5ff')
  }
  for(let i=0;i<19;i++) {
    const x=54+9*i,y=33+Math.abs(x-135)*.75
    disc(c,x,y,3,ink)
    disc(c,x,y,2,lights[i%4])
    box(c,x-1,y-1,2,2,snow)
  }
  star(c,135,18,7,gold)
  star(c,135,18,3,snow)
  holidayFir(c,256,162,100)
  holidayFir(c,32,165,83,1)
  return c.canvas
}

const crowdWidth=336,crowdHeight=61
function grandstand() {
  const c=surface(crowdWidth,crowdHeight*8)
  const scarves=['#fa354b','#1bd8b3','#ffc54a','#a58ffc','#4cafff']
  const faces=['#fdb581','#ffdcbc','#c47a58']
  for(let frame=0;frame<8;frame++) {
    const rand=random(442)
    c.save()
    c.translate(0,frame*crowdHeight)
    box(c,0,29,crowdWidth,32,'#1b1b50')
    for(let row=0;row<2;row++) for(let i=0;i<24;i++) {
      const x=6+14*i+row*2
      const phase=(frame+Math.floor(rand()*8))*Math.PI/4
      const arm=Math.sin(phase)
      const y=25+13*row+Math.floor(rand()*5+arm*2)
      const color=scarves[Math.floor(rand()*scarves.length)]
      const face=faces[Math.floor(rand()*faces.length)]
      box(c,x-6,y+3,13,11,ink)
      box(c,x-5,y+4,11,9,color)
      if(rand()<.48) {
        const hand=y-Math.round(arm*6)
        line(c,x+4,y+6,x+6,hand,ink,3)
        disc(c,x+6,hand,2,color)
        if(i%5===0) {
          box(c,x+6,hand-12,1,12,snow)
          for(let j=0;j<8;j++)box(c,x+7+j,hand-13+j*.3,1,6-j*.65,'#ff3141')
        }
      }
      box(c,x-5,y-6,11,11,ink)
      box(c,x-4,y-4,9,8,face)
      for(const eye of [-2,1])box(c,x+eye,y,1,2,ink)
      box(c,x-4,y-8,9,5,color)
      box(c,x-5,y-5,11,2,snow)
      disc(c,x,y-9,2,snow)
      box(c,x-4,y+4,10,2,scarves[(i+2)%scarves.length])
    }
    // Painted rail, with a strip of snow along the top.
    box(c,0,46,crowdWidth,15,ink)
    for(let j=0;j<8;j++){
      const left=j*42
      box(c,left+1,47,40,13,j%2?'#134c74':'#b61a43')
      star(c,left+21,53,4,snow)
      for(const x of [7,31]) box(c,left+x,52,5,2,gold)
    }
    box(c,0,45,crowdWidth,2,snow)
    c.restore()
  }
  return c.canvas
}
const lodge=chalet(),fans=grandstand()
export function finishArea(render,t,v) {
  const c=render.ctx,s=v.scale
  const flat=v.knee+sectionLength
  const x=Math.round(v.originX+(flat-38)*s)
  const y=Math.round(v.originY+(hillY(flat,v.knee)-19)*s)
  if(x>=c.canvas.width||y>480+164*s||y<0) return
  c.drawImage(lodge,x,y-Math.round(164*s),Math.round(360*s),Math.round(164*s))
  render.light(x+135*s,y-101*s,74*s,.28,.14,.02)
  render.light(x+135*s,y-146*s,(30+5*Math.sin(5*t))*s,.35,.22,.02)
  const frame=Math.floor(9*t)%8
  const w=Math.round(crowdWidth*s),h=Math.round(crowdHeight*s)
  for(let left=x;left<c.canvas.width;left+=w) {
    c.drawImage(fans,0,frame*crowdHeight,crowdWidth,crowdHeight,left,y-h,w,h)
  }
}
