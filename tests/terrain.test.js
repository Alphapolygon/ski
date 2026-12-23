import test from 'node:test'
import assert from 'node:assert/strict'
import {Run,landingSlope,lip} from '../run.js'
import {courseView,hillY,lipHeight,rampY,takeoffGrade} from '../terrain.js'

test('one projection keeps the skier on the approach and the hill through zoom',()=>{
  const r=new Run()
  r.press()
  while(r.phase!=='results'){
    if(r.phase==='ski'&&r.time>=2.09) r.lift()
    for(const width of [218,854]){
      const v=courseView(r,width)
      assert.ok(Math.abs(v.originX+v.runout*v.scale-v.skierX)<.001)
      assert.ok(Math.abs(v.originY+hillY(v.runout)*v.scale-v.ground)<.001)
      if(r.phase==='ski'){
        const z=r.travel-lip
        assert.ok(Math.abs(v.originX+z*v.scale-v.skierX)<.001)
        assert.ok(Math.abs(v.originY+(rampY(z)-lipHeight)*v.scale-v.feet)<.001)
      }
    }
    r.tick(1/120)
  }
})

test('the approach, curved transition and takeoff share tangents',()=>{
  const delta=.01
  for(const z of [-283,-148,-32,0]){
    const before=(rampY(z)-rampY(z-delta))/delta
    const after=(rampY(z+delta)-rampY(z))/delta
    assert.ok(Math.abs(before-after)<.001)
  }
  assert.equal(Math.abs(rampY(0)),0)
  assert.ok(Math.abs(rampY(-16)/16-takeoffGrade)<.001)
})

for(const [name,release,moves] of [['short',0,0],['regular',2.08,0],['moon',2.09,4]]) {
  test(name+' jump keeps the touchdown surface visible and matches contact physics',()=>{
    const r=new Run()
    r.press()
    const samples=[]
    while(r.phase!=='finish'){
      if(r.phase==='ski'&&r.time>=release) r.lift()
      if(r.phase==='air'&&r.active<0&&r.count<moves) r.trick(r.count)
      if(r.phase==='air'&&r.speed<0&&r.remaining<=2) {
        for(const width of [218,270,480,854]){
          samples.push({width,view:courseView(r,width)})
        }
      }
      r.tick(1/120)
    }
    assert.ok(samples.length>=4*(name==='short'?90:239))
    if(name==='moon') assert.ok(r.moon)
    const contact=courseView(r,218)
    assert.ok(Math.abs(contact.ground-contact.feet)<.01)
    assert.ok(Math.abs(contact.slope-landingSlope)<.001)
    assert.ok(contact.runout>0&&r.travel>lip)
    for(const {width,view} of samples){
      // Project the patch of snow actually reached on the last tick.
      const x=view.skierX+(contact.runout-view.runout)*view.scale
      const y=view.ground+(hillY(contact.runout)-hillY(view.runout))*view.scale
      assert.ok(x>0&&x<width-10, 'touchdown outside the viewport')
      assert.ok(y>view.feet&&y<340, 'touchdown obscured by the controls')
    }
  })
}
