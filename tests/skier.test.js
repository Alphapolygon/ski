import test from 'node:test'
import assert from 'node:assert/strict'
import {Run,landingSlope,tricks} from '../run.js'
import {skierPose} from '../skier.js'

function airborne(speed) {
  const r=new Run()
  r.phase='air'
  r.speed=speed
  r.height=600
  r.time=1
  return r
}

test('the body changes with falling speed while pitch stays manual',()=>{
  const r=airborne(0)
  for(const [speed,pose] of [[0,'air'],[-90,'fall'],[-300,'dive'],[-500,'dive']]){
    r.speed=speed
    const skier=skierPose(r,landingSlope,r.time)
    assert.equal(skier.pose,pose)
    assert.ok(skier.angle<landingSlope-.285)
    assert.equal(r.brace,null)
  }
  r.press()
  for(let i=0;i<8;i++){
    r.tick(.22/8)
    const skier=skierPose(r,landingSlope,r.time)
    assert.equal(skier.pose,'brace')
    assert.equal(skier.angle,r.pitch)
  }
  assert.ok(Math.abs(r.pitch-landingSlope)<1e-8)
})

test('each trick plays eight frames and a flip or cork rotates continuously',()=>{
  for(const [i,move] of tricks.entries()){
    const r=airborne(-100)
    r.trick(i)
    for(let n=0;n<64;n++){
      const {frame,pose,spin}=skierPose(r,landingSlope,r.time)
      assert.equal(pose,move.name.toLowerCase())
      assert.equal(frame,Math.floor(n/8))
      const turns=pose==='flip'?-1:pose==='cork'?1:0
      const rotation=turns*frame*Math.PI/4+spin
      assert.ok(Math.abs(rotation-turns*2*Math.PI*n/64)<1e-8)
      r.tick(move.time/64)
    }
    assert.equal(r.move,null)
    assert.equal(skierPose(r,landingSlope,r.time).pose,'fall')
  }
})

test('an impact plays once and stays aligned with the landing face',()=>{
  for(const [landing,pose,duration] of [['perfect','absorb',.32],['crash','crash',.44]]){
    const r=new Run()
    r.phase='finish'
    r.landing=landing
    for(let frame=0;frame<8;frame++){
      r.time=(frame+.5)*duration/8
      const skier=skierPose(r,landingSlope,r.time)
      assert.equal(skier.pose,pose)
      assert.equal(skier.frame,frame)
      assert.equal(skier.angle,landingSlope)
    }
    r.time=duration*2
    const end=skierPose(r,landingSlope,r.time)
    if(landing==='perfect') assert.equal(end.pose,'land')
    else assert.equal(end.frame,7)
  }
})

test('only a perfect landing earns a celebration on the flat',()=>{
  const r=new Run()
  r.phase='finish'
  r.time=1
  r.landing='perfect'
  assert.equal(skierPose(r,.12,1,-20).pose,'land')
  assert.deepEqual(skierPose(r,0,1,120),{pose:'cheer',frame:7,angle:0})
  r.landing='landed'
  assert.equal(skierPose(r,0,1,120).pose,'ski')
})
