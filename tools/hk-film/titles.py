"""Render transparent typesetting for FFmpeg at the delivery resolution."""
from PIL import Image, ImageFont, ImageDraw
from functools import lru_cache
import sys

W,H=720,1280
amber=(255,219,159)
paper=(255,252,244)

# Frame indices are shared with the editorial cuts; let key subtitles bridge cuts.
cards=[
    (60,1,'佐敦宵夜','先去麦文记吃碗云吞面'),
    (120,1,'佐敦宵夜','佳佳甜品吃完，散步去庙街'),
    (180,2,'坐上叮叮车','坚尼地城上车，坐到铜锣湾'),
    (255,2,'维港倒数','提前回尖沙咀，沿指示步行入场'),
    (360,3,'去迪士尼','欣澳站换乘迪士尼线'),
    (405,3,'去迪士尼','进园往左，先坐灰熊山矿车'),
    (480,3,'去迪士尼','从魔雪奇缘世界走回城堡看夜秀'),
    (540,4,'天星小轮','尖沙咀坐到中环，选上层靠窗'),
    (630,4,'太平山顶','花园道搭缆车，去卢吉道等日落'),
    (720,5,'九龙站返程','认准机场快线，别去西九龙高铁站'),
    (765,5,'九龙站返程','先确认能否市区托运，再去机场')
]

@lru_cache(None)
def font(n,serif):
    return ImageFont.truetype('Serif.otf' if serif else 'Sans.otf',n)

def ease(t):
    return 1-(1-min(1,max(0,t)))**3

def text(x,y,txt,size,color=paper,serif=False,center=False):
    face=font(size,serif)
    assert face.getlength(txt)<=W-92,txt
    pen.text((x,y),txt,font=face,anchor='mm' if center else 'lm',fill=(*color,255))

@lru_cache(2)
def scrim(bookend):
    shade=Image.new('RGBA',(W,H))
    draw=ImageDraw.Draw(shade)
    for y in range(H):
        d=min(1,max(0,(y-630)/470))
        a=23+104*max(0,1-abs(y-610)/390) if bookend else 201*d*d*(3-2*d)
        draw.line((0,y,W,y),fill=(3,12,22,int(a)))
    return shade

# Cache the held frames instead of drawing identical text 25 times per second.
@lru_cache(1)
def render(idx,age,word_age):
    bookend=idx<0
    layer=Image.new('RGBA',(W,H))
    global pen
    pen=ImageDraw.Draw(layer)
    if bookend:
        y=round(601+30*(1-ease(age/13)))
        text(360,y-91,'H O N G    K O N G',26,amber,center=True)
        text(360,y,'香港跨年' if idx==-1 else '香港，再会',96,paper,True,True)
        text(360,y+110,'五 天 四 晚   /   漫 游 指 南' if idx==-1 else '一 路 平 安',30,center=True)
    else:
        _,day,headline,tip=cards[idx]
        y=round(962+27*(1-ease(age/10)))
        text(50,y-82,'DAY   0'+str(day),25,amber)
        pen.line((181,y-82,181+int(54*ease(age/12)),y-82),fill=(*amber,255),width=2)
        text(46,y,headline,71,paper,True)
        text(50,1050+int(14*(1-ease(word_age/7))),tip,36)
        if idx==3:
            text(50,1113,'倒数安排以公告为准   ·   烟花摄于 2025 年春节',23,amber)
    return Image.alpha_composite(scrim(bookend),layer).tobytes()

for frame in range(900):
    if frame<60 or frame>=840:
        result=render(-1 if frame<60 else -2,min(13,frame%60),0)
    else:
        index=max(i for i,row in enumerate(cards) if row[0]<=frame)
        first=next(row[0] for row in cards if row[2]==cards[index][2])
        result=render(index,min(12,frame-first),min(7,frame-cards[index][0]))
    sys.stdout.buffer.write(result)
