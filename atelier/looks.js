// name, lips, blush, shadow, finish, lashes, strength, coverage, cheeks, bronze,
// sculpt, light, shadow depth, liner width, wing, shimmer, brow, cheek lift
export const collections={
 guest:[
 ['Natural Glow','#b96b55','#e58659','#a16b47','Glossy','Natural',54,23,48,22,12,39,22,13,false,false,22,0],
 ['Soft Glam','#ac5360','#cb6860','#764534','Satin','Medium',72,42,45,36,32,35,52,40,false,false,43,2],
 ['Bronze Goddess','#a65735','#c06941','#975425','Glossy','Medium',77,36,33,78,43,75,63,38,true,true,45,4],
 ['Pink Muse','#cf5079','#e65d88','#b05c76','Glossy','Natural',67,31,67,13,16,50,53,21,false,true,29,1],
 ['Full Glam','#952f42','#c45253','#5d302b','Matte','Dramatic',87,65,56,48,71,55,77,76,true,true,69,5],
 ['Evening Glam','#671c39','#af415c','#412635','Satin','Dramatic',92,58,43,36,60,45,88,84,true,false,65,3],
 ['Cherry Pop','#c10e22','#cb524b','#ae855e','Glossy','Medium',86,40,36,19,18,40,22,72,true,false,42,1],
 ['Lilac Haze','#b05c90','#bd6889','#633d94','Satin','Medium',82,32,49,10,26,64,87,28,false,true,38,3],
 ['Terracotta','#b44822','#cc602e','#a74721','Matte','Natural',83,51,57,65,41,12,65,18,false,false,54,4],
 ['Olive Smoke','#a47863','#c48062','#304632','Glossy','Dramatic',89,41,26,35,48,54,94,64,true,true,52,2],
 ['Coral Crush','#eb5537','#ef7950','#ae6151','Glossy','Medium',81,39,70,30,18,64,32,55,true,true,38,2],
 ['Denim Flick','#b9766c','#bf7362','#46567e','Satin','Medium',87,46,36,32,36,57,59,86,true,false,50,3]],
 bridal:[
 ['Timeless Bride','#bc7969','#df6968','#68392e','Glossy','Dramatic',94,75,72,56,74,78,87,86,true,true,72,4],
 ['Soft Romance','#bb6672','#db6376','#934e53','Glossy','Medium',91,69,76,45,58,68,79,71,true,true,64,3],
 ['Golden Bride','#b86e52','#ce5637','#87401f','Glossy','Dramatic',96,77,65,78,72,89,94,83,true,true,74,5],
 ['Modern Bride','#aa6058','#bc564b','#533531','Matte','Medium',93,74,57,57,76,62,81,92,true,false,78,5],
 ['Arabian Glam','#b57960','#c05443','#29191e','Glossy','Dramatic',100,82,66,71,86,75,100,100,true,false,86,6],
 ['Moroccan Bride','#a51e2d','#c55548','#672918','Satin','Dramatic',97,78,64,68,80,74,93,91,true,true,80,4],
 ['Ruby Veil','#b10922','#cb5458','#674037','Matte','Dramatic',98,79,49,57,72,61,72,99,true,false,77,4],
 ['Plum Silk','#83345e','#bc5176','#46204d','Satin','Dramatic',97,74,68,34,64,71,97,82,false,true,69,3],
 ['Copper Rose','#ce6551','#df644a','#b45328','Glossy','Medium',95,72,73,74,67,92,87,76,true,true,67,5],
 ['Midnight Pearl','#ba8180','#be5d73','#19294a','Glossy','Dramatic',99,83,56,36,78,87,99,96,true,true,80,5],
 ['Champagne Dust','#bf796a','#d37362','#845438','Glossy','XL',94,73,60,62,64,84,86,79,true,true,69,4],
 ['Rose Quartz','#b9566d','#d55777','#8f435e','Satin','Dramatic',94,72,72,40,58,77,82,84,true,true,68,3],
 ['Bronze Spark','#995737','#bf5738','#66331e','Glossy','XL',98,78,62,82,78,88,92,95,true,true,79,6],
 ['Emerald Night','#b47a68','#bf604d','#124f46','Satin','XL',98,79,61,57,76,73,95,98,true,false,76,4]]
}
export const keys='name lip blush shadow finish lashes strength coverage cheeks bronze sculpt light shade width wing shimmer brow lift'.split(' ')
const accents={
 'Champagne Dust':{glitter:'#ffedc8',shape:'Cat eye'},
 'Rose Quartz':{glitter:'#ffd7e0',shape:'Kitten'},
 'Bronze Spark':{glitter:'#ffc17a',shape:'Siren'},
 'Emerald Night':{shape:'Pointed'},
 'Denim Flick':{shape:'Pointed',liner:'#182b63'},
 'Arabian Glam':{shape:'Siren',lashes:'XL'}
}
export function preset(service,index=0){
 const row=collections[service][index]
 return {service,index,...Object.fromEntries(keys.map((k,i)=>[k,row[i]])),lipAmount:79,edge:row[5]==='Dramatic'?60:24,edgeColor:'#702732',liner:row[13]>60?'#201318':'#432926',lashAmount:80,
  ...(service==='bridal'?{edgeColor:'#54291f',edge:68,liner:'#120c10',lashAmount:98,lipAmount:88}:{}),
  shape:row[14]?'Wing':'Classic',glitter:false,...accents[row[0]]}
}
