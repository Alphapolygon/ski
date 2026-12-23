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

const rideY=264
// The player travels across the screen while the camera tracks the hill.
// Cap the distance so even the longest trick chain fits a narrow phone.
function flightDistance(width,duration) {
  return Math.min(width*.32,18*duration)
}
function flightCamera(run,width,startX) {
  const {height,speed}=run
  // During free fall this is the duration from peak to touchdown. Using
  // the instantaneous vertical speed avoids a jump when a trick starts.
  const duration=Math.sqrt(speed**2+2*gravity*height)/gravity
  const velocity=speed/(duration*gravity)
  const progress=(1-velocity)/2
  const skierX=startX+flightDistance(width,duration)*progress**3

  // Height is quadratic in time. Keep that motion on screen, with extra
  // separation near the snow so the ski tails have room to rotate.
  const peak=Math.min(132,41+37*duration)
  const fraction=velocity**2
  const drop=speed>0?.55*fraction+.45*fraction**6:.75*fraction+.25*fraction**10
  const feet=rideY-peak*(1-drop)

  // Round the camera turnaround at the apex. During the final approach
  // the skis move down and right across the incline, so the snow at a
  // fixed screen x keeps climbing even as the lens follows the skier.
  const round=Math.min(.42,duration*.4)
  const peakTime=duration-round/4
  const seconds=duration-bend(Math.abs(speed)/gravity+round,2*round)
  const scale=1-.23*(1-Math.exp(-seconds/.46))
  const rise=speed>0?height:height*(seconds/peakTime)**3
  const edge=Math.max(0,startX-80)
  const settle=2,ramp=.7
  const span=Math.max(.78,peakTime-settle-ramp/2)
  const hill=t=>{
    const extra=bend(t-settle,ramp)
    return rideY+332*extra/span+edge*(extra/2.1)**2
  }
  const peakY=hill(peakTime)
  const ground=speed>0?peakY+(rideY-peakY)*fraction**2:hill(seconds)
  return {feet,ground,scale,rise,skierX}
}

export function courseView(run,width) {
  const approaching=run.phase==='ready'||run.phase==='ski'
  const inFlight=run.phase==='air'
  const z=run.travel-lip
  const sky=run.height
  const startX=Math.round(width/2-Math.min(width*.16,58))
  const camera=inFlight?flightCamera(run,width,startX):null
  const scale=camera?.scale??1,rise=camera?.rise??0
  const feet=camera?.feet??rideY
  let skierX=camera?.skierX??startX
  if(!approaching&&!inFlight) {
    const duration=-run.speed/gravity
    const distance=flightDistance(width,duration)
    // Continue the flight's horizontal motion as the skis take the load.
    const carry=run.time-bend(run.time,.4)
    skierX+=distance+carry*1.5*distance/duration
  }
  const bowl=lipHeight*(1-smooth(z/98))
  const runout=z
  // Extend the straight face by whole sections for longer flights. The
  // shoulder and takeoff stay fixed, and the final bend starts past contact.
  const knee=sectionLength*Math.max(2,Math.ceil((run.touchdown+38)/sectionLength))
  const ground=approaching?feet-rampY(z)+lipHeight:(camera?.ground??feet)+bowl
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
