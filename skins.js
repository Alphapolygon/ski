// The index also identifies the quadrant in the holiday portrait atlas.
export const skins = [
  {name:'ELF', goal:0, coat:'#038552', light:'#18d461', shade:'#065743', trim:'#ff283e', scarf:'#ff293b', ski:'#fa1739', stripe:'#fff9f4'},
  {name:'SANTA', goal:500, coat:'#c90d32', light:'#ff3931', shade:'#921737', trim:'#fff9ec', scarf:'#2ed766', ski:'#fa1739', stripe:'#ffdb44'},
  {name:'REINDEER', goal:3000, coat:'#a75528', light:'#ee9143', shade:'#6f3333', trim:'#ffdb93', scarf:'#ffcb22', ski:'#00c46d', stripe:'#fff870'},
  {name:'MOON SANTA', goal:9000, coat:'#6821c7', light:'#b049ff', shade:'#421581', trim:'#ffeaff', scarf:'#2feeff', ski:'#13beff', stripe:'#ffdb44'}
]

export function available(index,best) {
  return Number.isInteger(index) && !!skins[index] && best>=skins[index].goal
}

export function rewards(previous,best) {
  return skins.filter(s=>previous<s.goal && best>=s.goal)
}
