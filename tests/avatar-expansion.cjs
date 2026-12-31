const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const window={};
const ctx=vm.createContext({window,URL,document:{baseURI:'https://example.test/',documentElement:{},currentScript:{src:'https://example.test/character.js'},readyState:'loading',addEventListener(){}},MutationObserver:class{observe(){}}});
const previous=vm.createContext({window:{}});
vm.runInContext(read('assets/characters/expansion-v98.js'),previous);
for(const slot of ['hair','outfit','face','hat'])vm.runInContext(read('assets/characters/expansion-v99-'+slot+'.js'),ctx);
vm.runInContext(read('character.js'),ctx);
vm.runInContext(read('shop.js'),ctx);
const {catalog,png}=window.GangminiExpansion;
const expCount={hair:25,outfit:25,face:20,hat:25};
assert.equal(catalog.length,95);
assert.equal(Object.keys(png).length,120);
assert.equal(new Set(catalog.map(i=>i.id)).size,95);
// An empty rear layer is legitimate for short hairstyles; complete styles must differ.
const styleImages=catalog.map(i=>i.slot==='hair'?png['hair-back-'+i.value+'-purple.png']+'|'+png['hair-front-'+i.value+'-purple.png']:png[i.slot==='outfit'?'outfit-'+i.value+'-set.png':i.slot+'-'+i.value+'.png']);
assert.equal(new Set(styleImages).size,95);
for(const item of catalog){
 const legacy=previous.window.GangminiExpansion.catalog.find(i=>i.id===item.id);
 assert.ok(legacy);assert.equal(item.price,legacy.price);assert.equal(item.slot,legacy.slot);
}
assert.equal(Object.keys(window.GangminiExpansion.tint).length,25);
for (const [slot,count] of Object.entries(expCount)) {
  assert.equal(catalog.filter(i=>i.slot===slot).length,count);
  assert.equal(new Set(catalog.filter(i=>i.slot===slot).map(i=>i.name)).size,count);
}
for(const [file,value] of Object.entries(png)){
 const b=Buffer.from(value,'base64');
 assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 assert.equal(b.readUInt32BE(16),128);assert.equal(b.readUInt32BE(20),128);assert.equal(b[25],6);
}
for(const item of catalog){
 assert.ok(window.GangminiCharacter.options[item.slot].includes(item.value),item.id);
 assert.equal(window.GangminiShop.catalog.filter(i=>i.id===item.id).length,1);
 assert.equal(window.GangminiShop.catalog.find(i=>i.id===item.id).price,item.price);
 const avatar={[item.slot]:item.value,hairColor:'#302c35',outfitColor:'#62bd91'};
 const markup=window.GangminiCharacter.render(avatar);
 const files=item.slot==='hair'?['hair-back-'+item.value+'-purple.png','hair-front-'+item.value+'-purple.png']:item.slot==='outfit'?['outfit-'+item.value+'-set.png']:[item.slot+'-'+item.value+'.png'];
 for(const file of files)assert.ok(markup.includes('data:image/png;base64,'+png[file]),file);
 if (['hair','outfit'].includes(item.slot))assert.ok(markup.includes('data-gm-file="'+files[0]+'"'));
}
const fb=read('firebase.js');
const start=fb.indexOf('const TITLE_CATALOG =');
const end=fb.indexOf('function economyEquip(',start);
assert.ok(start>0&&end>start);
vm.runInContext(fb.slice(start,end)+'\nwindow.shopTest={AVATAR_CATALOG,LEGACY_AVATAR_CATALOG,SHOP_ITEM_IDS,newEconomy,normalizeItems,economyBuyAvatar};',ctx);
const {AVATAR_CATALOG,LEGACY_AVATAR_CATALOG,SHOP_ITEM_IDS,newEconomy,normalizeItems,economyBuyAvatar}=window.shopTest;
assert.equal(AVATAR_CATALOG.length,LEGACY_AVATAR_CATALOG.length+95);
assert.equal(new Set(SHOP_ITEM_IDS).size,SHOP_ITEM_IDS.length);
const initial=newEconomy();assert.equal(Object.keys(initial.ownedItems).length,LEGACY_AVATAR_CATALOG.length);
const legacy={...initial,coins:9999,ownedItems:{...initial.ownedItems,[LEGACY_AVATAR_CATALOG[0].id]:true}};
for(const item of catalog){
 const bought=economyBuyAvatar(legacy,item.id);
 assert.equal(bought.coins,legacy.coins-item.price);
 assert.equal(bought.ownedItems[item.id],true);
 assert.equal(bought.ownedItems[LEGACY_AVATAR_CATALOG[0].id],true);
 assert.equal(Object.keys(bought.ownedItems).length,Object.keys(legacy.ownedItems).length+1);
 assert.equal(normalizeItems(bought).ownedItems[item.id],true);
 assert.equal(economyBuyAvatar(bought,item.id),undefined);
 assert.equal(economyBuyAvatar({...legacy,coins:0},item.id),undefined);
}
assert.equal(economyBuyAvatar(legacy,'fictional-item-id'),undefined);
const html=read('index.html');
for(const slot of ['hair','outfit','face','hat'])assert.ok(html.indexOf('expansion-v99-'+slot+'.js')>=0 && html.indexOf('expansion-v99-'+slot+'.js')<html.indexOf('character.js?v=13'));
console.log('95 catalog / 120 RGBA layers / rendering / pricing / inventory / atomic local purchases: PASS');
