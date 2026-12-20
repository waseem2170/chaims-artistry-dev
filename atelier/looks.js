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
 ['Timeless Bride','#a1434c','#ca6060','#724737','Satin','Medium',80,56,55,38,47,51,58,52,false,true,51,2],
 ['Soft Romance','#c65d76','#ef8190','#ad6c66','Glossy','Medium',72,47,65,25,26,60,48,35,false,true,39,0],
 ['Golden Bride','#ab5434','#db7750','#a0652a','Satin','Medium',86,53,44,68,51,81,66,54,true,true,52,4],
 ['Modern Bride','#a12c3c','#bd6056','#785345','Matte','Natural',78,48,36,33,48,45,39,68,true,false,61,5],
 ['Arabian Glam','#893e42','#ae4a44','#3a2428','Satin','Dramatic',96,71,49,60,72,61,91,95,true,true,78,6],
 ['Moroccan Bride','#a51e2d','#c55548','#76351f','Matte','Dramatic',92,64,53,62,64,65,78,81,true,true,72,4]]
}
export const keys='name lip blush shadow finish lashes strength coverage cheeks bronze sculpt light shade width wing shimmer brow lift'.split(' ')
export function preset(service,index=0){
 const row=collections[service][index]
 return {service,index,...Object.fromEntries(keys.map((k,i)=>[k,row[i]])),lipAmount:79,edge:row[5]==='Dramatic'?60:24,edgeColor:'#702732',liner:row[13]>60?'#201318':'#432926',lashAmount:80}
}
