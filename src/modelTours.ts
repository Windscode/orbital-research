import {cabinStart,seatStart} from './cabinPath'
import type {ModelViewState,ViewPreset} from './modelView'

interface Tour {
  label:string
  state:Partial<ModelViewState>&{selected:string}
  direction?:ViewPreset
  focus?:string
}
type Story={steps:Tour[];reading?:[string,string]}
// Internal mode removes the outer blanket. The two instrument paths can
// then be inspected independently while keeping their native geometry.
const euclidFront=['instruments','secondary','frame']
const euclidBench=['baseplate','relays','dichroic']
const euclidVIS=['vis-fold','vis','fgs','vis-shutter']
const euclidNISP=['nisp','nisp-filters','nisp-grisms','nisp-array']
const euclidBus=['avionics','tank']
const ce6SensorSection=['body','legs','solar','propulsion','antenna','stage-2','docking','instruments','drill','drill-core','pcam','minerals','lrpr','dorn','inrri','nils']
export const modelTours:Record<string,Story>={
  juice:{
    reading:['用四只探针重建电场','#/research?view=rpwi'],
    steps:[
      {label:'从翼尖到翼尖',state:{selected:'solar',isolated:true}},
      {label:'近看一块电池板',focus:'solar',state:{selected:'solar',spot:'bank'}},
      {label:'遮阳的通信天线',focus:'antenna',state:{selected:'antenna',hidden:['rime']}},
      {label:'冷侧光学平台',focus:'instruments',state:{selected:'instruments',hidden:['rime']}},
      {label:'JANUS 入光口',focus:'instruments',state:{selected:'instruments',spot:'janus',hidden:['rime']}},
      {label:'固定两段与活动六段',focus:'rime',state:{selected:'rime',hidden:['solar','langmuir']}},
      {label:'四只朗缪尔探针',focus:'langmuir',state:{selected:'langmuir',hidden:['solar','rime','mag-boom','rpwi','jmag']}},
      {label:'三段磁强计臂',focus:'mag-boom',state:{selected:'mag-boom',hidden:['solar','rime']}},
      {label:'臂上的三只磁强计',focus:'jmag',state:{selected:'jmag'}},
      {label:'外侧磁通门',focus:'jmag',state:{selected:'jmag',spot:'outboard'}},
      {label:'电偶极子和搜索线圈',focus:'rpwi',state:{selected:'rpwi'}},
      {label:'两条标定线圈',focus:'jacs',state:{selected:'jacs',hidden:['antenna','solar','mga','rime','langmuir']}},
      {label:'中筒内的两只贮箱',focus:'propulsion',state:{selected:'propulsion',mode:'internal',isolated:true}},
    ],
  },
  'parker-solar-probe':{
    steps:[
      {label:'热盾迎日面',focus:'heatshield',state:{selected:'heatshield'}},
      {label:'六点支撑',focus:'truss',state:{selected:'truss',hidden:['heatshield','radiators','instruments','spc','spc-grids']}},
      {label:'四组水冷散热器',focus:'radiators',state:{selected:'radiators'}},
      {label:'双翼和盾缘',focus:'solar',state:{selected:'solar'}},
      {label:'翼尖前折 7.4°',focus:'solar',state:{selected:'solar',spot:'secondary'}},
      {label:'四根电鞭',focus:'instruments',state:{selected:'instruments'}},
      {label:'V1 隔热罩',focus:'instruments',state:{selected:'instruments',spot:'v1-root'}},
      {label:'尾杆与磁强计',focus:'boom',state:{selected:'boom'}},
      {label:'三轴搜索线圈',focus:'boom',state:{selected:'boom',spot:'scm'}},
      {label:'盾外太阳风杯',focus:'spc',state:{selected:'spc'}},
      {label:'杯口与限束孔',focus:'spc',state:{selected:'spc',spot:'cup-mouth'}},
      {label:'栅网与收集板',focus:'spc-grids',state:{selected:'spc-grids',isolated:true}},
      {label:'WISPR 双镜筒',focus:'wispr',state:{selected:'wispr'}},
      {label:'高能粒子探头',focus:'isois',state:{selected:'isois'}},
    ]
  },
  'landsat-1':{
    reading:['核对平台尺寸与 MSS 波段','#/vehicles?read=vehicle%2Flandsat-1'],
    steps:[
      {label:'从翼尖到翼尖',state:{selected:'solar'}},
      {label:'姿控箱下的开放桁架',focus:'frame',state:{selected:'frame'}},
      {label:'壳内的四个反作用轮',focus:'avionics',state:{selected:'avionics',mode:'internal',spot:'wheels'}},
      {label:'仪器环与周向安装格',focus:'body',state:{selected:'body',spot:'ring'}},
      {label:'一台扫描仪与三台相机',focus:'instruments',state:{selected:'instruments'}},
    ],
  },
  orion:{
    reading:['对照猎户座构型','#/vehicles?read=vehicle%2Forion'],
    steps:[
      {label:'四翼与双轴翼根',focus:'solar',state:{selected:'solar'}},
      {label:'转接段的光学导航相机',focus:'cameras',state:{selected:'cameras',spot:'opnav'}},
      {label:'翼端相机朝向飞船',focus:'cameras',state:{selected:'cameras',spot:'wing-1'}},
      {label:'翼端、舱盖与转接段',focus:'cameras',state:{selected:'cameras',spot:'layout'}},
      {label:'四个座位与操纵台',focus:'cabin',state:{selected:'cabin',isolated:true}},
      {label:'服务舱里的贮箱',focus:'tanks',state:{selected:'tanks',mode:'internal'}},
      {label:'单独看烧蚀热盾',focus:'heatshield',state:{selected:'heatshield',isolated:true}},
    ],
  },
  'viking-1-lander':{
    reading:['用双相机测量采样沟与岩脊','#/research?view=viking-stereo'],
    steps:[
      {label:'双目基线',state:{selected:'cameras'},focus:'cameras'},
      {label:'扫描窗口',state:{selected:'cameras',isolated:true,spot:'windows'},focus:'cameras'},
      {label:'三只脚垫',state:{selected:'footpads',hidden:['sampler','collector']},focus:'footpads'},
      {label:'吸能支腿',state:{selected:'legs',hidden:['sampler','collector','tank','shields','service']},focus:'legs'},
      {label:'第 280 日伸臂',state:{selected:'sampler'},focus:'sampler'},
      {label:'采集头与反铲',state:{selected:'collector',isolated:true},focus:'collector'},
      {label:'甲板样品入口',state:{selected:'instruments',hidden:['antenna','sampler','collector']},focus:'instruments'},
      {label:'下降喷口',state:{selected:'propulsion',hidden:['sampler','collector']},focus:'propulsion'},
      {label:'取下防风罩',state:{selected:'service',hidden:['shields','antenna']},focus:'service'},
    ],
  },
  iss:{
    reading:['查 1B 通道的分流电流','#/research?view=iss-power&channel=1B'],
    steps:[
      {label:'前向对接环 IDA-2',state:{selected:'docking',spot:'ida2'},focus:'docking'},
      {label:'天顶对接环 IDA-3',state:{selected:'docking',spot:'ida3'},focus:'docking'},
      {label:'三个加压转接段',state:{selected:'docking',spot:'pma',isolated:true},focus:'docking'},
      {label:'穹顶舱的七扇窗',state:{selected:'cupola'},focus:'cupola'},
      {label:'移动基座与机械臂',state:{selected:'canadarm'},focus:'canadarm'},
      {label:'气闸与舱门',state:{selected:'quest'},focus:'quest'},
      {label:'原有八组太阳翼',state:{selected:'solar',isolated:true},focus:'solar'},
      {label:'1B 主翼与卷展翼',state:{selected:'irosa-2023',spot:'wing-1b'},focus:'irosa-2023'},
      {label:'两侧热控散热器',state:{selected:'radiators'},focus:'radiators'},
    ],
  },
  mir:{
    reading:['复算太阳翼电量','#/research?view=mcsa'],
    steps:[
      {label:'前端节点',state:{selected:'docking',hidden:['solar','instruments','kvant-2','kristall','shuttle-dock','spektr']},focus:'docking'},
      {label:'后端 TM-23',state:{selected:'tm23',hidden:['solar','mcsa','propulsion']},focus:'tm23'},
      {label:'前端 TM-24',state:{selected:'tm24',hidden:['instruments','kvant-2']},focus:'tm24'},
      {label:'核心舱内部',state:{selected:'crew',isolated:true},focus:'crew'},
      {label:'航天飞机对接舱',state:{selected:'shuttle-dock'},focus:'shuttle-dock'},
      {label:'光谱号四翼',state:{selected:'spektr',isolated:true},focus:'spektr'},
      {label:'美俄合作太阳翼',state:{selected:'mcsa',isolated:true},focus:'mcsa'},
      {label:'舱外桁架',state:{selected:'propulsion',hidden:['solar','mcsa','spektr','kvant-2']},focus:'propulsion'},
    ]
  },
  'vostok-1':{
    reading:['与联盟号比较尺寸','#/vehicles?exhibit=scale&pair=vostok-1,soyuz'],
    steps:[
      {label:'三处舱盖',state:{selected:'crew'},focus:'crew'},
      {label:'球壳的开口',state:{selected:'heatshield',isolated:true},focus:'heatshield'},
      {label:'对地定向',state:{selected:'vzor',hidden:['crew','heatshield','antenna','recovery']},focus:'vzor'},
      {label:'弹射座椅与回收伞',state:{selected:'recovery',isolated:true},focus:'recovery'},
      {label:'仪表板与摄像机',state:{selected:'avionics',isolated:true},focus:'avionics'},
      {label:'舱间球瓶',state:{selected:'tanks',hidden:['crew','heatshield','antenna','avionics','vzor','recovery']},focus:'tanks'},
      {label:'冷气姿控',state:{selected:'attitude'},focus:'attitude'},
      {label:'制动装置',state:{selected:'propulsion',isolated:true},focus:'propulsion'},
    ]
  },
  soyuz:{
    reading:['与东方一号比较尺寸','#/vehicles?exhibit=scale&pair=soyuz,vostok-1'],
    steps:[
      {label:'对接探杆',state:{selected:'docking'},focus:'docking'},
      {label:'交会天线',state:{selected:'kurs',hidden:['solar','dpo']},focus:'kurs'},
      {label:'返回舱外形',state:{selected:'crew',isolated:true},focus:'crew'},
      {label:'三人座椅',state:{selected:'cabin',isolated:true},focus:'cabin'},
      {label:'乘员视角',state:{selected:'cabin',cabin:seatStart}},
      {label:'伞包与着陆火箭',state:{selected:'recovery',isolated:true},focus:'recovery'},
      {label:'主机与贮箱',state:{selected:'propulsion',isolated:true},focus:'propulsion'},
      {label:'姿控推力器',state:{selected:'dpo',hidden:['solar']},focus:'dpo'},
      {label:'太阳翼框架',state:{selected:'solar'},focus:'solar'},
    ]
  },
  maven:{
    reading:['核对 MAVEN 姿态与磁场','#/research?view=momag&frame=py&row=278'],
    steps:[
      {label:'从机腹看鸥翼的折角',focus:'solar',state:{selected:'solar',hidden:['lpw','lpw-tip']}},
      {label:'主探头在 +Y 翼尖',focus:'mag',state:{selected:'mag'}},
      {label:'移开外罩看双环芯',focus:'mag-core',state:{selected:'mag-core',isolated:true,mode:'internal'}},
      {label:'另一侧的副探头',focus:'mag-my',state:{selected:'mag-my'}},
      {label:'两支长杆伸到哪儿',focus:'lpw',state:{selected:'lpw',hidden:['solar','mag','mag-core','mag-my']}},
      {label:'40 厘米的朗缪尔探针',focus:'lpw-tip',state:{selected:'lpw-tip',isolated:true}},
      {label:'转动机身对准地球',focus:'antenna',state:{selected:'antenna',hidden:['solar','mag','mag-core','mag-my','lpw','lpw-tip']}},
      {label:'载荷平台的两个转轴',focus:'app',state:{selected:'app'}},
      {label:'临边口与天底口',focus:'iuvs',state:{selected:'iuvs'}},
      {label:'质谱仪的采样入口',focus:'ngims',state:{selected:'ngims'}},
      {label:'四台飞轮如何布置',focus:'wheels',state:{selected:'wheels',hidden:['body','solar','mag','mag-core','mag-my']}},
      {label:'承力筒里的肼箱',focus:'tank',state:{selected:'tank',hidden:['body','separation','solar','mag','mag-core','mag-my','lpw','lpw-tip','antenna']}},
      {label:'火星捕获与环火修轨',focus:'propulsion',state:{selected:'propulsion',hidden:['solar','mag','mag-core','mag-my','lpw','lpw-tip','swea']}},
    ]
  },
  'tianwen-1':{
    reading:['对齐天问与 MAVEN 的磁场','#/research?view=momag'],
    steps:[
      {label:'三段伸杆的展开方向',focus:'momag',state:{selected:'momag',hidden:['solar','mosir']}},
      {label:'两只探头相距 90 厘米',focus:'fluxgates',state:{selected:'fluxgates',isolated:true}},
      {label:'两对正交的雷达天线',focus:'mosir',state:{selected:'mosir',hidden:['solar','momag','fluxgates','antenna']}},
      {label:'两台相机看向火星',focus:'instruments',state:{selected:'instruments',hidden:['mosir']}},
      {label:'高分相机的错列焦面',focus:'hiric-fpa',state:{selected:'hiric-fpa',isolated:true,mode:'internal'}},
      {label:'光谱仪的狭长入口',focus:'mms',state:{selected:'mms',hidden:['mosir']}},
      {label:'顶部的粒子入口',focus:'minpa',state:{selected:'minpa',hidden:['mosir','relay']}},
      {label:'背侧的粒子望远镜',focus:'mepa',state:{selected:'mepa',hidden:['solar','antenna','mosir']}},
      {label:'对地反射面与馈源',focus:'antenna',state:{selected:'antenna',hidden:['mosir','solar']}},
      {label:'着陆巡视器分离以后',focus:'separation',state:{selected:'separation',hidden:['mosir','solar','momag','fluxgates','antenna']}},
      {label:'主机与 20 台小推力器',focus:'propulsion',state:{selected:'propulsion',hidden:['solar','mosir','antenna','momag','fluxgates']}},
    ]
  },
  zhurong:{
    reading:['比较两段火星雷达回波','#/research?view=roper'],
    steps:[
      {label:'朝前上方的低频天线',focus:'roper',state:{selected:'roper',hidden:['solar']}},
      {label:'两种离地高度',focus:'roper-high',state:{selected:'roper-high',hidden:['roper','wheels']}},
      {label:'十字极化天线',focus:'roper-high',state:{selected:'roper-high',spot:'polarization',mode:'internal',isolated:true}},
      {label:'270 毫米双目基线',focus:'instruments',state:{selected:'instruments'}},
      {label:'桅杆上的两台磁强计',focus:'romag',state:{selected:'romag',hidden:['instruments','weather','solar']}},
      {label:'看指向镜的倾角',focus:'marscode',state:{selected:'marscode'}},
      {label:'转向车尾的标样',focus:'standard',state:{selected:'standard',hidden:['solar','frame','instruments','romag','weather','antenna']}},
      {label:'两扇集热窗',focus:'thermal',state:{selected:'thermal',hidden:['frame','romag','weather','instruments','antenna','solar']}},
      {label:'安装板里的蓄热层',focus:'thermal',direction:'bottom',state:{selected:'thermal',spot:'storage',isolated:true,mode:'internal'}},
      {label:'前中轮共用副摇臂',focus:'suspension',state:{selected:'suspension',hidden:['solar','body','thermal','roper','roper-high','frame','instruments','romag','weather','marscode','standard','antenna']}},
      {label:'看轮刺与辐条',focus:'wheels',state:{selected:'wheels',isolated:true}},
    ],
  },
  'change-3':{
    reading:['对照视场中心与五颗恒星','#/research?view=change3'],
    steps:[
      {'label':'玉兔驶离后的空悬梯','focus':'transfer','state':{'selected':'transfer'}},
      {'label':'十字隔板间的四只贮箱','focus':'tank','state':{'selected':'tank','hidden':['body','pressurant','legs','attitude','payload','transfer','solar','antenna','tcam','instruments','gnc','euv','lut','lut-mirror','lut-optics','lut-ccd']}},
      {'label':'双轴转镜怎样指星','focus':'lut-mirror','state':{'selected':'lut-mirror','isolated':true}},
      {'label':'沿两条光线看三次反射','focus':'lut-optics','state':{'selected':'lut-optics','hidden':['body','frame','tank','pressurant','legs','propulsion','attitude','payload','transfer','solar','antenna','tcam','instruments','gnc','euv','lut']}},
      {'label':'13.312 毫米的感光区','focus':'lut-ccd','state':{'selected':'lut-ccd','isolated':true,'mode':'internal'}},
    ],
  },
  'change-6':{
    reading:['分解月表负离子谱','#/research?view=nils'],
    steps:[
      {label:'两种表取工具',focus:'instruments',state:{selected:'instruments',isolated:true}},
      {label:'钻孔旁的十二副天线',focus:'lrpr',state:{selected:'lrpr',hidden:['legs','solar']}},
      {label:'钻杆中的取芯袋',focus:'drill-core',state:{selected:'drill-core',mode:'internal',isolated:true}},
      {label:'265 毫米双目基线',focus:'pcam',state:{selected:'pcam'}},
      {label:'NILS 入口与散热板',focus:'nils',state:{selected:'nils'}},
      {label:'负离子转过 127°',focus:'nils-selector',state:{selected:'nils-selector',mode:'internal',hidden:ce6SensorSection}},
      {label:'30 毫米飞行区',focus:'nils-tof',state:{selected:'nils-tof',mode:'internal',hidden:ce6SensorSection}},
      {label:'DORN 的两排入口',focus:'dorn',state:{selected:'dorn'}},
      {label:'月轨交会的三根连杆',focus:'docking',state:{selected:'docking'}},
      {label:'移开上升器看反射器',focus:'inrri',state:{selected:'inrri',hidden:['stage-2','docking']}},
    ],
  },
  herschel:{
    reading:['比较两台望远镜的星图','#/research?view=submm&field=polaris'],
    steps:[
      {label:'副镜与六杆',focus:'primary',state:{selected:'secondary',hidden:['sunshade','solar','shade-frame']}},
      {label:'连续主镜',state:{selected:'primary',isolated:true}},
      {label:'十二块镜背',state:{selected:'rear-ribs',mode:'internal',isolated:true}},
      {label:'遮阳屏两面',state:{selected:'sunshade',hidden:['bus','hifi-lo','cryostat','primary','secondary','hexapod','mirror-blanket','rear-ribs','helium-tank','shields','instruments','spire','pmw']}},
      {label:'超流氦主箱',state:{selected:'helium-tank',isolated:true,mode:'internal'}},
      {label:'共用光学台',state:{selected:'instruments',mode:'internal',hidden:['bus','sunshade','solar','shade-frame','hifi-lo','cryostat','shields','helium-tank','primary','rear-ribs','mirror-blanket','secondary','hexapod']}},
      {label:'HIFI 本振',state:{selected:'hifi-lo',isolated:true}},
      {label:'SPIRE 焦面',focus:'spire',state:{selected:'spire',mode:'internal',hidden:['bus','sunshade','solar','shade-frame','hifi-lo','cryostat','shields','helium-tank','primary','rear-ribs','mirror-blanket','secondary','hexapod','instruments']}},
      {label:'88 个测光通道',state:{selected:'pmw',mode:'internal',isolated:true}},
    ],
  },
  planck:{
    reading:['比较两台望远镜的星图','#/research?view=submm'],
    steps:[
      {label:'低前缘开口',state:{selected:'baffle'}},
      {label:'主镜与副镜',state:{selected:'primary',hidden:['baffle','solar','bus','vg1','vg2','vg3']}},
      {label:'副镜的切口',state:{selected:'secondary',isolated:true}},
      {label:'双仪器焦面',focus:'lfi',state:{selected:'lfi',hidden:['baffle','primary','secondary','vg1','vg2','vg3','bus','solar','structure','cryo']}},
      {label:'36 只高频馈源',state:{selected:'focal-plane',isolated:true}},
      {label:'三级热屏',state:{selected:'vg3',hidden:['baffle','primary','secondary','focal-plane','lfi']}},
      {label:'向阳电池阵',state:{selected:'solar'}},
    ],
  },
  gaia:{
    reading:['重放双视场过境','#/research?view=gaia'],
    steps:[
      {label:'两个入光口',state:{selected:'thermal-tent',hidden:['sunshield','solar']}},
      {label:'俯看光学台',state:{selected:'optical-bench',mode:'internal'}},
      {label:'前视三反',state:{selected:'primary-p',mode:'internal',hidden:['optical-bench','primary-f','secondary-f','tertiary-f','relay','focal-plane']}},
      {label:'后视三反',state:{selected:'primary-f',mode:'internal',hidden:['optical-bench','primary-p','secondary-p','tertiary-p','relay','focal-plane']}},
      {label:'两面合束镜',state:{selected:'combiner',mode:'internal',isolated:true}},
      {label:'共用折转镜',state:{selected:'relay',mode:'internal',hidden:['optical-bench','primary-p','primary-f','secondary-p','secondary-f','tertiary-p','tertiary-f','combiner']}},
      {label:'106 片 CCD',state:{selected:'focal-plane',mode:'internal',isolated:true}},
      {label:'十四面相控阵',focus:'phased-array',state:{selected:'phased-array'}},
    ],
  },
  gemini:{
    reading:['双子座 8 号与阿金纳','#/vehicles?read=vehicle%2Fgemini'],
    steps:[
      {label:'与目标级对接的一端',focus:'docking',state:{selected:'docking'}},
      {label:'两席和中控面板',focus:'cabin',state:{selected:'cabin',isolated:true,mode:'internal'}},
      {label:'出舱背包仍在舱尾',focus:'eva',state:{selected:'eva'}},
      {label:'在轨姿控的 8 号工位',focus:'oams-8',state:{selected:'oams-8',isolated:true}},
      {label:'返回姿控的两环喷口',focus:'rcs',state:{selected:'rcs',isolated:true}},
      {label:'四台制动火箭',focus:'retro',state:{selected:'retro',isolated:true,mode:'internal'}},
    ],
  },
  mercury:{
    reading:['友谊 7 号档案','#/vehicles?read=vehicle%2Fmercury'],
    steps:[
      {label:'舱门与观察窗',focus:'crew',state:{selected:'crew'}},
      {label:'单人座舱',focus:'cabin',state:{selected:'cabin',isolated:true,mode:'internal'}},
      {label:'向地球看的潜望镜',focus:'periscope',state:{selected:'periscope',isolated:true,mode:'internal'}},
      {label:'制动火箭组件',focus:'propulsion',state:{selected:'propulsion',isolated:true,mode:'internal'}},
      {label:'防热盾',focus:'heatshield',state:{selected:'heatshield',isolated:true,mode:'internal'}},
    ],
  },
  juno:{
    reading:['重排木卫三的色带','#/research?view=junocam'],
    steps:[
      {label:'找出三段短翼',direction:'top',state:{selected:'solar'}},
      {label:'相距两米的磁强计',focus:'mag',state:{selected:'mag'}},
      {label:'四台相机穿过支板',focus:'asc',state:{selected:'asc'}},
      {label:'六副微波天线',focus:'mwr',state:{selected:'mwr',isolated:true}},
      {label:'侧视的 JunoCam',focus:'junocam',state:{selected:'junocam'}},
      {label:'滤色条放大 12 倍',focus:'junocam-ccd',state:{selected:'junocam-ccd',mode:'internal',isolated:true}},
      {label:'钛舱里的电子设备',focus:'vault',state:{selected:'vault',mode:'xray',isolated:true}},
      {label:'六个球形贮箱',direction:'top',focus:'tanks',state:{selected:'tanks',mode:'internal',isolated:true}},
      {label:'机腹 V 形偶极子',direction:'bottom',focus:'waves',state:{selected:'waves',hidden:['solar','mag','asc']}},
    ],
  },
  'dragon-2':{
    steps:[
      {label:'鼻锥铰臂',focus:'nose',state:{selected:'nose'}},
      {label:'软捕获环',focus:'docking',state:{selected:'docking'}},
      {label:'四座舱内',focus:'cabin',state:{selected:'cabin',isolated:true}},
      {label:'八台逃逸发动机',focus:'escape',state:{selected:'escape',mode:'xray'}},
      {label:'防热大底',focus:'heatshield',state:{selected:'heatshield',isolated:true}},
    ],
    reading:['飞船档案','#/vehicles?read=vehicle%2Fdragon-2']
  },
  'mars-express':{
    reading:['核对九线阵时刻','#/research?view=hrsc'],
    steps:[
      {label:'机身与仪器甲板',state:{selected:'bus',hidden:['solar','marsis-dipole','marsis-monopole']}},
      {label:'雷达收纳匣',state:{selected:'radar-box'},focus:'radar-box'},
      {label:'太阳翼与转轴',state:{selected:'solar',hidden:['marsis-dipole','marsis-monopole']}},
      {label:'扫描与圆镜头',state:{selected:'hrsc'},focus:'hrsc'},
      {label:'三板九线阵',state:{selected:'hrsc-ccd',isolated:true,mode:'internal'}},
      {label:'双星敏感器',state:{selected:'adcs',hidden:['solar','marsis-dipole','marsis-monopole']},focus:'adcs'},
      {label:'双箱与四轮',state:{selected:'tanks',mode:'internal',hidden:['bus']},focus:'tanks'},
      {label:'主机与八喷口',state:{selected:'propulsion',isolated:true}}
    ]
  },
  euclid:{
    reading:['核对遮挡与像元','#/vehicles?read=vehicle%2Feuclid'],
    steps:[
      {label:'主镜偏心孔',state:{selected:'instruments',mode:'internal',hidden:[...euclidBus,...euclidVIS,...euclidNISP,'relays','dichroic']}},
      {label:'后腔分光',focus:'dichroic',state:{selected:'dichroic',mode:'internal',hidden:[...euclidBus,...euclidFront]}},
      {label:'VIS 与导星',state:{selected:'vis',mode:'internal',hidden:[...euclidBus,...euclidFront,...euclidBench,...euclidNISP,'vis-fold','vis-shutter']}},
      {label:'近红外双轮',state:{selected:'nisp',mode:'internal',hidden:[...euclidBus,...euclidFront,...euclidBench,...euclidVIS]}},
      {label:'光栅棱镜与空位',state:{selected:'nisp-grisms',isolated:true}},
      {label:'16 片近红外探测器',state:{selected:'nisp-array',isolated:true}},
      {label:'太阳面与天线',state:{selected:'solar'}}
    ]
  },
  'new-horizons':{
    reading:['测量冥王星的盘面','#/research?view=pluto'],
    steps:[
      {label:'仪器面与镜盖',state:{selected:'instruments',hidden:['service']},direction:'front'},
      {label:'舱内反射镜组',state:{selected:'mirrors',isolated:true},direction:'iso',focus:'mirrors'},
      {label:'Ralph 与 Alice',state:{selected:'ralph',hidden:['antenna','service']},direction:'iso',focus:'ralph'},
      {label:'三层天线',state:{selected:'antenna',hidden:['service']},direction:'iso',focus:'antenna'},
      {label:'粒子仪入口',state:{selected:'plasma',isolated:true},direction:'front',focus:'plasma'},
      {label:'十二片探测膜',state:{selected:'dust',isolated:true},direction:'bottom',focus:'dust'},
      {label:'两片参考膜',state:{selected:'dust',spot:'reference',isolated:true},direction:'top',focus:'dust'},
      {label:'两对大喷口',state:{selected:'propulsion',isolated:true},direction:'iso',focus:'propulsion'},
      {label:'单台电源',state:{selected:'service',isolated:true},direction:'iso',focus:'service'}
    ]
  },
  cassini:{
    reading:['重算穿环射线','#/research?view=rings&radius=107000&band=X&geometry=1'],
    steps:[
      {label:'两只磁测头',state:{selected:'mag',hidden:['rpws']},direction:'right'},
      {label:'三根电天线',state:{selected:'rpws',hidden:['mag']},direction:'front'},
      {label:'天线与馈源',state:{selected:'antenna',hidden:['rpws','mag','payload']},focus:'antenna'},
      {label:'两台相机',state:{selected:'instruments',hidden:['mag','rpws','payload']},direction:'front',focus:'instruments'},
      {label:'四个滤光轮',state:{selected:'filters',isolated:true},focus:'filters'},
      {label:'移开惠更斯号',state:{selected:'support',hidden:['payload','mag','rpws']},direction:'right',focus:'support'},
      {label:'串列贮箱',state:{selected:'tank',isolated:true},focus:'tank'},
      {label:'主备发动机',state:{selected:'propulsion',hidden:['mag','rpws','payload','rcs','service','support']},focus:'propulsion'},
      {label:'三台电源',state:{selected:'service',isolated:true},direction:'bottom'}
    ]
  },
  huygens:{
    reading:['对照三路同时曝光','#/research?view=disr'],
    steps:[
      {label:'先移开背罩',state:{selected:'relay',hidden:['back-cover']},direction:'top'},
      {label:'再抛前盾',state:{selected:'fore-inlets',hidden:['front-shield','back-cover']},direction:'bottom'},
      {label:'三路成像窗口',state:{selected:'disr',hidden:['front-shield','back-cover']},direction:'iso',focus:'disr'},
      {label:'实验平台底面',state:{selected:'instrument-deck',hidden:['front-shield','back-cover','descent-module','relay','disr']},direction:'bottom',focus:'instrument-deck'}
    ]
  },
  jwst:{
    reading:['从主镜追到精跟踪镜','#/lab?experiment=webb&view=rays'],
    steps:[
      {label:'十二段与两翼',state:{selected:'instruments',hidden:['heatshield','spreaders','trim','body','propulsion','solar','antenna','avionics','tower','radiators','backplane','frame','nircam','nirspec','miri','niriss']},direction:'front'},
      {label:'镜翼背后的调节器',state:{selected:'wing-v2-plus',isolated:true}},
      {label:'三镜与精跟踪镜',state:{selected:'aft-optics',isolated:true}},
      {label:'科学仪器取光口',state:{selected:'nircam',hidden:['instruments','wing-v2-minus','wing-v2-plus','frame','aos','aft-optics','heatshield','spreaders','trim','body','propulsion','solar','antenna','avionics','tower','radiators','backplane']}},
      {label:'五层遮阳膜',state:{selected:'heatshield',isolated:true}},
      {label:'朝阳侧平台',state:{selected:'body',hidden:['instruments','wing-v2-minus','wing-v2-plus','frame','aos','aft-optics','backplane','radiators','nircam','nirspec','miri','niriss','heatshield','spreaders','trim']}}
    ]
  },
  'osiris-rex':{
    reading:['重放采样现场','#/research?view=bennu'],
    steps:[
      {label:'展开的双翼',state:{selected:'solar'},direction:'top'},
      {label:'机械臂',state:{selected:'tagsam-arm',hidden:['solar']},focus:'tagsam-arm'},
      {label:'环形取样头',state:{selected:'tagsam-head',isolated:true}},
      {label:'三台相机',state:{selected:'ocams',isolated:true}},
      {label:'返回舱',state:{selected:'src',isolated:true}}
    ]
  },
  dawn:{
    reading:['比较翼展','#/vehicles?exhibit=scale&pair=dawn,osiris-rex'],
    steps:[
      {label:'翼面与平台',state:{selected:'solar'},direction:'top'},
      {label:'离子发动机',state:{selected:'ion-thrusters',hidden:['solar']},focus:'ion-thrusters'},
      {label:'相机与滤镜轮',state:{selected:'fc',isolated:true}},
      {label:'光谱仪',state:{selected:'vir',isolated:true}},
      {label:'辐射探测头',state:{selected:'grand',isolated:true}}
    ]
  },
  hubble:{
    reading:['查看换装前后的影像','#/vehicles?read=vehicle%2Fhubble'],
    steps:[
      {label:'十道挡光环',state:{selected:'body',isolated:true},direction:'top'},
      {label:'主次镜支撑',state:{selected:'frame',mode:'internal',hidden:['wfc3','avionics','fps','cos','acs','stis','nicmos','trackers']}},
      {label:'四个轴向舱位',state:{selected:'fps',mode:'internal',hidden:['instruments','frame','wfc3','avionics','trackers']}},
      {label:'三个星敏开口',state:{selected:'trackers',hidden:['body','aperture-door','baffles','equipment','frame','instruments','solar','antenna','scm']},focus:'trackers'},
      {label:'软捕获机构',state:{selected:'scm',hidden:['solar','antenna']},focus:'scm'}
    ]
  },
  'voyager-1':{
    reading:['读等离子体波形','#/vehicles?read=vehicle%2Fvoyager-1'],
    steps:[
      {label:'两根电天线',state:{selected:'pws',hidden:['mag']},direction:'front'},
      {label:'低场测头',state:{selected:'mag',hidden:['pws']},direction:'right'},
      {label:'三台电源',state:{selected:'service',isolated:true}},
      {label:'五个光学端口',state:{selected:'instruments',isolated:true}},
      {label:'金唱片',state:{selected:'record',hidden:['pws'],explodeOnly:'record-cover',explode:.14},focus:'record',direction:'iso'}
    ]
  },
  galileo:{
    reading:['读探测器实测值','#/research?view=data&case=galileo-asi'],
    steps:[
      {label:'卡住的伞肋',state:{selected:'antenna',isolated:true},direction:'front'},
      {label:'外端电天线',state:{selected:'pws',hidden:['service']},direction:'top'},
      {label:'扫描平台',state:{selected:'instruments',isolated:true},direction:'front'},
      {label:'进入探测器',state:{selected:'payload'},focus:'payload',direction:'front'},
      {label:'移开探测器看喷口',state:{selected:'engine',hidden:['payload','service','mag','pws']},focus:'stator',direction:'bottom'}
    ]
  },
  lucy:{
    reading:['核对这帧影像','#/research?view=lucy'],
    steps:[
      {label:'未锁定的一翼',state:{selected:'array-seam'},direction:'top'},
      {label:'飞越时的指向',state:{selected:'pointing-platform',hidden:['body','propulsion','avionics','hga','array-latched','array-seam']}},
      {label:'长焦相机',state:{selected:'llorri',isolated:true}},
      {label:'光谱分支',state:{selected:'lralph',mode:'internal',hidden:['body','avionics','propulsion','llorri','hga','ltes']},focus:'lralph'},
      {label:'贮箱与承力筒',state:{selected:'propulsion',mode:'xray',hidden:['array-latched','array-seam','hga']},focus:'propulsion'}
    ]
  },
  insight:{
    reading:['测量着陆区与查阅火震','#/research?view=insight&panel=site'],
    steps:[
      {label:'双翼与部署区',state:{selected:'solar'},direction:'top'},
      {label:'机械臂关节',state:{selected:'ida'},focus:'ida'},
      {label:'罩体与裙边',state:{selected:'wts'},focus:'wts'},
      {label:'揭开防风罩',state:{selected:'seis',hidden:['wts']},focus:'seis'},
      {label:'热流探针支架',state:{selected:'hp3'},focus:'hp3'},
      {label:'俯看甲板',state:{selected:'apss',hidden:['solar','ida','cameras']},focus:'body'},
      {label:'甲板下辐射计',state:{selected:'rad'},focus:'rad'}
    ]
  },
  rosetta:{
    reading:['从翼尖测量跨度','#/vehicles?exhibit=scale&pair=rosetta,venus-express&basis=corners'],
    steps:[
      {label:'双轴天线',state:{selected:'antenna'},focus:'antenna'},
      {label:'双相机',state:{selected:'instruments',isolated:true}},
      {label:'两只贮箱',state:{selected:'tank',mode:'xray',hidden:['solar']},direction:'right',focus:'tank'},
      {label:'两根伸杆',state:{selected:'rpc-mag',hidden:['solar']}},
      {label:'看全翼',state:{selected:'solar'},direction:'top'}
    ]
  },
  'venus-express':{
    reading:['比较两型探测器','#/vehicles?exhibit=scale&pair=rosetta,venus-express'],
    steps:[
      {label:'双天线',state:{selected:'hga-2',hidden:['solar']}},
      {label:'四通道相机',state:{selected:'vmc',isolated:true}},
      {label:'贮箱与气瓶',state:{selected:'tank',mode:'xray'},direction:'front',focus:'tank'},
      {label:'磁强计',state:{selected:'mag',hidden:['solar']}},
      {label:'翼面反射条',state:{selected:'solar'},direction:'top'}
    ]
  },
  tianzhou:{
    reading:['追踪约 250 kg 推进剂','#/lab?experiment=refuel'],
    steps:[
      {label:'三段翼板',state:{selected:'solar'},direction:'front'},
      {label:'主动对接',state:{selected:'docking',explodeOnly:'docking',explode:.63}},
      {label:'进入货舱',state:{selected:'rack',cabin:cabinStart}},
      {label:'供方贮箱',state:{selected:'tank',mode:'xray',explodeOnly:'tank',explode:1.03}},
      {label:'尾部喷管',state:{selected:'propulsion'},direction:'bottom'}
    ]
  },
  'tiangong-2':{
    reading:['切换到接收端','#/lab?experiment=refuel&frame=free'],
    steps:[
      {label:'被动对接',state:{selected:'docking',explodeOnly:'docking',explode:.62}},
      {label:'受方贮箱',state:{selected:'tank',mode:'xray',explodeOnly:'tank',explode:1.01}},
      {label:'进入实验舱',state:{selected:'crew',cabin:cabinStart}},
      {label:'对地观测',focus:'payload',state:{selected:'payload'},direction:'rear'},
      {label:'天极外罩',focus:'polar',state:{selected:'polar',explodeOnly:'polar',explode:.85}},
      {label:'1,600 根闪烁棒',state:{selected:'scintillator',isolated:true}}
    ]
  },
  mro:{
    reading:['跟随雷达观测转过 120°','#/research?view=sharad&trace=1233'],
    steps:[
      {label:'背面的雷达',state:{selected:'sharad'},direction:'rear'},
      {label:'两翼之间',state:{selected:'solar',hidden:['antenna']},direction:'top'},
      {label:'三米天线',state:{selected:'antenna',explodeOnly:'antenna',explode:.65},direction:'top'},
      {label:'对地镜筒',state:{selected:'hirise'},direction:'front'}
    ]
  },
  lro:{
    reading:['在轨道上看日照与回传','#/lab?experiment=lro&t=6321'],
    steps:[
      {label:'看向月面',state:{selected:'lroc'},direction:'front'},
      {label:'对地天线',state:{selected:'hga'}},
      {label:'数据记录器',state:{selected:'avionics',mode:'xray',explodeOnly:'avionics',explode:.84}}
    ]
  },
  'lageos-1':{
    reading:['读三座测站的回波','#/lab?experiment=laser-ranging'],
    steps:[
      {label:'极点的一枚锗',state:{selected:'infrared'},direction:'top'},
      {label:'另三枚在哪里',state:{selected:'infrared',spot:'south'},direction:'bottom'},
      {label:'拆开黄铜芯',state:{selected:'core',explode:.83,hidden:['infrared']}}
    ]
  },
  'queqiao-2':{
    reading:['试算两段链路的缓存','#/lab?experiment=relay'],
    steps:[
      {label:'对月大伞',state:{selected:'lunar-dish'}},
      {label:'对地天线',state:{selected:'earth-dish'},direction:'front'},
      {label:'展开看储能',state:{selected:'battery',mode:'xray',explodeOnly:'battery',explode:.82}}
    ]
  },
  ladee:{
    steps:[
      {label:'环绕机身的电池板',state:{selected:'cells'}},
      {label:'光通信终端',state:{selected:'laser',explodeOnly:'laser',explode:.34}},
      {label:'移去外层',state:{selected:'tanks',mode:'internal'}}
    ]
  },
  odyssey:{
    reading:['推演一只轮失效','#/knowledge?read=lesson%2Fwheel-authority'],
    steps:[
      {label:'杆端探头',state:{selected:'sensor'},direction:'front'},
      {label:'中子探测器',state:{selected:'neutrons'}},
      {label:'反作用轮组',state:{selected:'wheels',mode:'xray',explodeOnly:'wheels',explode:.65}}
    ]
  }
}

// A part may have two different faces or contain several widely spaced
// instruments. A named stop is resolved only within that part's own tour.
export function openingStop(story:Story|undefined,part:string|undefined,cabin:boolean,spot?:string){
  if(!story||!part)return
  const candidates=story.steps.filter(step=>step.state.selected===part&&!!step.state.cabin===cabin)
  return (spot?candidates.find(s=>s.state.spot===spot):undefined)??
    candidates.find(s=>!s.state.spot)??candidates[0]
}
export function matchesStop(step:Tour,view:Pick<ModelViewState,'selected'|'cabin'|'spot'>){
  return step.state.selected===view.selected&&!!step.state.cabin===!!view.cabin&&step.state.spot===view.spot
}
