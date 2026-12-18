from PIL import Image, ImageFont, ImageDraw
from functools import lru_cache
from pathlib import Path
import sys, math

# Draw transparent title frames. FFmpeg composites them with the live footage.
W,H=540,960
gold=(255,213,149)
ivory=(255,251,241)
@lru_cache(None)
def font(n,serif=False):
    return ImageFont.truetype('Serif.otf' if serif else 'Sans.otf',n)
def ease(t):
    return 1-(1-min(1,max(0,t)))**3
def ink(x,y,txt,size,c=ivory,anchor='lm',serif=False,alpha=1):
    scale=font(size,serif)
    if scale.getlength(txt)>476: scale=font(int(size*476/scale.getlength(txt)),serif)
    pen.text((x,y),txt,font=scale,anchor=anchor,fill=(*c,round(255*alpha)),stroke_width=0)
def line(x,y,l,c=gold,w=2):
    pen.line((x,y,x+l,y),fill=(*c,255),width=w)
def circle(x,y,r,c):
    pen.ellipse((x-r,y-r,x+r,y+r),fill=(*c,255))

# Day, day start and end, date, short name, chapter title and tips
chapters=[
 (1,60,180,'01 / 05','JORDAN','第一碗，去佐敦',['从佐敦站出发，步行去庙街','先吃一碗云吞面，再去喝糖水']),
 (2,180,360,'02 / 05','HONG KONG ISLAND','叮叮车慢游港岛',['坚尼地城上车，一路坐到铜锣湾','傍晚回尖沙咀，给步行多留点时间','维港倒数，跟着现场指引走']),
 (3,360,540,'03 / 05','LANTAU ISLAND','新年去迪士尼',['坐东涌线，在欣澳换乘迪士尼线','先玩灰熊山矿车，再逛迷离大宅','傍晚去魔雪奇缘世界，入夜看城堡秀']),
 (4,540,720,'04 / 05','CENTRAL','坐船去看日落',['从尖沙咀码头搭天星小轮到中环','上层靠窗，隔着海看港岛','去太平山顶，等整座城亮灯']),
 (5,720,840,'05 / 05','KOWLOON STATION','从九龙站出发',['先确认航班能否在市区办托运','搭机场快线，给安检留足时间'])
]
shade=Image.new('RGBA',(W,H))
s=ImageDraw.Draw(shade)
for y in range(H):
    t=y/H
    a=12+114*max(0,1-t/.25)**1.2+208*min(1,max(0,(t-.39)/.51))**1.12
    s.line((0,y,W,y),fill=(4,16,29,int(a)))
for frame in range(900):
    layer=shade.copy()
    g=Image.new('RGBA',(W,H))
    pen=ImageDraw.Draw(g)
    if frame<60 or frame>=840:
        end=frame>=840
        f=frame%60
        layer=Image.alpha_composite(layer,Image.new('RGBA',(W,H),(3,12,22,76)))
        y=round(466+18*(1-ease(f/14)))
        ink(270,y-78,'H  O  N  G      K  O  N  G',21,gold,'mm',alpha=ease(f/10))
        ink(270,y,'香港，再会' if end else '香港跨年',70,ivory,'mm',True,ease(f/11))
        w=round(51*ease(f/17))
        line(270-w,y+64,w*2)
        ink(270,y+111,'一路平安' if end else '五 天 四 晚    /    漫 游 指 南',24,ivory,'mm',alpha=ease((f-3)/14))
        if not end: ink(270,804,'KOWLOON     /     HONG KONG ISLAND',16,ivory,'mm')
        else:
            ink(270,783,'Bert Brothers   /   Smaty SHI   /   divlio',17,ivory,'mm')
            ink(270,812,'Michael Elleray   ·   素材出处见视频页',17,ivory,'mm')
    else:
        d,start,stop,date,place,title,tips=next(c for c in chapters if c[1]<=frame<c[2])
        f=frame-start
        # Variable-length chapter marks, positioned above player controls
        for i,(_,a,b,*rest) in enumerate(chapters):
            x=36+96*i
            line(x,71,84,(142,151,155),3)
            if frame>=a: line(x,71,round(84*min(1,(frame-a+1)/(b-a))),gold,3)
        ink(36,110,'DAY  0'+str(d),23,gold)
        ink(504,110,'H O N G   K O N G',17,ivory,'rm')
        k=f//60
        y=round(676+18*(1-ease(f/12)))
        line(36,y-57,round(34*ease(f/9)))
        ink(84,y-59,place,19,gold,alpha=ease(f/9))
        ink(34,y,'维港倒数' if d==2 and k==2 else title,53,ivory,'lm',True,ease((f+1)/10))
        ink(36,743+int(8*(1-ease(f%60/8))),tips[k],26,ivory,alpha=ease((f%60+1)/6))
        if d==2 and k==2: ink(36,807,'资料照片  /  2012 年春节',17,(210,220,224))
        if d==3 and k>0:
            for j,(name,x) in enumerate(zip(['灰熊山','迷离大宅','魔雪奇缘','城堡'],[42,181,320,456])):
                q=max(0,min(1,(f-60)/96*3))
                if j<3:
                    line(x,801,139,(143,150,157))
                    if q>j: line(x,801,int(139*min(1,q-j)))
                circle(x,801,5,gold if q>=j else ivory)
                ink(x-4,827,name,19,gold if q>=j else ivory,'lm' if not j else 'mm')
    sys.stdout.buffer.write(Image.alpha_composite(layer,g).tobytes())
