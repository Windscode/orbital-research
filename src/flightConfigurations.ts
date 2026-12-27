import {mirRemoved} from './crew/mirConfiguration'
import type {ParkerConfiguration} from './parker/pose'

export type Configuration = {
  key:string
  label:string
  caption:string
  removed:string[]
  noseDegrees?:number
  parkerConfiguration?:ParkerConfiguration
}
type RecordSet={modes:Configuration[]; reading:[string,string]}

export const mtmParts=['service','solar','propulsion','mcam']
export const mioParts=['payload','mio-antenna']
export const mpoParts=['body','mpo-solar','radiator','antenna','mpo-mag','science']

export const wentian=['wentian','wt-airlock','wt-resource','wt-solar','wt-arm']
export const mengtian=['mengtian','mt-airlock','mt-platform','mt-resource','mt-solar']
export const flightConfigurations:Record<string, RecordSet>={
  'parker-solar-probe':{
    modes:[
      {key:'encounter',parkerConfiguration:'encounter',label:'近太阳 · 主翼收拢',caption:'主翼向后转 82°，缩进热盾阴影。翼尖小段相对主翼前折 7.4°，能从盾缘看到一部分太阳。82° 用于演示遮挡，未采用飞行遥测。',removed:[]},
      {key:'cruise',parkerConfiguration:'cruise',label:'巡航 · 向两侧展开',caption:'日距大于 0.7 AU 时，主翼展开到 0°，外段仍前折 7.4°。两幅示意共用同一朝向，省略巡航时绕翼长轴的转动。',removed:[]},
    ],reading:['读太阳翼工程师的说明','https://spectrum.ieee.org/how-the-parker-solar-probe-survives-close-encounters-with-the-sun']
  },
  soyuz:{
    modes:[
      {key:'approach',label:'三舱在轨',caption:'2021 年 4 月 9 日，联盟 MS-18 接近国际空间站。顶端是主动对接探杆，中段是返回舱，下端为仪器推进舱。',removed:[]},
      {key:'descent-module',label:'只看返回舱',caption:'从在轨模型隔离中舱，潜望镜和保温罩仍按接近时显示。真实返回还涉及分舱、抛罩与开伞等动作。',removed:['body','docking','kurs','service','solar','propulsion','dpo']},
    ],reading:['对照 MS-18 接近照片','https://www.nasa.gov/image-article/soyuz-ms-18-crew-ship-approaches-space-station/']
  },
  mir:{
    modes:[
      {key:'handover',label:'8 月 19 日交接',caption:'1996 年 8 月 19 日，联盟 TM-24 接上前端，TM-23 仍在量子一号后方。两船同时停靠至 9 月 2 日。',removed:mirRemoved('handover')},
      {key:'tm23',label:'8 月 18 日',caption:'进步 M-32 离开前端进入等待轨道。此时只有 TM-23 接在量子一号的后端。',removed:mirRemoved('tm23')},
      {key:'tm24',label:'9 月 2 日',caption:'TM-23 携三名乘员离开，留下前端的 TM-24。第二天，进步 M-32 从等待轨道返回，停靠后端。',removed:mirRemoved('tm24')},
    ],reading:['对照 NASA 构型图','https://ntrs.nasa.gov/api/citations/19990019365/downloads/19990019365.pdf#page=57']
  },
  'dragon-2':{
    modes:[
      {key:'approach',label:'接近空间站',caption:'Crew-13 · 2026.10.01。鼻锥打开，对接环、导航设备与前端 Draco 露出。开角按照片示意。',noseDegrees:105,removed:[]},
      {key:'launch',label:'发射',caption:'鼻锥闭合，保护前舱门和对接环。含非加压货舱与太阳电池的全船长约 8.1 m。',noseDegrees:0,removed:[]},
      {key:'deorbit',label:'离轨制动',caption:'参考 Crew-1 的返回顺序。货舱已分离，防热大底露出。鼻锥仍开着，前向推进器可用于制动。',noseDegrees:105,removed:['service']},
      {key:'entry',label:'再入前',caption:'参考 Crew-1 的返回顺序。制动后关闭鼻锥，覆盖对接环和前端推进器。图示未开伞状态。',noseDegrees:0,removed:['service']},
    ],
    reading:['对照返回时序','https://www.nasa.gov/blogs/spacestation/2021/05/02/crew-1-astronauts-in-final-hour-before-splashdown/']
  },
  'mars-express':{
    modes:[
      {key:'operational',label:'三杆展开',caption:'2005.06.19 · 7 米单极臂已在两天前展开，雷达当天首次试发。太阳翼取 12:00 UTC 遥测角，试发时刻未定。',removed:[]},
      {key:'packed',label:'展杆前',caption:'2005.04 · 雷达天线仍在收纳匣内。太阳翼已展开。为单看雷达变化，三种构型共用 6 月 19 日的翼角，省略匣门动作。',removed:['marsis-dipole','marsis-monopole']},
      {key:'dipole',label:'两臂展开',caption:'2005.06.15 · 5 月 10 日第一臂锁紧，6 月 14 日第二臂展开。7 米单极臂仍在匣内。翼角固定用于对照。',removed:['marsis-monopole']},
    ],
    reading:['对照三圈火山影像','#/research?view=hrsc']
  },
  rosetta:{
    modes:[
      {key:'combined',label:'分离前 · 携带菲莱',caption:'分离前 · 菲莱随船，支腿收拢',removed:[]},
      {key:'released',label:'分离后 · 母船',caption:'分离后 · 露出母船安装面，翼面和天线保持分离前姿态',removed:['philae']}
    ],
    reading:['量罗塞塔的翼展','#/vehicles?exhibit=scale&pair=rosetta,venus-express&basis=corners']
  },
  shenzhou:{
    modes:[
     {key:'mission',label:'手控对接前',caption:'2012.06.24 · 神舟九号已与天宫一号分开，准备手控对接。飞船仍有三舱，推进舱带一对太阳翼。',removed:[]},
     {key:'reentry',label:'返回舱再入',caption:'2012.06.29 · 轨道舱先分离，组合体制动并滑行后再分离推进舱。此时尚未开伞，防热大底仍在。',removed:['body','docking','sensors','service','propulsion','solar']}
    ],
    reading:['神舟九号档案','#/vehicles?read=vehicle%2Fshenzhou']
  },
  iss:{
    modes:[
     {key:'power-2026',label:'八组卷展翼',caption:'2026.11.05 · 最后一组卷展翼安装完成。保留原有八组太阳翼，未绘当日在轨飞船。',removed:[]},
     {key:'power-2021',label:'最初两组',caption:'2021.11.26 · 节点舱就位。P6 桁架已有两组卷展翼。仅比较常驻结构和供电升级。',removed:['irosa-2022','irosa-2023','irosa-2026']},
     {key:'power-2023',label:'增至六组',caption:'2023.06.15 · 第六组卷展翼安装完成。展开角度为示意，不能直接累加新旧太阳翼的额定功率。',removed:['irosa-2026']}
    ],
    reading:['国际空间站档案','#/vehicles?read=vehicle%2Fiss']
  },
  tiangong:{
    modes:[
     {key:'station',label:'T 字三舱',caption:'2022.11.03 · 梦天转位后。只比较留轨三舱的连接，省略来访飞船，翼角和机械臂位置为示意。',removed:[]},
     {key:'tianhe',label:'天和入轨',caption:'2021.04.29 · 天和核心舱入轨。两翼都在原安装位，姿态与展开状态为示意。',removed:[...wentian,...mengtian]},
     {key:'wentian',label:'问天转位',caption:'2022.09.30 · 问天从前向转至侧向，形成 L 字。仅保留长期舱段，未画来访飞船。',removed:mengtian}
    ],
    reading:['空间站档案','#/vehicles?read=vehicle%2Ftiangong']
  },
  'tianwen-2':{
    modes:[
     {key:'sample',label:'触碰采样',caption:'按公开展品和任务论文表示采样头。机械臂与三条支腿收拢，具体转角为示意。',removed:[]},
     {key:'capsule',label:'单看返回舱',caption:'单独观察返回舱外形。回程与再入回收仍为计划。',removed:['bus','solar-l','solar-r','hga','sampler','arm','legs','optics','propulsion']},
    ],
    reading:['首次采样与复飞','#/intelligence?read=briefing%2Ftianwen2-first-sample']
  },
  bepicolombo:{
    modes:[
     {key:'cruise',label:'巡航组合体',caption:'2026.09.03 前 · MTM 双翼与 MPO 自有单翼均展开，Mio 收在遮阳罩内。',removed:[]},
     {key:'capture',label:'水星入轨',caption:'2026.11.21 · MTM 已脱离。MPO、Mio 和遮阳罩仍相连。',removed:mtmParts},
     {key:'separated',label:'MPO 与空罩',caption:'2026.12.18 · Mio 独立飞行。ESA 判断 MOSIF 遮阳罩仍留在 MPO 上。',removed:[...mtmParts,...mioParts]},
     {key:'mio',label:'独立 Mio',caption:'2026.12.09 分离后 · 此示意保留收拢状态的线天线与磁强计伸杆。',removed:[...mtmParts,...mpoParts,'heatshield']},
    ],
    reading:['两次分离的证据','#/intelligence?view=missions&mission=bepicolombo']
  }
}

/** Angles between the stops represent a user experiment, not telemetry. */
export function dragonPosition(degrees:number, separated:boolean):Configuration {
  const stops=flightConfigurations['dragon-2'].modes
  const angle=Math.max(0,Math.min(105,Math.round(degrees)))
  if(!Number.isFinite(angle))return stops[0]
  const endpoint=stops.find(m=>m.noseDegrees===angle&&m.removed.includes('service')===separated)
  if(endpoint)return endpoint
  return {
    key:(separated?'capsule-':'cone-')+angle,
    label:'中间位置',
    noseDegrees:angle,
    caption:(separated?'货舱已分离。':'货舱在位。')+'转动单轴铰臂，观察对接环和前舱门。中间角度为假设值，未使用在轨机构遥测。',
    removed:separated?['service']:[],
  }
}
export function selectConfiguration(id:string,key?:string|null,part?:string){
 const choices=flightConfigurations[id]?.modes
 if(!choices)return
 if(id==='dragon-2'&&key){
  const match=/^(cone|capsule)-(\d{1,3})$/.exec(key)
  if(match&&Number(match[2])<=105){
    const pose=dragonPosition(Number(match[2]),match[1]==='capsule')
    return part&&pose.removed.includes(part)?choices[0]:pose
  }
 }
 const mode=choices.find(m=>m.key===key)
 return (mode&&(!part||!mode.removed.includes(part)))?mode:choices[0]
}
