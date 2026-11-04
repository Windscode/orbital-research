import {writeFile, readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const simulate=(solar,radioStart)=>{let e=60;const points=[[0,e]];let invalidSeconds=0;for(let t=0;t<5400;t++){const generation=t>=1800?solar:0;const load=35+(t>=radioStart&&t<radioStart+600?55:0);const deficit=Math.max(0,load-generation);if(deficit>60)invalidSeconds++;e+=(.9*Math.min(50,Math.max(0,generation-load))-deficit/.95)/3600;if((t+1)%60===0)points.push([(t+1)/60,e]);}return{points,e,min:Math.min(...points.map(p=>p[1])),invalidSeconds};};
const valid=simulate(80,2400),invalid=simulate(80,600),degraded=simulate(56,2400);
assert(Math.abs(valid.e-73.57456140350877)<1e-9);assert(Math.abs(valid.min-41.578947368421055)<1e-9);assert.equal(invalid.invalidSeconds,600);assert(Math.abs(degraded.e-51.3640350877193)<1e-9);
const X=t=>120+t/90*1150,Y=e=>640-e/80*380;
const curve=result=>result.points.map(([t,e],i)=>(i?'L':'M')+X(t).toFixed(3)+' '+Y(e).toFixed(3)).join(' ');
const txt=(x,y,value,fill='#aebfbe',size=22,anchor='start')=>'<text x="'+x+'" y="'+y+'" fill="'+fill+'" font-size="'+size+'" text-anchor="'+anchor+'">'+value+'</text>';
const horizontal=[0,20,40,60,80].map(e=>'<path d="M120 '+Y(e)+' H1270" stroke="#3a4e50" stroke-dasharray="4 7"/>'+txt(99,Y(e)+8,e,'#aebfbe',22,'end')).join('');
const ticks=[0,10,20,30,40,50,60,70,80,90].map(t=>'<path d="M'+X(t)+' 640 v8" stroke="#7a9292"/>'+txt(X(t),680,t,'#b2c2c0',22,'middle')).join('');
const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1400" height="900" viewBox="0 0 1400 900" role="img" aria-labelledby="title desc">'+
'<title id="title">90 分钟教学轨道：通信排程与电池储能</title><desc id="desc">初始60Wh，允许16至80Wh。前30分钟阴影，后60分钟日照。80W日照发电时，通信移到40至50分钟后最低41.579Wh、终值73.575Wh。阴影10至20分钟通信要求90W，超过60W放电上限，红色虚线仅为忽略上限的无效结果。发电退化至56W时，日照通信终值51.364Wh，每圈损失8.636Wh。</desc>'+
'<rect width="1400" height="900" fill="#101d21"/><g font-family="Microsoft YaHei,Arial,sans-serif">'+
txt(70,72,'通信排程与电池储能 · 三种工况','#edf2e6',38)+
txt(70,116,'90 min 教学轨道 · 0–30 min 阴影 · 30–90 min 日照 · 非真实航天器遥测','#bdcecc',23)+
txt(70,162,'初始 60 Wh   /   允许 16–80 Wh   /   充电效率 90%   /   放电效率 95%   /   母线放电上限 60 W','#bdcecc',22)+
'<rect x="120" y="260" width="'+(X(30)-120)+'" height="380" fill="#17282f"/><rect x="'+X(30)+'" y="260" width="'+(1270-X(30))+'" height="380" fill="#1d302e"/>'+
'<rect x="'+X(10)+'" y="260" width="'+(X(20)-X(10))+'" height="380" fill="#e27f72" opacity=".09"/>'+
horizontal+ticks+
txt(70,227,'储能 / Wh','#d5e2df',23)+txt(311,225,'阴影通信：90 W ＞ 60 W','#f1a292',22,'middle')+
txt(880,225,'日照通信：太阳阵供 80 W，电池补 10 W','#b8da9b',22,'middle')+
'<path d="M120 '+Y(16)+' H1270" stroke="#95a7a5" stroke-width="2" stroke-dasharray="10 8"/>'+txt(1248,Y(16)-12,'允许下限 16 Wh','#c0cecb',22,'end')+
'<path d="'+curve(invalid)+'" fill="none" stroke="#ed9989" stroke-width="4" stroke-dasharray="12 9"/>'+
'<path d="'+curve(degraded)+'" fill="none" stroke="#d9b67f" stroke-width="4"/>'+
'<path d="'+curve(valid)+'" fill="none" stroke="#b9d99a" stroke-width="5"/>'+
'<circle cx="'+X(30)+'" cy="'+Y(valid.min)+'" r="7" fill="#b9d99a"/>'+txt(X(30)+18,Y(valid.min)+74,'41.579 Wh','#d6e8c5',22)+
txt(1270,715,'时间 / min','#bdcecc',22,'end')+
'<rect x="70" y="744" width="402" height="100" rx="8" fill="#21382e"/>'+txt(90,777,'日照通信 · 80 W 发电','#cce5b0',24)+txt(90,818,'终值 '+valid.e.toFixed(3)+' Wh · 本圈可行','#e1e9dc',23)+
'<rect x="489" y="744" width="402" height="100" rx="8" fill="#3b2b29"/>'+txt(509,777,'阴影通信 · 虚线为无效对照','#f0aa9e',23)+txt(509,818,'忽略功率上限才得到 '+invalid.e.toFixed(3)+' Wh','#e4cfca',22)+
'<rect x="908" y="744" width="422" height="100" rx="8" fill="#373226"/>'+txt(928,777,'日照通信 · 56 W 退化发电','#e2c394',23)+txt(928,818,'终值 '+degraded.e.toFixed(3)+' Wh · 每圈 −'+(60-degraded.e).toFixed(3)+' Wh','#e3d7c4',22)+
txt(70,882,'常开 35 W；通信增加 55 W × 10 min。曲线由功率积分生成；未包含电压、温度与寿命模型。','#9fb4b1',22)+
'</g></svg>\n';
await writeFile(path.join(root,'public/images/diagrams/mission-energy.svg'),svg);
const mediaPath=path.join(root,'research/media-diagrams.json');const media=JSON.parse(await readFile(mediaPath,'utf8'));Object.assign(media.find(m=>m.id==='diagram-mission-energy'),{title:'90 分钟轨道的通信排程与储能对比',alt:'教学轨道初始60Wh，前30分钟阴影、后60分钟日照。日照通信方案最低41.579Wh、终值73.575Wh；阴影通信超过60W放电上限，红色虚线为忽略约束的无效对照；56W退化发电方案终值51.364Wh。',caption:'与电源预算正文使用相同输入：日照80W、常开35W、通信增加55W×10min。阴影通信请求90W，超过60W放电上限；改到日照后单圈可行。发电降至56W时每圈损失8.636Wh。曲线由分段功率积分生成，所有参数均为教学假设。',licenseNote:'本站原创矢量图；曲线按所列教学模型计算，不代表真实设备性能',verifiedOn:'2026-11-04'});await writeFile(mediaPath,JSON.stringify(media,null,2)+'\n');console.log({valid:{final:valid.e,min:valid.min},invalid:{finalIgnoringPowerLimit:invalid.e,invalidSeconds:invalid.invalidSeconds},degraded:{final:degraded.e}});
