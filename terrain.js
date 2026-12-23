// Course coordinates are measured from the takeoff lip. Positive y is down.
import {lip,landingSlope,courseScale} from './run.js'

const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
export const takeoffGrade=.49
export const lipHeight=87
export const sectionLength=120

// Integral of a grade that changes linearly over a section of the course.
// Adjacent straight sections meet the bend without a kink.
function bend(x,length) {
  return x<=0?0:x>=length?x-length/2:x*x/(2*length)
}
export function rampY(z) {
  // The start deck stays level for a ski length before rolling downhill.
  return -takeoffGrade*z-takeoffGrade*bend(-z-32,116)
    -.69*(bend(-z-148,135)-bend(-z-341,84))
}
export function hillY(z,knee=Infinity) {
  const grade=Math.tan(landingSlope)
  return grade*(bend(z-26,92)-bend(z-knee,sectionLength))
}

// Far up the hill, pitch the camera down the fall line. Limit the scene
// distance using time in flight so long jumps get the same view as short ones.
// No cue is drawn and the simulation still uses the full height and speed.
export function courseView(run,width) {
  const approaching=run.phase==='ready'||run.phase==='ski'
  const inFlight=run.phase==='air'
  const z=run.travel-lip
  let distance=run.height
  if(inFlight && run.speed<0) {
    const seconds=run.remaining
    distance=Math.min(distance,128*seconds+135*Math.max(0,seconds-2)**2)
  }
  const pullback=distance/(distance+59)
  const scale=1-.71*pullback
  const skierX=Math.round(width/2-Math.min(width*.16,58))
  const feet=268-166*distance/(distance+70)+85*smooth((distance-265)/190)
  const gap=72*distance/(distance+68)+.16*distance+.002*Math.max(0,distance-280)**2
    +10*(1-Math.exp(-distance/16))*Math.exp(-distance/80)
  // The snow below the jump meets the rounded shoulder of the landing hill.
  const bowl=lipHeight*(1-smooth((z-78)/206))
  const runout=approaching?z:z*courseScale
  // Extend the straight face by whole sections for longer flights. The
  // shoulder and takeoff stay fixed, and the final bend starts past contact.
  const knee=sectionLength*Math.max(2,Math.ceil((run.touchdown*courseScale+38)/sectionLength))
  const ground=approaching?feet-rampY(z)+lipHeight:feet+gap+bowl
  // Both banks and the floodlights share the flat shoulder as their origin.
  const originX=skierX-runout*scale
  const originY=ground-hillY(runout,knee)*scale
  const slope=approaching?Math.atan((rampY(z+32)-rampY(z-32))/64):
    Math.atan((hillY(runout+24,knee)-hillY(runout-24,knee))/48)
  const clearance=approaching?rampY(z)-(rampY(z-32)+rampY(z+32))/2:
    inFlight?0:hillY(runout,knee)-(hillY(runout-24,knee)+hillY(runout+24,knee))/2
  return {
    skierX,feet,scale,ground,originX,originY,runout,knee,slope,clearance,airborne:inFlight,
    sky:distance*(.35+.65*smooth((distance-220)/460)),
    size:inFlight?1-.25*pullback*(1-smooth((distance-330)/230)):1
  }
}
