"""GANGMINI original modular pixel art expansion. 128px transparent raster layers."""
from PIL import Image, ImageDraw
from pathlib import Path
import base64, json, io, random, math
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'assets/characters';OUT.mkdir(parents=True,exist_ok=True)
SIZE=128; PNG={}; CATALOG=[]; PREVIEW={}
INK='#2b2338'; HAIR='#49305f'; SHADOW='#35243f'; MID='#614578'; LIGHT='#87629e'
SKIN='#f4c8a8'; SKIN_D='#ac735d'; WHITE='#fff5e7'
RAR=[('일반','#c4c5ce',180),('고급','#76d49b',250),('희귀','#6baaff',380),('영웅','#c891ff',550)]
def canvas():return Image.new('RGBA',(SIZE,SIZE))
def poly(d,pts,fill,outline=INK,width=1):d.polygon(pts,fill=fill);d.line(pts+[pts[0]],fill=outline,width=width) if outline else None
def rect(d,xy,fill,outline=INK,width=1):d.rectangle(xy,fill=fill,outline=outline,width=width)
def ell(d,xy,fill,outline=INK,width=1):d.ellipse(xy,fill=fill,outline=outline,width=width)
def line(d,pts,fill,width=1):d.line(pts,fill=fill,width=width)
def add(slot,id,name,rarity=1):
 rarity,color,price=RAR[rarity];CATALOG.append(dict(id=f'{slot}_{id}',slot=slot,value=id,name=name,price=price,rarity=rarity,color=color,type='avatar'))
def save(file,im):
 b=io.BytesIO();im.save(b,format='PNG',optimize=True)
 PNG[file]=base64.b64encode(b.getvalue()).decode()
 # Raster parts are bundled into one manifest to avoid 120 network requests.
 PREVIEW[file]=im
def clipped_texture(img,seed,kind='hair'):
 # Subtle pixel clusters, clipped to the original opaque silhouette.
 rng=random.Random(seed);pix=img.load()
 for y in range(1,127):
  for x in range(1,127):
   r,g,b,a=pix[x,y]
   if not a or not (b>r+7 and b>g+10) or (r<41 and g<35):continue
   if rng.random()<.028:
    pix[x,y]=(min(r+8,255),min(g+8,255),min(b+10,255),a)
 return img
# Different crown contours, hairlines and back silhouettes. Each silhouette
# is authored, rather than a palette swap; secondary detail follows its shape.
# crown points trace from left side, over top, to right side, then bangs.
H=[
 ('sweep_layer','비대칭 사이드 스윕',1,[(34,36),(35,22),(44,10),(57,7),(75,9),(89,18),(94,32),(91,49),(82,39),(78,27),(69,31),(57,39),(45,41),(42,50),(35,48)],'short'),
 ('curtain_split','센터 커튼 레이어',1,[(35,43),(34,28),(40,16),(49,10),(61,8),(64,12),(67,8),(82,12),(91,21),(94,39),(88,51),(82,44),(81,32),(69,26),(65,19),(62,23),(50,31),(45,43),(40,52)],'neck'),
 ('micro_fringe','마이크로 뱅',0,[(36,43),(35,26),(40,15),(50,9),(78,9),(89,17),(93,31),(91,47),(86,38),(84,26),(77,32),(68,28),(59,31),(51,28),(44,34),(41,48)],'short'),
 ('round_crop','라운드 버섯 컷',0,[(31,38),(33,22),(40,12),(51,5),(76,5),(88,11),(96,23),(97,36),(91,43),(85,35),(43,35),(37,44)],'round'),
 ('sunburst','태양 스파이크',2,[(34,44),(31,30),(38,24),(32,9),(45,16),(46,1),(55,12),(64,0),(70,11),(81,1),(82,16),(97,9),(91,25),(97,31),(92,47),(85,38),(79,25),(70,35),(65,22),(57,36),(49,25),(43,45)],'short'),
 ('rock_quiff','록빌리 퀴프',2,[(35,44),(36,23),(44,16),(47,6),(67,1),(87,4),(96,13),(92,23),(86,35),(87,45),(80,49),(77,28),(69,23),(60,26),(49,31),(43,44)],'fade'),
 ('buzz_fade','버즈 페이드',0,[(40,39),(39,24),(45,15),(55,11),(73,11),(83,15),(89,24),(88,39),(85,33),(80,21),(48,21),(42,33)],'fade'),
 ('flat_top','플랫 하이탑',2,[(38,45),(36,22),(39,8),(89,8),(92,22),(90,45),(85,41),(84,26),(44,26),(43,42)],'fade'),
 ('side_fishtail','사이드 피시테일',2,[(35,42),(35,25),(44,12),(60,8),(78,11),(88,20),(92,36),(86,47),(81,34),(70,25),(59,25),(49,34),(43,50)],'fishtail'),
 ('low_side_pony','로우 사이드 포니',1,[(35,42),(36,23),(45,12),(60,8),(80,12),(89,21),(92,37),(86,47),(82,31),(70,22),(59,24),(48,31),(43,49)],'sidepony'),
 ('nape_chignon','로우 시뇽',2,[(37,43),(35,25),(45,12),(62,8),(79,11),(91,23),(93,40),(86,49),(81,29),(63,21),(47,29),(42,45)],'chignon'),
 ('braid_loops','루프 브레이드',2,[(36,45),(34,26),(43,14),(58,9),(74,10),(87,16),(94,32),(88,48),(83,29),(67,21),(55,25),(45,35),(41,49)],'loops'),
 ('half_ribbon','하프업 리본',2,[(35,42),(34,22),(45,9),(62,7),(79,11),(90,20),(94,38),(89,52),(81,40),(80,28),(68,22),(59,30),(48,34),(42,49)],'halfribbon'),
 ('mermaid_wave','머메이드 웨이브',3,[(34,43),(34,24),(41,13),(51,7),(76,7),(89,17),(96,34),(92,47),(87,38),(84,27),(75,25),(69,31),(65,23),(56,30),(47,27),(42,43),(40,55)],'mermaid'),
 ('side_shave_wave','사이드 쉐이브 웨이브',2,[(37,43),(36,29),(43,21),(42,10),(55,5),(69,5),(82,8),(92,17),(94,34),(91,48),(84,42),(80,30),(72,23),(64,27),(55,24),(46,28),(42,44)],'asym'),
 ('page_flare','페이지 보이 플레어',1,[(34,43),(34,24),(42,12),(54,7),(74,7),(87,14),(95,28),(94,46),(88,49),(83,34),(77,29),(48,29),(43,42),(39,51)],'page'),
 ('scallop_bang','스캘럽 뱅',1,[(35,43),(35,23),(44,11),(61,7),(79,10),(90,19),(94,38),(88,47),(83,31),(76,37),(69,31),(63,37),(56,31),(49,37),(43,29),(40,48)],'neck'),
 ('braided_halo','브레이드 크라운',3,[(35,43),(35,24),(42,12),(51,8),(76,8),(86,12),(92,23),(93,39),(88,47),(82,31),(73,25),(64,21),(54,25),(46,31),(42,48)],'braidhalo'),
 ('samurai_knot','사무라이 톱노트',2,[(37,43),(37,27),(47,15),(58,11),(60,4),(68,4),(72,11),(84,17),(91,28),(90,45),(85,39),(80,25),(48,25),(43,42)],'topknot'),
 ('twin_low_puffs','더블 로우 퍼프',2,[(36,42),(35,25),(44,12),(60,8),(77,9),(89,20),(94,35),(89,48),(83,31),(71,26),(65,34),(58,26),(47,30),(42,47)],'puffs'),
 ('waterfall_locks','워터폴 슬릭',3,[(35,44),(35,22),(47,10),(62,7),(80,10),(91,22),(93,39),(87,49),(82,34),(79,23),(70,20),(64,24),(55,21),(47,28),(42,48)],'waterfall'),
 ('single_long_braid','롱 싱글 브레이드',2,[(36,43),(35,25),(43,12),(58,8),(79,10),(89,19),(93,37),(88,46),(81,29),(67,22),(55,24),(46,32),(42,48)],'singlebraid'),
 ('jellyfish','젤리피시 투티어',3,[(32,42),(32,25),(40,13),(52,6),(77,6),(89,14),(96,27),(96,43),(91,51),(86,43),(80,34),(48,34),(41,44),(35,51)],'jelly'),
 ('hime_prism','히메 프리즘 컷',2,[(35,43),(35,24),(41,12),(51,8),(78,8),(89,16),(94,31),(93,52),(87,59),(81,59),(81,32),(47,32),(47,59),(41,59),(35,51)],'hime'),
 ('finger_wave','핑거 웨이브',3,[(36,44),(34,29),(37,19),(47,15),(49,8),(60,5),(74,7),(86,12),(93,22),(93,34),(89,48),(82,44),(82,31),(75,28),(71,19),(65,27),(55,27),(49,35),(42,46)],'finger')
]
def strand(d,pts,shade=LIGHT,w=1):line(d,pts,shade,w)
def braid(d,x,y,n,step=9):
 for i in range(n):
  xx=x+(-2 if i%2 else 2);yy=y+i*step
  poly(d,[(xx-6,yy),(xx,yy-4),(xx+6,yy),(xx+5,yy+7),(xx,yy+9),(xx-5,yy+6)],MID,INK)
  line(d,[(xx-4,yy+2),(xx+1,yy),(xx+4,yy+2)],LIGHT,1)
 rect(d,(x-3,y+n*step-1,x+3,y+n*step+2),'#d7af77',INK)
def bow(d,x,y,fill='#c95e82'):
 poly(d,[(x,y),(x-11,y-7),(x-12,y+5),(x,y+2),(x+12,y+7),(x+12,y-7)],fill,INK)
 rect(d,(x-2,y-3,x+2,y+3),'#f0a1b6',INK)
def hair_art(id,pts,kind):
 back=canvas();d=ImageDraw.Draw(back)
 ell(d,(36,9,92,57),SHADOW,INK)
 if kind in ('short','fade'):pass
 elif kind=='neck':
  poly(d,[(37,32),(91,32),(93,58),(85,66),(74,62),(53,62),(43,66),(35,56)],HAIR)
 elif kind=='round':
  poly(d,[(32,25),(96,25),(99,45),(89,55),(41,55),(29,44)],HAIR)
 elif kind=='fishtail':
  braid(d,88,43,7,8)
 elif kind=='sidepony':
  poly(d,[(85,38),(97,42),(105,55),(104,76),(96,90),(86,95),(91,75),(91,60),(82,53)],HAIR)
  strand(d,[(96,48),(100,60),(96,79),(90,88)],MID,3);rect(d,(88,42,97,46),'#e3be84',INK)
 elif kind=='chignon':
  ell(d,(47,50,81,78),HAIR);ell(d,(53,54,75,72),MID);strand(d,[(55,60),(69,56),(74,65),(66,70)],LIGHT,2)
 elif kind=='loops':
  for x in (32,96):
   ell(d,(x-11,38,x+11,89),HAIR);ell(d,(x-5,46,x+5,80),'#00000000',INK);braid(d,x,42,4,8)
 elif kind=='halfribbon':
  poly(d,[(36,26),(92,26),(98,60),(93,88),(82,96),(67,90),(48,96),(32,87),(28,63)],HAIR)
  for x in (39,51,77,89):strand(d,[(x,42),(x-2,63),(x+1,81),(x-3,89)],MID,3)
  bow(d,64,16)
 elif kind=='mermaid':
  poly(d,[(35,25),(92,25),(100,45),(95,59),(104,74),(96,87),(103,101),(94,114),(84,111),(78,117),(64,112),(51,117),(42,110),(31,115),(25,102),(33,88),(24,73),(31,57),(27,42)],HAIR)
  for x in (35,43,50,78,85,93):strand(d,[(x,35),(x+5,49),(x-3,65),(x+4,79),(x-2,96),(x+2,110)],MID,3)
 elif kind=='asym':
  poly(d,[(66,17),(93,24),(101,40),(97,60),(100,72),(86,77),(74,58)],HAIR);strand(d,[(90,34),(95,50),(89,66)],MID,3)
 elif kind=='page':
  poly(d,[(33,25),(95,25),(94,53),(101,66),(88,70),(74,64),(52,64),(39,70),(27,65),(34,53)],HAIR)
  strand(d,[(40,45),(37,58),(32,64)],MID,3);strand(d,[(88,45),(91,58),(96,64)],MID,3)
 elif kind=='braidhalo':
  for x in range(42,88,8):ell(d,(x-5,7,x+6,20),MID,INK)
  ell(d,(35,24,92,58),SHADOW,INK)
 elif kind=='topknot':
  poly(d,[(52,19),(46,6),(58,0),(77,2),(82,12),(70,18)],HAIR)
  strand(d,[(51,7),(61,4),(76,6),(74,12)],MID,3);rect(d,(59,14,71,17),'#ba7b71',INK)
 elif kind=='puffs':
  for x in (31,97):
   for dx,dy in [(-6,0),(3,-5),(7,6),(0,12),(-7,9)]:ell(d,(x+dx-9,49+dy-9,x+dx+9,49+dy+9),HAIR,INK)
   ell(d,(x-7,47,x+7,61),MID,INK)
 elif kind=='waterfall':
  poly(d,[(35,25),(93,25),(99,49),(96,112),(87,119),(75,109),(65,117),(54,109),(41,118),(30,112),(29,51)],HAIR)
  for x in (36,43,49,76,84,91):strand(d,[(x,42),(x+1,62),(x-1,82),(x+1,108)],MID,2)
 elif kind=='singlebraid':
  braid(d,69,45,8,9)
 elif kind=='jelly':
  poly(d,[(33,25),(95,25),(96,57),(91,66),(89,107),(83,115),(77,106),(77,64),(51,64),(51,106),(45,115),(39,107),(37,66),(32,57)],HAIR)
  for x in (43,85):strand(d,[(x,67),(x-1,84),(x+1,105)],MID,2)
 elif kind=='hime':
  poly(d,[(34,24),(94,24),(98,105),(89,116),(76,110),(52,110),(39,116),(30,105)],HAIR)
  for x in (38,44,84,90):strand(d,[(x,50),(x,104)],MID,2)
 elif kind=='finger':
  poly(d,[(35,30),(93,30),(95,55),(90,63),(82,57),(42,57),(34,63),(32,55)],HAIR)
 front=canvas();d=ImageDraw.Draw(front);poly(d,pts,HAIR,INK)
 # Contour-based soft stepped fringe reflection and individual strand accents.
 mask=front.getchannel('A');overlay=canvas();od=ImageDraw.Draw(overlay)
 if kind=='fade': 
  for y in range(25,47,4):
   for x in list(range(38,44,3))+list(range(85,91,3)):rect(od,(x,y,x+1,y+1),MID,None)
 else:
  for x in range(40,90,7):
   bend=-4 if id in ('sweep_layer','rock_quiff','side_shave_wave') else (x-64)//6
   line(od,[(x,12),(x+bend,20),(x+bend+1,26),(x+bend+2,33)],MID,2)
  line(od,[(41,20),(49,15),(59,16),(68,14),(78,16),(87,21)],LIGHT,2)
  line(od,[(44,22),(52,19),(59,21),(70,19),(78,20)],MID,1)
 if id=='finger_wave':
  for y in (13,19,25):line(od,[(40,y+3),(50,y),(57,y+4),(67,y+2),(77,y+5),(89,y+3)],LIGHT,2)
 if id=='braided_halo':
  for x in range(43,86,8):poly(od,[(x,11),(x+5,8),(x+9,14),(x+4,19),(x-1,15)],MID,INK)
 overlay.putalpha(Image.composite(overlay.getchannel('A'),Image.new('L',(128,128),0),mask));front=Image.alpha_composite(front,overlay)
 return clipped_texture(back,id+'back'),clipped_texture(front,id+'front')
for id,name,rar,pts,kind in H:
 add('hair',id,name,rar);back,front=hair_art(id,pts,kind)
 save(f'hair-back-{id}-purple.png',back);save(f'hair-front-{id}-purple.png',front)

# Outfit silhouettes — no generic recolor-only duplicates. The lavender
# primary fabric is tintable; skin, trim, footwear and decorations stay fixed.
FAB='#76609a'; FSH='#55426e'; FHI='#a38abf'; TRIM='#e1d5bb'; DARK='#343343'; BOOT='#3a2c37'
O=[
 ('flight_bomber','플라이트 봄버',1,'bomber','#b9a17f'),
 ('varsity','바시티 스타디움',1,'varsity','#e7c2a4'),
 ('utility_vest','유틸리티 베스트',1,'vest','#9fbb9a'),
 ('safari_shorts','사파리 탐험복',1,'safari','#d6b77a'),
 ('hanbok','매화 생활한복',2,'hanbok','#d3acc2'),
 ('kimono','파도 기모노',2,'kimono','#8eb5c4'),
 ('chef_uniform','파티시에 유니폼',1,'chef','#f1e8d6'),
 ('detective_cape','탐정 케이프',2,'detective','#b0a082'),
 ('pirate_coat','해적 선장 코트',2,'pirate','#bc8e59'),
 ('gothic_tailcoat','고딕 테일코트',3,'tailcoat','#b9a2cf'),
 ('tennis','테니스 클럽',0,'tennis','#dcebdc'),
 ('pinafore','피크닉 피나포어',1,'pinafore','#e4b79c'),
 ('bard_tunic','음유시인 튜닉',2,'bard','#d9b26d'),
 ('judo_gi','유도 도복',1,'judo','#efeee7'),
 ('tactical_cargo','테크 카고 베스트',2,'cargo','#647d78'),
 ('raincoat','비 오는 날 우비',1,'rain','#e7c66b'),
 ('puffer','벌룬 푸퍼',2,'puffer','#c7c7dc'),
 ('ski_suit','스노우 스키복',2,'ski','#b1d5e2'),
 ('cardigan_skirt','빈티지 카디건',1,'cardigan','#b7a5ce'),
 ('cyber_suit','네온 사이버 슈트',3,'cyber','#63d9cb'),
 ('knight_cape','별빛 수호자',3,'knight','#e0c27d'),
 ('sailor_peacoat','네이비 피코트',2,'peacoat','#b9b8cb'),
 ('linen_set','리넨 셋업',0,'linen','#e6d8b5'),
 ('idol_stage','스파클 무대복',3,'idol','#e7b0ca'),
 ('harlequin','하를레퀸 서커스',3,'harlequin','#e2ad75')
]
def pants(d,style='long',color=DARK):
 if style=='skirt':
  poly(d,[(49,86),(79,86),(85,104),(43,104)],color)
  for x in (50,57,64,71,78):line(d,[(x,91),(x-1,103)],FSH,1)
  rect(d,(52,103,61,114),SKIN,SKIN_D);rect(d,(67,103,76,114),SKIN,SKIN_D)
 elif style=='short':
  poly(d,[(47,87),(81,87),(80,103),(67,104),(64,98),(61,104),(48,103)],color)
  rect(d,(52,103,61,114),SKIN,SKIN_D);rect(d,(67,103,76,114),SKIN,SKIN_D)
 elif style=='wide':
  poly(d,[(47,87),(81,87),(84,113),(68,114),(64,100),(60,114),(44,113)],color)
  line(d,[(53,92),(51,110)],FSH,2);line(d,[(75,92),(77,110)],FSH,2)
 else:
  poly(d,[(48,87),(80,87),(79,113),(67,114),(64,99),(61,114),(49,113)],color)
  line(d,[(53,95),(53,110)],'#555369',1);line(d,[(75,95),(75,110)],'#555369',1)
 poly(d,[(52,110),(61,110),(62,115),(59,119),(43,119),(43,115),(50,112)],BOOT)
 poly(d,[(67,110),(76,110),(78,112),(85,115),(85,119),(69,119),(66,115)],BOOT)
 line(d,[(45,117),(59,117)],'#9e8b84',1);line(d,[(69,117),(83,117)],'#9e8b84',1)
def torso(d,shape='regular',color=FAB,sleeve=None):
 sleeve=sleeve or color
 # Gloves/hands remain recognisable at the source character's wrists.
 ell(d,(39,85,48,95),SKIN,SKIN_D);ell(d,(80,85,89,95),SKIN,SKIN_D)
 left=[(49,65),(42,69),(38,85),(47,90),(51,84),(53,70)]
 right=[(79,65),(86,69),(90,85),(81,90),(77,84),(75,70)]
 poly(d,left,sleeve);poly(d,right,sleeve)
 if shape=='short':pts=[(49,65),(58,64),(64,67),(70,64),(79,65),(81,85),(77,89),(51,89),(47,85)]
 elif shape=='coat':pts=[(49,65),(57,64),(64,68),(71,64),(79,65),(84,104),(44,104)]
 elif shape=='dress':pts=[(49,65),(57,64),(64,67),(71,64),(79,65),(76,83),(88,109),(40,109),(52,83)]
 elif shape=='cape':pts=[(48,65),(58,64),(64,67),(70,64),(80,65),(91,104),(37,104)]
 else:pts=[(49,65),(58,64),(64,67),(70,64),(79,65),(81,92),(47,92)]
 poly(d,pts,color)
 # seams and shoulder shading
 line(d,[(50,69),(48,83)],FSH,2);line(d,[(78,69),(80,83)],FSH,2)
 line(d,[(51,66),(57,66)],FHI,1);line(d,[(71,66),(77,66)],FHI,1)
 return pts
def collar(d,color=TRIM):
 poly(d,[(54,65),(58,64),(64,68),(60,75)],color);poly(d,[(70,64),(74,65),(68,75),(64,68)],color)
def buttons(d,x=64,ys=(77,83,89),col='#ebd49b'):
 for y in ys:rect(d,(x-1,y-1,x+1,y+1),col,INK)
def belt(d,y=88,col='#94674c'):
 rect(d,(48,y,80,y+4),col,INK);rect(d,(61,y,67,y+4),'#ebc675',INK)
def pocket(d,x,y,w=9,col=FSH):
 rect(d,(x,y,x+w,y+6),col,INK);line(d,[(x+1,y+1),(x+w-1,y+1)],FHI,1)
def outfit_art(kind,a):
 im=canvas();d=ImageDraw.Draw(im)
 style='skirt' if kind in ('tennis','pinafore','cardigan','idol') else 'short' if kind in ('safari','bard','harlequin') else 'wide' if kind in ('hanbok','judo','linen','ski') else 'long'
 pants(d,style,FAB if kind in ('judo','linen','ski') else DARK)
 if kind=='bomber':
  torso(d,'short',FAB,FSH);rect(d,(47,84,81,89),FSH);rect(d,(39,83,48,88),FSH);rect(d,(80,83,89,88),FSH);line(d,[(64,68),(64,87)],'#d5c5ad',1);pocket(d,49,77,8);pocket(d,71,77,8);rect(d,(51,69,56,72),a,INK)
 elif kind=='varsity':
  torso(d,'short',FAB,a);rect(d,(48,83,81,89),FSH);line(d,[(51,85),(77,85)],a,2);collar(d,a);buttons(d,64,(75,80,85));line(d,[(53,74),(53,80),(58,80)],a,2)
 elif kind=='vest':
  torso(d,'regular',FAB,a);poly(d,[(52,66),(59,65),(64,69),(69,65),(76,66),(76,91),(52,91)],FSH);line(d,[(64,69),(64,92)],FHI);pocket(d,50,73,10);pocket(d,68,73,10);pocket(d,50,83,10);pocket(d,68,83,10)
 elif kind=='safari':
  torso(d,'short',FAB,a);collar(d,a);buttons(d,64,(77,83));pocket(d,50,75,9);pocket(d,69,75,9);belt(d,85);line(d,[(45,73),(42,82)],a,2);line(d,[(83,73),(86,82)],a,2)
 elif kind=='hanbok':
  torso(d,'dress',FAB,a);poly(d,[(48,65),(56,64),(65,73),(72,65),(80,66),(77,85),(50,85)],a);line(d,[(56,65),(67,77),(76,70)],WHITE,3);bow(d,69,78,'#c65c80');for_y=99;line(d,[(50,88),(44,106)],FSH,2);line(d,[(78,88),(84,106)],FHI,2);line(d,[(53,105),(75,105)],a,2)
 elif kind=='kimono':
  torso(d,'coat',FAB,FAB);poly(d,[(45,67),(38,70),(36,94),(50,96),(53,75)],FAB);poly(d,[(83,67),(90,70),(92,94),(78,96),(75,75)],FAB);line(d,[(56,65),(68,82),(78,69)],a,3);rect(d,(49,83,79,91),a,INK);rect(d,(60,84,68,90),'#e8c59b',INK)
  for y in (94,99):line(d,[(48,y),(55,y-3),(63,y),(72,y-3),(80,y)],a,1)
 elif kind=='chef':
  torso(d,'regular',a,a);poly(d,[(58,65),(64,72),(70,65),(73,70),(64,78),(55,70)],'#ca6e73');line(d,[(58,72),(58,91)],'#a8a3ad',1);line(d,[(72,72),(72,91)],'#a8a3ad',1);buttons(d,60,(77,82,87),'#434051');buttons(d,68,(77,82,87),'#434051');rect(d,(49,85,79,94),FAB,INK);pocket(d,57,88,13)
 elif kind=='detective':
  torso(d,'coat',FAB,FSH);poly(d,[(47,65),(56,64),(64,70),(72,64),(81,65),(90,84),(75,82),(64,85),(53,82),(38,84)],a);collar(d,TRIM);buttons(d,64,(78,86,96));line(d,[(51,95),(57,95)],FSH,2);line(d,[(71,95),(77,95)],FSH,2)
 elif kind=='pirate':
  torso(d,'coat',FAB);poly(d,[(54,65),(62,65),(64,88),(57,101),(49,102)],FSH);poly(d,[(74,65),(66,65),(64,88),(71,101),(79,102)],FSH);line(d,[(54,65),(61,85),(50,101)],a,2);line(d,[(74,65),(67,85),(78,101)],a,2);rect(d,(46,82,82,87),'#9a4e54',INK);buttons(d,64,(73,77),a)
 elif kind=='tailcoat':
  torso(d,'short',FAB,FSH);poly(d,[(48,85),(62,88),(59,111),(47,106)],FSH);poly(d,[(66,88),(80,85),(81,106),(69,111)],FSH);poly(d,[(57,65),(64,71),(71,65),(68,84),(60,84)],a);bow(d,64,72,'#3c263a');line(d,[(55,67),(59,84)],FHI,2);line(d,[(73,67),(69,84)],FHI,2)
 elif kind=='tennis':
  torso(d,'short',a,a);collar(d,FAB);rect(d,(50,84,78,90),FAB,INK);poly(d,[(49,89),(79,89),(86,103),(42,103)],a)
  for x in [48,55,62,69,76]:line(d,[(x,91),(x-2,102)],FAB,1)
  line(d,[(43,79),(48,79)],FAB,2);line(d,[(80,79),(85,79)],FAB,2)
 elif kind=='pinafore':
  torso(d,'dress',FAB,a);rect(d,(52,65,57,80),FSH);rect(d,(71,65,76,80),FSH);poly(d,[(54,74),(74,74),(78,88),(50,88)],FAB);buttons(d,56,(76,),a);buttons(d,72,(76,),a);poly(d,[(52,90),(76,90),(81,106),(47,106)],a);pocket(d,58,92,11,FHI)
 elif kind=='bard':
  torso(d,'coat',FAB,a);poly(d,[(49,65),(63,69),(78,65),(82,80),(63,93),(46,83)],FAB);belt(d,86,a);line(d,[(59,71),(64,78),(69,71)],a,2);line(d,[(51,95),(77,95)],a,2);poly(d,[(51,89),(47,100),(52,104),(58,89)],a)
 elif kind=='judo':
  torso(d,'regular',a,a);line(d,[(55,65),(70,84),(78,69)],FAB,3);line(d,[(73,65),(59,84)],'#ded9d3',2);belt(d,86,'#2d2637');poly(d,[(62,88),(59,99),(63,101),(66,89),(70,97),(73,95),(67,88)],'#2d2637');line(d,[(53,94),(50,112)],FHI,2);line(d,[(75,94),(78,112)],FHI,2)
 elif kind=='cargo':
  torso(d,'short',FSH,a);poly(d,[(52,66),(76,66),(78,89),(50,89)],FAB);rect(d,(53,70,75,77),FSH);pocket(d,51,80,11,a);pocket(d,66,80,11,a);pocket(d,46,94,10,a);pocket(d,72,94,10,a);belt(d,88)
 elif kind=='rain':
  torso(d,'dress',a,a);poly(d,[(49,65),(55,62),(64,69),(73,62),(79,65),(73,77),(55,77)],FAB);line(d,[(64,69),(64,105)],'#846c37',2);buttons(d,64,(81,89,97),a);pocket(d,49,90,9,a);pocket(d,69,90,9,a);rect(d,(47,106,60,118),a);rect(d,(68,106,81,118),a)
 elif kind=='puffer':
  torso(d,'short',FAB,FAB);poly(d,[(48,65),(57,63),(64,67),(71,63),(80,65),(86,86),(81,94),(47,94),(42,86)],FAB)
  for y in (72,79,86):line(d,[(45,y),(50,y+1),(78,y+1),(83,y)],FSH,2)
  line(d,[(64,67),(64,93)],a,2);rect(d,(49,70,79,75),FHI,INK)
 elif kind=='ski':
  torso(d,'regular',FAB,a);poly(d,[(48,66),(64,69),(80,66),(82,87),(76,97),(52,97),(46,87)],FAB);line(d,[(50,73),(64,80),(78,73)],a,3);line(d,[(64,68),(64,95)],WHITE,1);pocket(d,50,83,10,a);pocket(d,68,83,10,a);rect(d,(46,109,62,119),a);rect(d,(66,109,82,119),a)
 elif kind=='cardigan':
  torso(d,'short',FAB,a);poly(d,[(57,65),(64,73),(71,65),(70,88),(58,88)],a);buttons(d,64,(78,82,87));pocket(d,49,78,7);pocket(d,72,78,7);poly(d,[(49,87),(79,87),(83,104),(45,104)],FSH)
  for x in (51,57,64,71,77):line(d,[(x,89),(x-1,103)],a,1)
 elif kind=='cyber':
  torso(d,'regular',FSH,DARK);poly(d,[(49,67),(64,70),(79,67),(80,89),(48,89)],FAB);line(d,[(50,70),(59,77),(64,74),(69,77),(78,70)],a,2);line(d,[(64,75),(64,89)],a,2);rect(d,(50,97,57,106),FAB);rect(d,(71,97,78,106),FAB);line(d,[(52,99),(56,99)],a,2);line(d,[(72,99),(77,99)],a,2);rect(d,(39,82,48,87),a);rect(d,(80,82,89,87),a)
 elif kind=='knight':
  torso(d,'cape',FAB,FSH);poly(d,[(48,66),(57,64),(64,69),(71,64),(80,66),(87,106),(41,106)],FSH);poly(d,[(53,68),(64,73),(75,68),(77,90),(64,96),(51,90)],FAB);line(d,[(64,75),(64,89)],a,2);line(d,[(60,82),(68,82)],a,2);ell(d,(49,66,56,73),a);ell(d,(72,66,79,73),a);line(d,[(44,103),(84,103)],a,2)
 elif kind=='peacoat':
  torso(d,'coat',FAB,FSH);poly(d,[(53,65),(64,72),(75,65),(70,82),(58,82)],FSH);line(d,[(57,69),(64,83),(64,102)],FHI,2);buttons(d,58,(80,87,94),a);buttons(d,70,(80,87,94),a);pocket(d,48,92,9);pocket(d,71,92,9)
 elif kind=='linen':
  torso(d,'regular',FAB,a);collar(d,a);line(d,[(64,71),(64,92)],a,1);buttons(d,64,(77,82,88),a);pocket(d,51,76,8);line(d,[(54,97),(54,112)],FHI,2);line(d,[(74,97),(74,112)],FHI,2)
 elif kind=='idol':
  torso(d,'short',FAB,a);poly(d,[(50,65),(58,65),(64,70),(70,65),(78,65),(77,84),(51,84)],FAB);bow(d,64,71,a);line(d,[(52,78),(76,78)],a,2);poly(d,[(49,85),(79,85),(87,103),(41,103)],FAB)
  for x in (48,56,64,72,80):line(d,[(x,88),(x,101)],FHI,2)
  rect(d,(46,101,82,105),a);ell(d,(48,72,53,77),'#f8dba8');ell(d,(75,72,80,77),'#f8dba8')
 elif kind=='harlequin':
  torso(d,'short',FAB,a);poly(d,[(50,65),(64,70),(78,65),(80,88),(48,88)],FAB)
  for x,y in [(56,75),(72,75),(64,83),(54,96),(74,96)]:poly(d,[(x,y-5),(x+4,y),(x,y+5),(x-4,y)],a,INK)
  poly(d,[(49,65),(56,63),(64,68),(72,63),(79,65),(72,75),(64,70),(56,75)],a)
  line(d,[(45,83),(50,86)],a,2);line(d,[(78,86),(83,83)],a,2)
 return clipped_texture(im,kind)
for id,name,rar,kind,accent in O:
 add('outfit',id,name,rar);save(f'outfit-{id}-set.png',outfit_art(kind,accent))
# 20 expressions. Original eyes, brows, blush and mouths are independent
# transparent overlays on the original skin. Every expression changes shape.
F=[
 ('smug','능글 미소',1,'smug'),('pout','삐진 입술',0,'pout'),('heart_eyes','하트 뿅뿅',2,'heart'),('starry','별빛 눈동자',2,'star'),('spiral','빙글빙글',2,'spiral'),
 ('side_eye','힐끔',1,'side'),('exhausted','밤샘 피곤',1,'tired'),('frustrated','분한 울음',2,'frustrated'),('belly_laugh','빵 터짐',1,'laugh'),('puppy','초롱초롱',2,'puppy'),
 ('nervous','식은땀',1,'nervous'),('embarrassed','볼 빨개짐',1,'blush'),('dot_eyes','멍한 점눈',0,'dot'),('mischief','장난꾸러기',2,'mischief'),('raised_brow','한쪽 눈썹',1,'brow'),
 ('confused','어리둥절',1,'confused'),('shiver','덜덜 추워',2,'shiver'),('grin_teeth','치아 미소',1,'grin'),('deadpan','시큰둥',0,'deadpan'),('dizzy','어질어질',2,'dizzy')
]
EYE='#34263d'; PUR='#74518b'; PINK='#de8f95'; MOUTH='#9a505a'
def eye(d,x,y=36,mode='normal',look=0):
 if mode=='closed':line(d,[(x,y+6),(x+3,y+2),(x+7,y+2),(x+10,y+6)],EYE,2)
 elif mode=='flat':line(d,[(x,y+4),(x+11,y+4)],EYE,2);rect(d,(x+4+look,y+5,x+6+look,y+9),PUR,EYE)
 elif mode=='dot':rect(d,(x+4,y+4,x+6,y+7),EYE,None)
 elif mode=='spiral':
  ell(d,(x,y,x+11,y+11),WHITE,EYE);line(d,[(x+8,y+2),(x+3,y+2),(x+2,y+5),(x+4,y+8),(x+8,y+8),(x+8,y+5),(x+5,y+5)],PUR,1)
 elif mode=='cross':
  line(d,[(x+1,y+1),(x+10,y+10)],EYE,2);line(d,[(x+10,y+1),(x+1,y+10)],EYE,2)
 elif mode=='heart':
  poly(d,[(x,y+3),(x+2,y),(x+5,y+2),(x+8,y),(x+11,y+3),(x+10,y+7),(x+5,y+11),(x,y+7)],'#d44d80',EYE);rect(d,(x+2,y+2,x+3,y+3),'#ffd0d7',None)
 elif mode=='star':
  ell(d,(x,y,x+11,y+12),EYE,INK);poly(d,[(x+5,y+1),(x+7,y+5),(x+11,y+5),(x+8,y+8),(x+9,y+11),(x+5,y+9),(x+2,y+11),(x+3,y+7),(x,y+5),(x+4,y+5)],'#ffd66f',None)
 elif mode=='puppy':
  ell(d,(x-1,y-1,x+12,y+14),EYE,INK);ell(d,(x+1,y+4,x+11,y+12),PUR,None);ell(d,(x+1,y+1,x+5,y+6),WHITE,None);rect(d,(x+8,y+9,x+10,y+11),WHITE,None)
 else:
  h=13 if mode=='wide' else 10;poly(d,[(x,y+3),(x+2,y),(x+9,y),(x+11,y+3),(x+11,y+h),(x+1,y+h)],WHITE,EYE)
  rect(d,(x+3+look,y+2,x+8+look,y+h),PUR,EYE);rect(d,(x+3+look,y+3,x+5+look,y+4),WHITE,None)
def brows(d,typ='normal'):
 if typ=='raised':line(d,[(45,31),(50,28),(57,30)],EYE,2);line(d,[(71,34),(82,34)],EYE,2)
 elif typ=='sad':line(d,[(45,34),(55,29)],EYE,2);line(d,[(71,29),(82,34)],EYE,2)
 elif typ=='angry':line(d,[(45,29),(58,34)],EYE,2);line(d,[(70,34),(83,29)],EYE,2)
 elif typ=='tired':line(d,[(47,33),(57,33)],EYE,1);line(d,[(71,33),(81,33)],EYE,1)
 else:line(d,[(46,32),(56,31)],EYE,1);line(d,[(71,31),(81,32)],EYE,1)
def blush(d,heavy=False):
 for x in (44,77):rect(d,(x,49,x+7,51 if not heavy else 54),PINK,None)
 if heavy:
  for x in (45,49,78,82):line(d,[(x,49),(x-2,53)],'#b86e7e',1)
def mouth(d,mode='smile'):
 if mode=='smile':line(d,[(59,53),(64,56),(69,53)],MOUTH,2)
 elif mode=='pout':ell(d,(61,52,67,57),'#d8868a',MOUTH);rect(d,(63,54,66,55),WHITE,None)
 elif mode=='laugh':poly(d,[(56,52),(72,52),(70,59),(64,62),(58,59)],EYE);rect(d,(59,53,69,55),WHITE,None);rect(d,(61,58,67,60),PINK,None)
 elif mode=='grin':poly(d,[(56,52),(72,50),(72,55),(69,59),(58,59)],WHITE,EYE);line(d,[(58,55),(71,54)],'#b5a1a0',1)
 elif mode=='flat':line(d,[(60,55),(68,55)],EYE,2)
 elif mode=='wave':line(d,[(57,55),(60,52),(63,56),(66,52),(70,55)],MOUTH,2)
 elif mode=='o':ell(d,(61,51,68,59),EYE);rect(d,(63,56,66,57),PINK,None)
 elif mode=='smirk':line(d,[(58,55),(64,56),(72,51)],MOUTH,2)
 elif mode=='frown':line(d,[(58,57),(64,52),(70,57)],MOUTH,2)
 elif mode=='fang':poly(d,[(58,52),(71,52),(69,57),(63,59)],EYE);poly(d,[(61,52),(64,52),(62,56)],WHITE,None)
def face_art(k):
 im=canvas();d=ImageDraw.Draw(im)
 modes={'smug':('flat','normal','raised','smirk'),'pout':('normal','normal','sad','pout'),'heart':('heart','heart','normal','smile'),'star':('star','star','normal','o'),'spiral':('spiral','spiral','raised','wave'),'side':('normal','normal','raised','flat'),'tired':('flat','flat','tired','o'),'frustrated':('normal','normal','angry','frown'),'laugh':('closed','closed','normal','laugh'),'puppy':('puppy','puppy','sad','pout'),'nervous':('wide','normal','sad','wave'),'blush':('normal','normal','normal','smile'),'dot':('dot','dot','tired','o'),'mischief':('flat','flat','angry','fang'),'brow':('wide','flat','raised','smirk'),'confused':('wide','normal','raised','o'),'shiver':('wide','wide','sad','wave'),'grin':('closed','normal','normal','grin'),'deadpan':('flat','flat','tired','flat'),'dizzy':('cross','cross','normal','o')}
 l,r,b,m=modes[k];brows(d,b);look=2 if k=='side' else -1 if k=='nervous' else 0;eye(d,45,36,l,look);eye(d,71,36,r,look);mouth(d,m)
 rect(d,(63,47,64,48),'#cc997c',None)
 if k in ('heart','puppy','blush','pout','laugh','mischief','grin'):blush(d,k=='blush')
 if k=='frustrated':
  line(d,[(47,46),(47,58)],'#77bfe7',3);line(d,[(80,46),(80,58)],'#77bfe7',3);rect(d,(46,54,47,57),'#e5f5ff',None)
 if k=='tired':
  line(d,[(45,49),(56,49)],'#a88da1',2);line(d,[(71,49),(82,49)],'#a88da1',2)
 if k=='nervous':
  poly(d,[(85,36),(89,42),(89,47),(85,49),(82,46),(82,42)],'#83c8e9','#4d8cac')
 if k=='confused':line(d,[(83,28),(87,26),(90,29),(88,33),(86,34)],'#88629d',2);rect(d,(85,37,87,39),'#88629d',None)
 if k=='shiver':
  for x in (44,77):rect(d,(x,49,x+7,52),'#bfd5e4',None)
  line(d,[(37,55),(34,58),(37,61)],'#a7d1df',1);line(d,[(91,55),(94,58),(91,61)],'#a7d1df',1)
 if k=='dizzy':
  for x,y in [(38,33),(88,32)]:
   line(d,[(x-2,y),(x+2,y)],'#d6a451',2);line(d,[(x,y-2),(x,y+2)],'#d6a451',2)
 return im
for id,name,rar,kind in F:add('face',id,name,rar);save(f'face-{id}.png',face_art(kind))

# 25 distinct hats and head accessories, with hand-shaped profiles and trim.
T=[
 ('bucket_hat','버킷 햇',0,'bucket'),('newsboy','뉴스보이 캡',1,'newsboy'),('ushanka','우샨카',2,'ushanka'),('fedora','클래식 페도라',1,'fedora'),('boater','스트로 보터',1,'boater'),
 ('sunhat','와이드 브림 선햇',2,'sunhat'),('top_hat','미니 실크햇',2,'top'),('bowler','볼러 햇',1,'bowler'),('chef_toque','셰프 토크',1,'chef'),('nurse_cap','너스 캡',1,'nurse'),
 ('aviator','빈티지 비행모',2,'aviator'),('kabuto','사무라이 투구',3,'kabuto'),('knight_helm','기사 투구',3,'knight'),('tricorn','해적 삼각모',2,'pirate'),('viking','뿔 헬멧',3,'viking'),
 ('antlers','사슴 뿔',2,'antlers'),('flower_ring','들꽃 화관',2,'flower'),('sprout','새싹 머리장식',0,'sprout'),('halo','천사의 헤일로',3,'halo'),('star_tiara','별자리 티아라',3,'tiara'),
 ('ribbon_bow','빅 리본 머리띠',1,'ribbon'),('mushroom_cap','버섯 모자',2,'mushroom'),('frog_hood','개구리 모자',2,'frog'),('nightcap','별무늬 수면모',1,'nightcap'),('graduation','학사모',2,'graduation')
]
def jewel(d,x,y,c='#efd67a'):
 poly(d,[(x,y-4),(x+4,y),(x,y+4),(x-4,y)],c,INK);rect(d,(x-1,y-2,x,y),'#fff5cb',None)
def star(d,x,y,size,c):
 poly(d,[(x,y-size),(x+2,y-2),(x+size,y-2),(x+3,y+1),(x+4,y+size),(x,y+3),(x-4,y+size),(x-3,y+1),(x-size,y-2),(x-2,y-2)],c,INK)
def hat_art(k):
 im=canvas();d=ImageDraw.Draw(im)
 if k=='bucket':
  poly(d,[(41,17),(43,6),(51,2),(77,2),(84,6),(87,17),(99,29),(91,34),(81,30),(47,30),(37,34),(29,29)],'#729a80');line(d,[(42,17),(86,17)],'#4d6d5a',3);line(d,[(34,28),(46,23),(82,23),(94,28)],'#a8c6a2',2);rect(d,(59,10,68,15),'#d5c59b')
 elif k=='newsboy':
  poly(d,[(33,21),(38,10),(51,4),(72,3),(85,7),(94,16),(91,24),(77,27),(39,26)],'#947c67');poly(d,[(40,24),(87,21),(98,26),(89,31),(58,31),(39,28)],'#6d574d');line(d,[(62,5),(61,24)],'#c4aa86',2);line(d,[(44,10),(50,20)],'#b39a7b',1);line(d,[(82,9),(76,21)],'#b39a7b',1);ell(d,(60,2,66,6),'#c5aa8a')
 elif k=='ushanka':
  poly(d,[(37,5),(48,1),(80,1),(91,6),(95,31),(91,42),(84,39),(83,24),(45,24),(44,39),(37,42),(33,31)],'#80634f');rect(d,(39,9,88,22),'#d6c3a4');rect(d,(40,24,47,39),'#c5ad8a');rect(d,(81,24,88,39),'#c5ad8a');forx=0;line(d,[(47,3),(47,9)],'#b49474',2);line(d,[(81,3),(81,9)],'#b49474',2)
 elif k=='fedora':
  poly(d,[(44,18),(46,3),(55,1),(64,5),(73,1),(82,3),(84,18),(96,23),(91,29),(74,26),(54,26),(37,29),(32,23)],'#706d78');rect(d,(44,14,84,19),'#34323a');line(d,[(48,6),(56,4),(64,8),(73,4),(80,6)],'#a7a4aa',2);rect(d,(77,14,81,18),'#dbbc75')
 elif k=='boater':
  rect(d,(43,3,85,20),'#d6b176');rect(d,(43,14,85,20),'#455a78');poly(d,[(30,21),(44,18),(84,18),(98,21),(96,27),(32,27)],'#e7c58a');line(d,[(36,23),(91,23)],'#a9814e',1);line(d,[(46,6),(82,6)],'#f7dba5',2)
 elif k=='sunhat':
  ell(d,(21,15,107,34),'#e5c78f');poly(d,[(40,19),(42,6),(51,1),(77,1),(86,6),(88,19)],'#e2bf80');rect(d,(42,14,86,20),'#bb7890');bow(d,88,18,'#b85f82');line(d,[(28,26),(100,26)],'#bb965f',2)
 elif k=='top':
  rect(d,(47,0,81,21),'#49334d');rect(d,(47,15,81,21),'#865a91');ell(d,(37,19,91,30),'#372b45');rect(d,(49,2,53,14),'#755a83',None);jewel(d,77,18,'#e6c67f')
 elif k=='bowler':
  ell(d,(41,1,87,29),'#454554');rect(d,(42,17,86,21),'#202232');ell(d,(31,20,97,28),'#343344');line(d,[(47,11),(52,5),(63,4)],'#777789',2)
 elif k=='chef':
  rect(d,(42,14,86,30),'#fff1db')
  for x in (42,53,65,77,86):
   ell(d,(x-9,0,x+9,19),'#fff9ec','#8f7f84')
  rect(d,(42,16,86,29),'#eee6d9','#8f7f84');line(d,[(46,25),(82,25)],'#c7b6a5',2)
 elif k=='nurse':
  poly(d,[(39,26),(44,6),(84,6),(89,26)],'#faf0e9');line(d,[(43,22),(85,22)],'#d8b9be',2);rect(d,(61,10,67,20),'#d77a8a',None);rect(d,(58,13,70,17),'#d77a8a',None)
 elif k=='aviator':
  poly(d,[(35,24),(37,10),(45,3),(83,3),(91,10),(93,24),(91,41),(84,43),(81,32),(47,32),(44,43),(37,41)],'#936a4e');rect(d,(40,17,88,22),'#cdb493');ell(d,(44,8,63,24),'#8ab9ca');ell(d,(65,8,84,24),'#8ab9ca');line(d,[(47,12),(56,10)],'#e5f6ef',2);line(d,[(68,12),(77,10)],'#e5f6ef',2)
 elif k=='kabuto':
  poly(d,[(35,25),(37,13),(47,5),(64,0),(81,5),(91,13),(93,25),(98,36),(88,39),(80,25),(48,25),(40,39),(30,36)],'#8b5666');line(d,[(35,25),(93,25)],'#ddb469',3);poly(d,[(53,13),(48,1),(57,5),(64,14),(71,5),(80,1),(75,13),(64,21)],'#e1bb6f');jewel(d,64,18,'#b05b77')
 elif k=='knight':
  poly(d,[(35,22),(37,11),(47,2),(80,2),(91,11),(93,22),(91,41),(84,42),(81,28),(47,28),(44,42),(37,41)],'#a7acbd');rect(d,(34,18,94,25),'#73778e');line(d,[(52,5),(52,17)],'#e5e7f0',2);line(d,[(64,4),(64,17)],'#dce0e8',2);line(d,[(76,5),(76,17)],'#e5e7f0',2);jewel(d,64,21,'#dcb06d')
 elif k=='pirate':
  poly(d,[(28,11),(43,17),(44,4),(64,9),(84,4),(85,17),(100,11),(95,31),(81,28),(47,28),(33,31)],'#443449');line(d,[(30,14),(43,20),(46,7),(64,12),(82,7),(85,20),(98,14)],'#d3ae75',2);ell(d,(59,15,69,23),'#eee2cb');rect(d,(61,22,67,25),'#eee2cb',None);rect(d,(61,18,62,19),INK,None);rect(d,(66,18,67,19),INK,None)
 elif k=='viking':
  ell(d,(40,2,88,29),'#85899d');rect(d,(37,19,91,28),'#c18e5c');poly(d,[(41,20),(28,20),(20,7),(28,11),(32,13),(41,10)],'#efe3bf');poly(d,[(87,20),(100,20),(108,7),(100,11),(96,13),(87,10)],'#efe3bf');line(d,[(63,3),(63,19)],'#cdd0df',3);jewel(d,64,23,'#d8c182')
 elif k=='antlers':
  rect(d,(37,24,91,28),'#73534c')
  for x,sign in ((43,-1),(85,1)):
   line(d,[(x,25),(x+sign*5,15),(x+sign*10,5)],'#836049',4);line(d,[(x+sign*5,15),(x+sign*14,13),(x+sign*18,5)],'#af855d',3);line(d,[(x+sign*7,10),(x+sign*4,2)],'#b18b60',3)
 elif k=='flower':
  line(d,[(35,23),(43,15),(54,13),(64,11),(74,13),(85,15),(93,23)],'#547b5a',5)
  for i,(x,y) in enumerate([(38,21),(48,15),(58,13),(69,13),(80,16),(90,21)]):
   c=['#df91ac','#f1ce8a','#d0a9e6'][i%3]
   for dx,dy in [(0,-3),(-3,0),(3,0),(0,3)]:ell(d,(x+dx-3,y+dy-3,x+dx+3,y+dy+3),c,'#906c82')
   ell(d,(x-2,y-2,x+2,y+2),'#f6d78b','#ab7d53')
 elif k=='sprout':
  line(d,[(64,18),(64,8),(60,4)],'#508954',3);poly(d,[(64,9),(57,1),(47,1),(49,8),(57,12)],'#7cba76');poly(d,[(65,9),(73,1),(82,1),(80,8),(71,13)],'#99cc8a')
 elif k=='halo':
  ell(d,(38,0,90,14),'#f5ce67','#96723e',2);ell(d,(44,4,84,10),'#00000000','#ffefb3',1);line(d,[(42,4),(56,1),(74,1),(86,4)],'#fff5b6',1)
 elif k=='tiara':
  poly(d,[(36,24),(40,16),(48,20),(53,9),(60,17),(64,1),(68,17),(75,9),(80,20),(88,16),(92,24),(89,28),(39,28)],'#e3c17a')
  for x,y in [(48,20),(64,14),(80,20)]:jewel(d,x,y,'#b4a2e9')
  star(d,64,4,4,'#fff0a1')
 elif k=='ribbon':
  line(d,[(36,24),(46,12),(63,8),(83,13),(92,24)],'#dba7ba',4);bow(d,63,7,'#bc6c99')
 elif k=='mushroom':
  poly(d,[(25,28),(28,17),(39,7),(54,1),(74,1),(89,7),(100,17),(103,28),(88,32),(40,32)],'#d56d75');ell(d,(35,13,47,22),'#f8e4bb','#bd6868');ell(d,(57,4,72,14),'#f8e4bb','#bd6868');ell(d,(80,14,92,24),'#f8e4bb','#bd6868');line(d,[(29,27),(99,27)],'#f6d3ae',3)
 elif k=='frog':
  ell(d,(34,4,94,34),'#79b88a');ell(d,(36,0,56,19),'#8fca94');ell(d,(72,0,92,19),'#8fca94');ell(d,(41,4,51,14),'#f4f3d9');ell(d,(77,4,87,14),'#f4f3d9');rect(d,(45,7,48,10),INK,None);rect(d,(81,7,84,10),INK,None);line(d,[(44,28),(54,23),(74,23),(84,28)],'#467956',2)
 elif k=='nightcap':
  poly(d,[(39,25),(43,11),(54,4),(68,0),(86,12),(97,0),(102,2),(99,19),(89,27),(77,24),(47,24)],'#67618f');rect(d,(38,23,89,28),'#d8cae7');ell(d,(96,0,104,8),'#f2e0c8')
  for x,y in [(56,11),(71,15),(83,19)]:star(d,x,y,3,'#f2d48e')
 elif k=='graduation':
  poly(d,[(38,14),(90,14),(90,28),(64,34),(38,28)],'#343347');poly(d,[(24,11),(64,0),(104,11),(64,24)],'#49465b');jewel(d,64,10,'#caa66c');line(d,[(64,10),(92,13),(96,28)],'#e4c36f',2);rect(d,(94,26,98,34),'#e4c36f')
 return im
for id,name,rar,kind in T:add('hat',id,name,rar);save(f'hat-{id}.png',hat_art(kind))
assert {k:sum(x['slot']==k for x in CATALOG) for k in ['hair','outfit','face','hat']}=={'hair':25,'outfit':25,'face':20,'hat':25}
assert len(PNG)==120 and len({i['id'] for i in CATALOG})==95
assert len(set(PNG.values()))==120, 'duplicate raster parts'
payload=json.dumps({'catalog':CATALOG,'png':PNG},ensure_ascii=False,separators=(',',':'))
(OUT/'expansion-v98.js').write_text('// Original GANGMINI pixel layers. Independent RGBA PNG images, embedded for fast loading.\nwindow.GangminiExpansion=Object.freeze('+payload+');\n',encoding='utf8')
print('Generated',len(CATALOG),'items;',len(PNG),'raster layers;',len(payload),'bytes')
# Development contact sheets, not part of the live site.
ref=ROOT/'ref'
if ref.exists():
 basehead=Image.open(ref/'base-head.png').convert('RGBA').resize((128,128),Image.Resampling.NEAREST)
 base=Image.open(ref/'base.png').convert('RGBA').resize((128,128),Image.Resampling.NEAREST)
 oldhair=Image.open(ref/'hair-front-short-purple.png').convert('RGBA').resize((128,128),Image.Resampling.NEAREST)
 oldface=Image.open(ref/'face-smile.png').convert('RGBA').resize((128,128),Image.Resampling.NEAREST)
 oldbody=Image.open(ref/'outfit-suit-set.png').convert('RGBA').resize((128,128),Image.Resampling.NEAREST)
 for slot in ('hair','outfit','face','hat'):
  items=[i for i in CATALOG if i['slot']==slot]
  sheet=Image.new('RGB',(5*180,math.ceil(len(items)/5)*166),'#eae5f0');d=ImageDraw.Draw(sheet)
  for i,it in enumerate(items):
   v=it['value'];img=canvas()
   layers=([PREVIEW[f'hair-back-{v}-purple.png']] if slot=='hair' else [])+[basehead,(PREVIEW[f'outfit-{v}-set.png'] if slot=='outfit' else oldbody),(PREVIEW[f'face-{v}.png'] if slot=='face' else oldface),(PREVIEW[f'hair-front-{v}-purple.png'] if slot=='hair' else oldhair)]+([PREVIEW[f'hat-{v}.png']] if slot=='hat' else [])
   for a in layers:img=Image.alpha_composite(img,a)
   big=img.resize((154,154),Image.Resampling.NEAREST);x=i%5*180+13;y=i//5*166;sheet.paste(big,(x,y),big);d.text((x,y+150),v[:24],fill='#382e48')
  preview=ROOT/'previews';preview.mkdir(exist_ok=True);sheet.save(preview/(slot+'.png'))
