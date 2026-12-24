export const dollars=micros=>'$'+(micros/1e6).toFixed(3).replace(/(\.\d\d)0$/,'$1')

export function studioCost(costs){
 if(!costs.length)return ''
 const known=costs.filter(c=>Number.isSafeInteger(c)&&c>0)
 const count=costs.length+(costs.length===1?' render':' renders')
 if(!known.length)return count+' · Cost unavailable'
 const total=known.reduce((sum,c)=>sum+c,0)
 return count+' · Est. '+dollars(total)+(known.length<costs.length?' for '+known.length+' of '+costs.length:'')
}
