// Local-only practice match. Never reads or writes Firebase.
export const TEST_UID="local-test-player";
export const norm=t=>String(t??"").normalize("NFKC").toLowerCase().replace(/[\s\p{P}\p{S}\p{C}]/gu,"");
export const containsLetter=(text,word)=>[...new Set([...norm(word)])].some(ch=>norm(text).includes(ch));
const raw=[
 ["사과","빨갛고 둥근 열매","아침에 깎아 먹는 달콤한 열매"],
 ["펭귄","남극의 날지 못하는 새","검정과 흰색으로 턱시도처럼 보이는 동물"],
 ["기린","목이 아주 긴 아프리카 동물","높은 나뭇잎을 먹는 큰 초식 동물"],
 ["바나나","노랗고 길쭉한 열매","원숭이가 좋아하는 노란 간식"],
 ["우산","비 오는 날 머리 위에 펼치는 물건","젖지 않으려고 손에 드는 접이식 도구"],
 ["냉장고","음식을 차갑게 보관하는 가전","부엌에서 식재료 온도를 낮추는 기기"],
 ["고양이","야옹 하고 우는 반려동물","생선을 좋아하며 발톱을 숨기는 동물"],
 ["피아노","검정과 흰 건반을 눌러 연주하는 악기","손가락으로 여러 음을 내는 큰 건반 악기"],
 ["축구","열한 명씩 공을 차는 스포츠","발로 공을 몰아 골대에 넣는 경기"],
 ["자전거","페달을 밟아 두 바퀴로 움직이는 탈것","두 바퀴 달린 친환경 이동 수단"],
 ["수박","여름에 먹는 초록색 껍질의 큰 열매","속은 빨갛고 검은 씨가 많은 둥근 열매"],
 ["도서관","책을 빌리고 조용히 읽는 곳","여러 종류의 책이 있는 공공시설"],
 ["호랑이","얼굴과 몸에 검은 줄무늬가 있는 맹수","산에 살던 커다란 줄무늬 고양잇과 동물"],
 ["컴퓨터","키보드와 화면으로 작업하는 전자 기기","게임도 문서 작업도 할 수 있는 전자 장치"],
 ["안경","눈앞에 쓰는 렌즈 두 개의 물건","시력을 보완하기 위해 얼굴에 쓰는 도구"],
 ["소방차","불을 끄러 출동하는 붉은 자동차","화재 현장에 물을 뿌리러 가는 탈것"],
 ["연필","깎아서 글씨를 쓰는 문구","흑연을 나무로 감싼 글쓰기 도구"],
 ["거울","내 얼굴을 비추는 반사 물건","머리를 손질할 때 모습을 보는 물건"],
 ["시계","몇 분인지 알려 주는 물건","시간과 분을 나타내는 장치"],
 ["치킨","튀겨 먹는 닭 요리","바삭한 튀김 옷을 입힌 닭고기"],
 ["초콜릿","카카오로 만든 달콤한 갈색 간식","입에서 녹는 달콤한 간식"],
 ["토끼","귀가 길고 깡충 뛰는 동물","당근을 즐겨 먹는 포유류"],
 ["달팽이","등에 집을 지고 아주 천천히 움직이는 동물","비 온 뒤 길가에서 볼 수 있는 작은 생물"],
 ["별똥별","밤하늘에서 빠르게 떨어지는 빛","소원을 비는 하늘의 빛줄기"],
 ["눈사람","겨울에 흰 얼음 덩이를 굴려 만드는 인형","겨울철 흰 덩이 두세 개를 쌓아 만든 인형"],
 ["기차","철길을 따라 달리는 긴 탈것","여러 칸을 연결해 승객을 나르는 탈것"],
 ["비행기","날개로 하늘을 날아가는 교통수단","공항에서 출발해 구름 위로 올라가는 탈것"],
 ["거북이","단단한 등껍질을 가진 느린 동물","목과 다리를 집 속으로 숨기는 파충류"],
 ["마카롱","작고 둥근 프랑스식 과자","겉은 바삭하고 가운데 달콤한 크림을 넣은 과자"],
 ["딸기","작고 붉으며 씨가 겉에 있는 열매","케이크 위에 자주 올라가는 붉은 열매"],
 ["롤러코스터","놀이공원에서 급하게 오르내리는 탈것","높이 올라갔다 빠르게 내려오는 놀이기구"],
 ["달력","날짜와 요일을 기록하는 종이","매달 날짜를 확인하는 물건"],
 ["풍선","공기를 넣으면 부푸는 고무 물건","파티에서 공기를 채워 띄우는 장식"],
 ["우유","흰색의 고소한 음료","젖소에게서 얻는 흰 음료"],
 ["가위","종이를 자르는 날 두 개의 도구","손잡이를 벌렸다 닫아 천을 자르는 도구"],
 ["백조","긴 목을 가진 흰색 물새","호수 위를 우아하게 떠다니는 흰 새"],
 ["자물쇠","열쇠로 여닫는 잠금 장치","문이나 사물함을 못 열게 막는 도구"],
 ["모래시계","유리병 속 알갱이가 흘러 시간을 재는 도구","뒤집어서 알갱이가 떨어지는 속도로 분을 재는 물건"],
 ["버섯","비 온 뒤 숲에서 자라는 우산 모양 생물","볶음이나 찌개에 넣는 독특한 식재료"],
 ["떡볶이","매콤한 양념에 길쭉한 쌀 반죽을 넣은 분식","분식집에서 빨간 국물과 함께 먹는 음식"]
];
export const QUESTIONS=Object.freeze(raw.map(([word,...clues])=>({word,clues:clues.filter(clue=>!containsLetter(clue,word))})).filter(q=>q.clues.length));
function shuffle(items,random){const a=[...items];for(let i=a.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const names=["리오","나","모찌","감자","루카","유리","토리","마루","하루","보리"];
const colors=["#e16c83","#e16c83","#4c9ed0","#4c9ed0","#62bd91","#62bd91","#cfac59","#cfac59","#9b7cff","#9b7cff"];
const hair=["short","crop","bob","wolf","pony","curly","twin","buns","straight","pomade"];
const outfits=["shirt","hoodie","sweater","tee","leather","shirt","school","robe","zip","overalls"];
export function createTestGame(count=8,now=Date.now(),random=Math.random,nickname="나"){
 if(![4,6,8,10].includes(count))throw Error("4~10인만 지원해.");
 const slots={},stats={};
 for(let i=0;i<count;i++){const uid=i===1?TEST_UID:"local-bot-"+i;slots["s"+i]={uid,nickname:i===1?nickname:names[i]+" (봇)",ready:true,avatar:{hair:hair[i],face:i%2?"cute":"smile",outfit:outfits[i],outfitColor:colors[i]}};if(i%2===0)stats["t"+i/2]={score:0,correct:0,penalties:0};}
 return {deck:shuffle(QUESTIONS,random),random,index:0,room:{testMode:true,roomId:"LOCAL",hostUid:TEST_UID,maxPlayers:count,status:"playing",slots,match:{id:"local-"+now+"-"+Math.floor(random()*1e9),round:1,readyRound:0,startedAt:now,stats,seq:0,hints:{},log:{},acks:{}}}};
}
function log(m,e){m.log["h"+e.seq]=e;const keys=Object.keys(m.log);if(keys.length>100)delete m.log[keys[0]];}
export function prepareTestRound(test,now=Date.now()){
 const r=test.room,m=r.match;if(r.status!=="playing"||m.readyRound===m.round)return false;
 if(test.index>=test.deck.length){const last=test.deck.at(-1)?.word;test.deck=shuffle(QUESTIONS,test.random);if(test.deck[0]?.word===last&&test.deck.length>1)[test.deck[0],test.deck[1]]=[test.deck[1],test.deck[0]];test.index=0;}
 const q=test.deck[test.index];m.readyRound=m.round;m.hints={};
 for(let i=0;i<r.maxPlayers/2;i++){const team="t"+i;const entry={round:m.round,team,uid:r.slots["s"+i*2].uid,at:now,seq:++m.seq,type:"hint",text:q.clues[i%q.clues.length]};m.hints[team]=entry;log(m,entry);}
 return true;
}
export function testWord(test){return test.deck[test.index]?.word;}
export function testGuess(test,team,text,now=Date.now()){
 const r=test.room,m=r.match;if(r.status!=="playing"||m.readyRound!==m.round||!m.stats[team])return "stale";
 text=String(text??"").trim().slice(0,120);if(!text)return "invalid";
 const uid=r.slots["s"+(Number(team.slice(1))*2+1)].uid,word=testWord(test),e={team,uid,round:m.round,at:now,seq:++m.seq};
 if(norm(text)!==norm(word)){log(m,{...e,type:"talk",text});m.event={...e,type:"talk"};m.acks[uid]={id:"local-"+e.seq,type:"talk"};return "talk";}
 const stat=m.stats[team];stat.correct++;stat.score++;m.event={...e,type:"correct",answer:word};m.lastCorrect=m.event;log(m,{...m.event,text:word});m.acks[uid]={id:"local-"+e.seq,type:"correct"};
 m.readyRound=0;if(stat.score===15){r.status="finished";m.winner=team;m.endedAt=now;}else{m.round++;m.hints={};test.index++;}return "correct";
}
