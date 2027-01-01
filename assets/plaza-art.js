// Render at native pixel resolution so the accessory also travels with the avatar portrait.
(()=>{
 const catalog=window.GangminiExpansion
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=96
 const c=canvas.getContext('2d')
 function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
 const ink='#472636'
 const rows=[
 [45,47],[45,49],[46,51],[46,52],[43,53],[41,54],[40,55],[40,55],[41,54],
 [38,56],[36,58],[35,59],[35,59],[36,58],[34,60],[32,62],[31,63],[30,64],
 [30,64],[30,64],[31,63],[32,62],[34,60],[37,57],[41,54]]
 rows.forEach(([l,r],y)=>rect(l-1,y,r-l+4,3,ink))
 rows.forEach(([l,r],i)=>{
  rect(l,i+1,r-l+2,1,[8,13,22,23,24].includes(i)?'#8b4434':'#c36b42')
  if(i>4)rect(r-2,i+1,4,1,'#91432d')
 })
 rect(40,11,6,1,'#ffba77');rect(43,6,5,1,'#ffd193');rect(34,17,4,1,'#ffaa70')
 for(const x of [40,53]){rect(x,16,3,4,ink);rect(x,16,1,1,'white');rect(x-1,20,5,1,'#ff938b')}
 rect(46,19,1,2,ink);rect(50,19,1,2,ink);rect(47,21,3,1,ink)
 rect(59,7,2,8,'#ffca40');rect(56,10,8,2,'#ffca40');rect(59,10,2,2,'white')
 catalog.png['hat-choco.png']=canvas.toDataURL().split(',')[1]
 catalog.catalog.unshift({id:'hat_choco',slot:'hat',value:'choco',name:'초코 똥 모자',price:0,rarity:'무료',type:'avatar',color:'#c77747'})
})()
