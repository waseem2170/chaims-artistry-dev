// name, lips, blush, shadow, finish, lashes, strength, coverage, cheeks, bronze,
// sculpt, light, shadow depth, liner width, wing, shimmer, brow, cheek lift
export const collections={
 guest:[
 ['Natural Glow','#b96b55','#e58659','#a16b47','Glossy','Natural',54,23,48,22,12,39,22,13,false,false,22,0],
 ['Soft Glam','#ac5360','#cb6860','#764534','Satin','Medium',72,42,45,36,32,35,52,40,false,false,43,2],
 ['Bronze Goddess','#a65735','#c06941','#975425','Glossy','Medium',77,36,33,78,43,75,63,38,true,true,45,4],
 ['Pink Muse','#cf5079','#e65d88','#b05c76','Glossy','Natural',67,31,67,13,16,50,53,21,false,true,29,1],
 ['Full Glam','#952f42','#c45253','#5d302b','Matte','Dramatic',87,65,56,48,71,55,77,76,true,true,69,5],
 ['Evening Glam','#671c39','#af415c','#412635','Satin','Dramatic',92,58,43,36,60,45,88,84,true,false,65,3]],
 bridal:[
 ['Timeless Bride','#bc7969','#df6968','#68392e','Glossy','Dramatic',94,75,72,56,74,78,87,86,true,true,72,4],
 ['Soft Romance','#bb6672','#db6376','#934e53','Glossy','Medium',91,69,76,45,58,68,79,71,true,true,64,3],
 ['Golden Bride','#b86e52','#ce5637','#87401f','Glossy','Dramatic',96,77,65,78,72,89,94,83,true,true,74,5],
 ['Modern Bride','#aa6058','#bc564b','#533531','Matte','Medium',93,74,57,57,76,62,81,92,true,false,78,5],
 ['Arabian Glam','#b57960','#c05443','#29191e','Glossy','Dramatic',100,82,66,71,86,75,100,100,true,false,86,6],
 ['Moroccan Bride','#a51e2d','#c55548','#672918','Satin','Dramatic',97,78,64,68,80,74,93,91,true,true,80,4]]
}
export const keys='name lip blush shadow finish lashes strength coverage cheeks bronze sculpt light shade width wing shimmer brow lift'.split(' ')
export function preset(service,index=0){
 const row=collections[service][index]
 return {service,index,...Object.fromEntries(keys.map((k,i)=>[k,row[i]])),lipAmount:79,edge:row[5]==='Dramatic'?60:24,edgeColor:'#702732',liner:row[13]>60?'#201318':'#432926',lashAmount:80,
  ...(service==='bridal'?{edgeColor:'#54291f',edge:68,liner:'#120c10',lashAmount:98,lipAmount:88}:{})}
}
