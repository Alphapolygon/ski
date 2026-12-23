import test from 'node:test'
import assert from 'node:assert/strict'
import {Run,landingSlope,lip} from '../run.js'
import {courseView,hillY,lipHeight,rampY,sectionLength,takeoffGrade} from '../terrain.js'

function approachRun(pushes=22) {
  const r=new Run()
  for(let i=0;i<pushes;i++){
    r.press()
    r.tick(.05)
    r.lift()
    r.tick(.1)
  }
  r.press()
  return r
}

test('the gate holds on a level deck and opens before the downhill',()=>{
  const r=new Run()
  r.tick(5)
  const ready=courseView(r,218)
  assert.equal(ready.gate,0)
  assert.ok(Math.abs(ready.slope)<1e-8)
  assert.ok(Math.abs(rampY(-lip-32)-rampY(-lip+32))<1e-8)
  r.press()
  r.tick(.13)
  assert.equal(courseView(r,218).gate,.5)
  r.tick(.13)
  assert.equal(courseView(r,218).gate,1)
  r.tick(3)
  assert.ok(courseView(r,218).slope>.5)
})

test('one projection keeps the skier on the approach and the hill through zoom',()=>{
  const r=new Run()
  r.press()
  while(r.phase!=='results'){
    if(r.phase==='ski'&&r.travel>=lip-20) r.lift()
    for(const width of [218,854]){
      const v=courseView(r,width)
      // Takeoff and landing use the same world units throughout the jump.
      assert.equal(v.runout,r.travel-lip)
      assert.ok(v.scale>=.75&&v.scale<=1)
      assert.ok(Math.abs(v.originX+v.runout*v.scale-v.skierX)<.001)
      assert.ok(Math.abs(v.originY+hillY(v.runout,v.knee)*v.scale-v.ground)<.001)
      if(r.phase==='ski'){
        const z=r.travel-lip
        assert.ok(Math.abs(v.originX+z*v.scale-v.skierX)<.001)
        assert.ok(Math.abs(v.originY+(rampY(z)-lipHeight)*v.scale-v.feet)<.001)
      }
    }
    r.tick(1/120)
  }
})

test('a strong launch takes the camera to space in one uninterrupted arc',()=>{
  const r=approachRun()
  while(r.phase==='ski'){
    if(r.travel>=lip-20) r.lift()
    r.tick(1/120)
  }
  let last=courseView(r,218)
  while(r.speed>0){
    r.tick(1/120)
    const view=courseView(r,218)
    assert.ok(view.feet<=last.feet+.001)
    // The last tick can already include the first fraction of descent.
    if(r.speed>=0) assert.ok(view.sky>=last.sky)
    last=view
  }
  assert.ok(last.sky>800)
  while(r.phase==='air'){
    r.tick(1/120)
    const view=courseView(r,218)
    assert.ok(view.sky<=last.sky)
    last=view
  }
})

test('the landing hill rises through the bottom of the frame after the apex',()=>{
  for(const pushes of [0,15,30]) {
    const r=approachRun(pushes)
    while(r.phase==='ski'){
      if(r.travel>=lip-20) r.lift()
      r.tick(1/120)
    }
    let previous=courseView(r,218)
    let entered=false
    while(r.remaining>2) {
      const rising=r.speed>0
      r.tick(1/120)
      const view=courseView(r,218)
      if(rising&&r.speed>=0) assert.ok(view.rise>=previous.rise)
      if(!rising) {
        assert.ok(view.rise<=previous.rise)
        if(previous.ground>=480&&view.ground<480) {
          assert.ok(!entered)
          assert.ok(view.ground>470,'snow must enter at the bottom edge')
          entered=true
        }
      }
      previous=view
    }
    assert.ok(entered)
    assert.ok(previous.ground<340)
  }
})

test('the approach, curved transition and takeoff share tangents',()=>{
  const delta=.01
  for(const z of [-lip+37,-lip+121,-283,-148,-32,0]){
    const before=(rampY(z)-rampY(z-delta))/delta
    const after=(rampY(z+delta)-rampY(z))/delta
    assert.ok(Math.abs(before-after)<.001)
  }
  assert.equal(Math.abs(rampY(0)),0)
  assert.ok(Math.abs(rampY(-16)/16-takeoffGrade)<.001)
})

test('orbital returns bring the hill into view early and scroll through contact',()=>{
  for(const width of [218,854,1280]){
    const r=approachRun(30)
    const column=courseView(r,width).skierX
    // Sample the snow at a fixed screen coordinate. The moving skier
    // crosses successively lower parts of the hill on the way down.
    const snowY=v=>v.originY+hillY((column-v.originX)/v.scale,v.knee)*v.scale
    const targetY=v=>v.originY+hillY(r.touchdown,v.knee)*v.scale
    while(r.phase==='ski'){
      if(r.travel>=lip-20) r.lift()
      r.tick(1/120)
    }
    while(r.speed>0) r.tick(1/120)
    const apex=courseView(r,width)
    let previous=apex
    let entry,rate
    while(r.phase==='air'){
      const step=Math.min(1/120,r.remaining)
      if(step<1e-8) break
      r.tick(step)
      const view=courseView(r,width)
      if(snowY(view)<480) {
        entry??=r.remaining
        const speed=(snowY(previous)-snowY(view))/step
        assert.ok(speed>12,'snow stopped moving at the original takeoff position')
        assert.ok((targetY(previous)-targetY(view))/step>30,'landing patch stalled or reversed')
        assert.ok(speed<(width===218?190:400),'hill entered too fast')
        if(rate!==undefined) assert.ok(Math.abs(speed-rate)<10,'abrupt scroll speed change')
        rate=speed
      }
      previous=view
    }
    assert.ok(entry>(width===218?3.5:3))
    assert.ok(previous.feet-apex.feet>=125,'skier must drop through the frame')
    assert.ok(previous.skierX-apex.skierX>55,'skier must travel forward')
    assert.ok(Math.abs(previous.ground-previous.feet)<.001)
  }
})

for(const [name,pushes,moves] of [['short',0,0],['regular',15,0],['moon',22,4],['orbital',30,0]]) {
  test(name+' jump keeps the touchdown surface visible and matches contact physics',()=>{
    const r=approachRun(pushes)
    const samples=[]
    let lastGap,closing=0
    let startOfApproach
    while(r.phase!=='finish'){
      if(r.phase==='ski'&&pushes&&r.travel>=lip-20) r.lift()
      if(r.phase==='air'&&r.active<0&&r.count<moves) r.trick(r.count)
      if(r.phase==='air'&&r.speed<0&&r.remaining<=2) {
        const view=courseView(r,218)
        startOfApproach??=view
        const gap=view.ground-view.feet
        assert.ok(view.rise>=0&&view.rise<=r.height)
        assert.equal(view.sky,r.height)
        if(lastGap!==undefined) {
          const change=lastGap-gap
          assert.ok(change>closing,'the visible fall must accelerate until contact')
          closing=change
        }
        lastGap=gap
        if(r.remaining<=.22) r.press()
        for(const width of [218,270,480,854]){
          samples.push({width,view:courseView(r,width)})
        }
      }
      r.tick(1/120)
    }
    assert.ok(samples.length>=4*(name==='short'?90:239))
    if(name==='moon'||name==='orbital') assert.ok(r.moon)
    const contact=courseView(r,218)
    assert.equal(r.landing,'perfect')
    assert.ok(contact.slope>Math.PI/4)
    assert.ok(Math.abs(contact.ground-contact.feet)<.01)
    assert.ok(Math.abs(contact.slope-landingSlope)<.001)
    assert.ok(contact.runout>0&&r.travel>lip)
    assert.ok(contact.feet-startOfApproach.feet>(name==='short'?65:85))
    assert.ok(r.exitSpeed>0)
    if(name==='orbital') assert.ok(r.exitSpeed>200)
    for(const {width,view} of samples){
      // Project the patch of snow actually reached on the last tick.
      const x=view.skierX+(contact.runout-view.runout)*view.scale
      assert.equal(view.knee,contact.knee)
      const y=view.ground+(hillY(contact.runout,view.knee)-hillY(view.runout,view.knee))*view.scale
      assert.ok(x>0&&x<width-10, 'touchdown outside the viewport')
      assert.ok(y>view.feet&&y<340, 'touchdown obscured by the controls')
    }
    let slope=contact.slope
    while(r.phase==='finish'){
      r.tick(1/120)
      const view=courseView(r,218)
      assert.ok(view.slope<=slope+1e-8&&view.slope>=-1e-8)
      slope=view.slope
    }
    assert.ok(courseView(r,218).runout>contact.knee+sectionLength)
    assert.ok(Math.abs(slope)<1e-8)
  })
}
