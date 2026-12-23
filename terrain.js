// Course coordinates are measured from the takeoff lip. Positive y is down.
import {gravity,lip,landingSlope} from './run.js'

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
    -.69*(bend(-z-148,135)-bend(-z-(lip-121),84))
}
export function hillY(z,knee=Infinity) {
  const grade=Math.tan(landingSlope)
  return grade*(bend(z-26,92)-bend(z-knee,sectionLength))
}

export function courseView(run,width) {
  const approaching=run.phase==='ready'||run.phase==='ski'
  const inFlight=run.phase==='air'
  const z=run.travel-lip
  const sky=run.height
  const skierX=Math.round(width/2-Math.min(width*.16,58))
  // Mirror the time to ground on the two halves of the jump. Round the
  // turnaround at the peak, where the vertical velocity crosses zero.
  const duration=Math.sqrt(run.speed**2+2*gravity*sky)/gravity
  const round=Math.min(.42,duration*.4)
  const seconds=inFlight?Math.max(0,duration-bend(Math.abs(run.speed)/gravity+round,2*round)):0
  const scale=1-.23*(1-Math.exp(-seconds/.46))
  const rise=inFlight?sky*(seconds/(duration-round/4))**3:0

  // Keep scrolling at 42 px/s through contact. The extra travel high in
  // the arc clears the uphill edge of the course on wider screens.
  const scroll=120+Math.max(0,skierX-80)*.52+210*(1-smooth((duration-3)/1.25))
  const hill=180+42*seconds+scroll*bend(seconds-2,.64)
  const skier=180-2.3*seconds-35*(1-Math.exp(-seconds/.16))
  const leaving=inFlight?1-smooth(run.time/.62):0
  const runoutPan=approaching?1:inFlight?0:smooth(run.time/.78)
  const feet=skier+(268-skier)*leaving+88*runoutPan
  const bowl=lipHeight*(1-smooth(z/98))
  const runout=z
  // Extend the straight face by whole sections for longer flights. The
  // shoulder and takeoff stay fixed, and the final bend starts past contact.
  const knee=sectionLength*Math.max(2,Math.ceil((run.touchdown+38)/sectionLength))
  const ground=approaching?feet-rampY(z)+lipHeight:feet+hill-skier+bowl
  // Both banks and the floodlights share the flat shoulder as their origin.
  const originX=skierX-runout*scale
  const originY=ground-hillY(runout,knee)*scale
  const slope=approaching?Math.atan((rampY(z+32)-rampY(z-32))/64):
    Math.atan((hillY(runout+24,knee)-hillY(runout-24,knee))/48)
  const clearance=approaching?rampY(z)-(rampY(z-32)+rampY(z+32))/2:
    inFlight?0:hillY(runout,knee)-(hillY(runout-24,knee)+hillY(runout+24,knee))/2
  return {
    skierX,feet,scale,ground,originX,originY,runout,knee,slope,clearance,airborne:inFlight,
    gate:approaching?smooth(run.time/.26):1,
    sky,rise
  }
}
