import { studies } from '../studyCatalog'

type Journey = {
  image: string
  follow: [id: string, reason: string][]
}

// A link should explain which measurement, method or assumption is shared.
// Store the destination ID so labels and URLs track the catalogue.
const connections: Record<string, Journey> = {
  rpwi: {
    image: 'juice',
    follow: [
      ['voyager-plasma','再看旅行者一号的电场天线，区分波动谱线与航天器自身的干扰。'],
      ['wls','把通道偏差换成测距偏差，检验另一种秩亏和残差。'],
    ],
  },
  momag: {
    image: 'tianwen-1',
    follow: [
      [
        'space-weather',
        '把一次局地转向和地球附近的空间天气记录对读，区分上游变化和局部响应。',
      ],
      [
        'rpwi',
        '从磁场换到电场，比较三轴换坐标和三路差分解算的区别。',
      ],
    ],
  },
  'iss-power': {
    image: 'iss',
    follow: [
      ['mir-power', '换一个空间站，核对接入电路的数量和电流。'],
      ['lro-orbit', '把太阳翼输出放回入影和出影的时序中。'],
    ],
  },
  roper: {
    image: 'zhurong',
    follow: [
      ['sharad-vlr', '从火星车换到轨道器，看地形怎样在雷达剖面上留下杂波。'],
      ['viking-stereo', '在地表量一段看得见的距离，再对照地下回波的深度假设。'],
    ],
  },
  'viking-stereo': {
    image: 'viking-1-lander',
    follow: [
      ['viking-camera', '回到着陆初日，在另一幅原图里寻找三号脚垫。'],
      ['hrsc-pass', '把两台相机换成沿轨三线阵，观察姿态和成像时刻的影响。'],
    ],
  },
  'mir-power': {
    image: 'mir',
    follow: [
      ['iss-power', '换到国际空间站，追踪旧电池串改接后的供电路径。'],
      ['thermal-cycle', '沿一圈日照与阴影比较温度峰值和功率输入的时差。'],
    ],
  },
  'insight-motion': {
    image: 'insight',
    follow: [
      ['mars-seis', '从物理量退回仪器计数，检查原始三轴的数据间断。'],
      ['voyager-plasma', '比较两类波动记录，寻找频率峰和背景信号。'],
    ],
  },
  nils: {
    image: 'change-6',
    follow: [
      ['polar-burst', '另一台粒子探测器怎样从计数中扣除本底？'],
      [
        'insight-motion',
        '换一种传感器，观察去除仪器响应会如何改变原始信号的解释。',
      ],
    ],
  },
  submm: {
    image: 'herschel',
    follow: [
      ['webb', '看点源如何从镜面传播到探测器，辨别分辨本领和采样间距。'],
      ['tess', '换成拥挤星场，检验邻近像元会混入多少信号。'],
    ],
  },
  'gaia-scan': {
    image: 'gaia',
    follow: [
      ['change3', '把恒星作为位置基准，检查另一台望远镜的转台指向。'],
      ['wls', '把测量误差带入解算，对照权重和系统偏置的作用。'],
    ],
  },
  junocam: {
    image: 'juno',
    follow: [
      ['hrsc-pass', '改用沿轨扫描，检查不同通道拍摄同一块地面的时间。'],
      ['pluto-lorri', '在另一架深空相机上，用视直径检验像元尺度。'],
    ],
  },
  webb: {
    image: 'jwst',
    follow: [
      ['hubble-service', '对照哈勃维修前后的实测成像，辨认光学像差的后果。'],
      ['submm', '将不同望远镜的图像平滑到相同角分辨率，再比较亮度。'],
    ],
  },
  change3: {
    image: 'change-3',
    follow: [
      ['lunar-eclipse', '同为月面观测，换一个站址计算太阳的直射光与曝光能量。'],
      ['hiric', '转到火星轨道，检查相机相对背景恒星跟踪彗星时的像移。'],
    ],
  },
  hiric: {
    image: 'tianwen-1',
    follow: [
      [
        'lucy-flyby',
        '比较近距离快速飞越与远距离视差，看看曝光时刻怎样影响交会位置。',
      ],
      ['momag', '用天问一号的同类记录追踪火星磁场，区分探测器位置和仪器指向。'],
    ],
  },
  'pluto-lorri': {
    image: 'new-horizons',
    follow: [
      ['hiric', '换到另一架高分辨率相机，沿背景星检查彗星的预期像移。'],
      ['webb', '用点扩散图试验波长和镜面相位怎样改变分辨能力。'],
    ],
  },
  'hrsc-pass': {
    image: 'mars-express',
    follow: [
      ['viking-stereo', '换到着陆器的固定双目基线，比较三角交会角。'],
      ['themis', '在同一星球对齐白昼与夜间的红外格点。'],
    ],
  },
  'lucy-flyby': {
    image: 'lucy',
    follow: [
      ['pluto-lorri', '对照两代 LORRI，在原始帧里量天体的视直径。'],
      ['bennu-touch', '把视线投到不规则地形上，检查相邻照片能否对应。'],
    ],
  },
  'huygens-disr': {
    image: 'huygens',
    follow: [
      ['galileo', '比较两架下降探测器怎样记录大气。'],
      ['bennu-touch', '从下降相机转到采样相机，检验视线是否击中地表。'],
    ],
  },
  'bennu-touch': {
    image: '/images/bennu-v24/samcam-069-thumb.webp',
    follow: [
      ['rosetta-philae', '换到彗星，在着陆前后图像里找尺寸很小的目标。'],
      ['lucy-flyby', '改变相机指向，查看近距离飞掠时的像移。'],
    ],
  },
  'polar-burst': {
    image: '/images/polar/array.webp',
    follow: [
      ['swift-xrt', '从瞬时触发换到另一场暴的后续观测，查看 X 射线余辉。'],
      ['nils', '在另一台粒子仪器上检验本底和信号的分离。'],
    ],
  },
  'sharad-vlr': {
    image: 'mro',
    follow: [
      ['roper', '比较地表和轨道两种雷达的时零、频带与深度假设。'],
      ['mro', '只用二体近似传播轨道，检查测线会偏到哪里。'],
    ],
  },
  'lunar-eclipse': {
    image: '/data/eclipse/m1495619099lr-site.png',
    follow: [
      [
        'thermal-cycle',
        '把日照切换带回外热流模型，观察温度峰值和太阳复现相差多久。',
      ],
      ['webb', '从入射光能走到星像，比较改变测光孔后能收到多少光。'],
    ],
  },
  'lro-orbit': {
    image: 'lro',
    follow: [
      [
        'lunar-eclipse',
        '换到固定月面站，分辨太阳边缘露出和恢复全部照度的时间。',
      ],
      ['relay-buffer', '把地球不可见的时间换成数据积压量。'],
    ],
  },
  themis: {
    image: 'odyssey',
    follow: [
      ['hrsc-pass', '核对可见光观测的时刻、地面位置和视角。'],
      ['landsat7', '区分地表信号与仪器扫描造成的缺测条带。'],
    ],
  },
  'bepi-geometry': {
    image: 'bepicolombo',
    follow: [
      ['mission-desk', '把结构图中的分离面逐一对回任务公告。'],
      ['refuel', '换成在轨组合体，估算质量位置变化对惯量的影响。'],
    ],
  },
  refuel: {
    image: 'tianzhou',
    follow: [
      ['mass', '保持质量不变，把物质移向外侧，复算转动惯量。'],
      ['bepi-geometry', '换一个组合体，核对分离前后哪些结构仍属于本体。'],
    ],
  },
  'relay-buffer': {
    image: 'queqiao-2',
    follow: [
      ['station-receipt', '逐帧查清一个中继窗口里的发送、到站与丢弃。'],
      ['lro-orbit', '用真实月球轨道检验可见窗口的起止时刻。'],
    ],
  },
  'thermal-inference': {
    image: '/images/thermal-inference/branches.svg',
    follow: [
      ['thermal', '直接给定热导，看两个节点如何分配能量，检查数值误差。'],
      [
        'project-recordings',
        '用真实的历史归档检查测点身份，区分时刻读数与区间能量。',
      ],
    ],
  },
  'station-receipt': {
    image: '/images/editorial-v23/goldstone-dss14.webp',
    follow: [
      [
        'ctim-telemetry',
        '打开一份真实遥测包，检查到站文件能否按字典逐个字段解释。',
      ],
      [
        'voyager-light-time',
        '把链路延长到外太阳系，分开发射时刻和地面接收时刻。',
      ],
    ],
  },
  'saturn-rings': {
    image: '/images/saturn-v25/jewel-small.webp',
    follow: [
      ['sharad-vlr', '对照主动雷达和掩星接收两种信号中的弱回波。'],
      ['huygens-disr', '回到同一次土星任务，检查下降探测器看到的光线。'],
    ],
  },
  'soho-recovery': {
    image: '/data/soho-recovery/working.webp',
    follow: [
      ['space-weather', '看看太阳观测中断时容易错失哪一段时序。'],
      ['ctim-telemetry', '换一台太阳仪器，检查地面怎样把遥测包还原成读数。'],
    ],
  },
  'ctim-telemetry': {
    image: '/data/ctim-telemetry/radiometer.webp',
    follow: [
      ['space-weather', '从太阳辐照度换到耀斑记录，辨别两类时间序列。'],
      ['station-receipt', '排查从遥测包到地面文件之间的传输缺口。'],
    ],
  },
  'voyager-plasma': {
    image: 'voyager-1',
    follow: [
      [
        'voyager-light-time',
        '从本地波形回到星际通信，查看测量抵达地球的延迟。',
      ],
      ['saturn-rings', '换到土星环的两路接收记录，比较微弱信号和噪声下限。'],
    ],
  },
  'bearing-test': {
    image: '/data/project-bearing/instrument.webp',
    follow: [
      ['gci', '检验局部应力变化时，哪些网格才可以拿来外推。'],
      ['modes', '移动载荷位置，检查截断的高阶模态会遗漏什么。'],
    ],
  },
  'k2-drift': {
    image: 'kepler',
    follow: [
      ['gaia-scan', '从固定像元转到扫描测量，检查同一颗星的观测历元。'],
      ['tess', '在 TESS 的像元上重新画一个孔径，看看邻星会怎样改变光变。'],
    ],
  },
  tess: {
    image: 'tess',
    follow: [
      ['k2-drift', '放宽对照星孔径，再看两颗星的像移还会不会同向。'],
      ['swift-xrt', '换到 X 射线计数，对照不同能段和时间间隔的光变。'],
    ],
  },
  'corner-cube': {
    image: 'lageos-1',
    follow: [
      ['laser-ranging', '从三次全反射转到地面站的往返时刻。'],
      ['lunar-frames', '把反射器放到月面地图，检查同一目标的像元坐标。'],
    ],
  },
  'slr-forecast': {
    image: 'lageos-1',
    follow: [
      [
        'laser-ranging',
        '退回测站的原始记录，检查一个标准点由哪些单发回波组成。',
      ],
      ['wls', '把预报残差与测距的固定偏置分开，检查拟合后还能辨认出什么。'],
    ],
  },
  'laser-ranging': {
    image: 'lageos-1',
    follow: [
      ['corner-cube', '沿着角反射器里的三段反射追踪回波方向。'],
      [
        'slr-forecast',
        '用测站记录的发射时刻算出一条预报距离，检查换一份预报会差多少。',
      ],
    ],
  },
  'swing-inertia': {
    image: '/data/project-swing/rig.webp',
    follow: [
      [
        'apollo',
        '从试验摆架转到飞行器，查看公开的质量与惯量怎样约束简化模型。',
      ],
      ['modes', '从单个摆的周期扩展到相互耦合的两个自由度。'],
    ],
  },
  'mission-desk': {
    image: 'bepicolombo',
    follow: [
      ['bepi-geometry', '按公告中的分离节点切换航天器构型，复测特征尺寸。'],
      ['clipper', '对照另一条深空航线，区分规划节点与已经发生的事件。'],
    ],
  },
  'space-weather': {
    image: '/data/space-weather/sdo-may14-flare.webp',
    follow: [
      ['soho-recovery', '从一次太阳活动回看观测平台本身的失联和恢复。'],
      ['momag', '从近地的太阳风换到火星，检查两颗探测器的磁场怎样按时刻配对。'],
    ],
  },
  'mars-seis': {
    image: 'insight',
    follow: [
      ['insight-motion', '把三轴数字计数校正成地速，比较两个频带的振动主轴。'],
      ['roper', '对照另一类地面波形，试验采样点错位对峰值的影响。'],
    ],
  },
  'viking-camera': {
    image: '/images/archive/viking-12a001.png',
    follow: [
      ['viking-stereo', '换到两台相机拍摄的同一条沟，亲手量一次距离。'],
      ['bennu-touch', '同样从近处地表出发，看距离变化如何影响图像配准。'],
    ],
  },
  'project-recordings': {
    image: '/images/diagrams/verification-chain.svg',
    follow: [
      ['project-board-probes', '把运行归档中的温升放回板卡上的具体测点。'],
      [
        'thermal-inference',
        '把有离散分度的温度按两种时间拟合，核对哪些热导仍然可行。',
      ],
    ],
  },
  'terra-product': {
    image: '/images/lab/earth-blue-marble-2004-07.webp',
    follow: [
      ['landsat7', '比较两类地球观测产品中的缺测区域和有效像元。'],
      ['themis', '换到火星热红外产品，识别不同过境时刻留下的空缺。'],
    ],
  },
  'apollo-descent': {
    image: '/data/apollo11-descent/alarm-table.webp',
    follow: [
      ['apollo', '回到下降前的组合体，检查分舱对质量属性的影响。'],
      ['lunar-frames', '在实测月面地图中找出阿波罗 11 号的反射器。'],
    ],
  },
  'rosetta-philae': {
    image: '/images/archive/rosetta-philae-window.webp',
    follow: [
      ['bennu-touch', '试验接触前后两张地表照片是否仍能用同一组特征对齐。'],
      ['lucy-flyby', '比较另一种小目标，在飞掠影像中量出两处峰值间隔。'],
    ],
  },
  'lunar-frames': {
    image: 'lro',
    follow: [
      ['lro-orbit', '沿轨检查观测几何，区分月面基准和遮挡半径。'],
      ['corner-cube', '从地图上的反射器位置，走到反射器内的光路。'],
    ],
  },
  'project-board-probes': {
    image: '/data/project-board-thermal/probe-layout.webp',
    follow: [
      ['project-recordings', '核对从旧归档读出的温度和测点位置是否对应。'],
      ['thermal', '先用两个热容估计接触热阻对温差的影响。'],
    ],
  },
  'voyager-light-time': {
    image: 'voyager-1',
    follow: [
      ['voyager-plasma', '沿着通信链路回到旅行者一号记录的频谱。'],
      ['station-receipt', '换成能逐帧跟踪的短链路，观察到站时刻和队列损失。'],
    ],
  },
  landsat7: {
    image: '/images/instruments/landsat-delta.webp',
    follow: [
      ['terra-product', '从条带走到日产品，检查不同层级怎样标记缺测。'],
      ['lunar-frames', '更换星球，检查像元起算和坐标基准造成的位置差。'],
    ],
  },
  'swift-xrt': {
    image: '/data/swift-grb050315/sky-counts.png',
    follow: [
      ['polar-burst', '在另一场伽马暴里重选本底与能段，计算净计数。'],
      ['tess', '比较另一台天文仪器从像元集合中提取光变的做法。'],
    ],
  },
  'hubble-service': {
    image: '/images/archive/hubble-sm4-costar-removal.webp',
    follow: [
      ['webb', '从在轨校正光学器件转到分块主镜的波前误差。'],
      ['gaia-scan', '改变焦面与扫描方向，追踪恒星在读出器上的位置。'],
    ],
  },
  clipper: {
    image: '/images/clipper-jupiter-concept.webp',
    follow: [
      ['junocam', '比较另一颗木星卫星的近距离成像条件。'],
      ['mission-desk', '对照另一项深空任务，核查飞行节点的原始公告。'],
    ],
  },
  estimation: {
    image: '/images/diagrams/stochastic-noise.svg',
    follow: [
      ['wls', '在一组测距中加入固定偏差，分析残差与参数估计。'],
      ['laser-ranging', '查三座实际测站记录的往返时间和观测间隙。'],
    ],
  },
  galileo: {
    image: 'galileo',
    follow: [
      ['huygens-disr', '在土卫六下降记录里，比较仪器朝向与采集时刻。'],
      ['junocam', '从木星大气剖面换到木卫三表面，比较仪器的采样时序。'],
    ],
  },
  'thermal-cycle': {
    image: '/images/diagrams/thermal-network.svg',
    follow: [
      ['radiation', '先算持续受照下的平衡温度，再和昼夜峰值比较。'],
      ['mir-power', '查实测太阳翼的电流和温度在日照段如何一起变化。'],
    ],
  },
  naca: {
    image: '/images/instruments/su2-mach.webp',
    follow: [
      ['gci', '改变网格时如何判断压力结果是否已进入收敛区间？'],
      ['integrators', '把网格尺度换成时间步，比较两种离散误差的缩小规律。'],
    ],
  },
  mro: {
    image: '/images/instruments/mro-groundtrack.webp',
    follow: [
      ['sharad-vlr', '沿同一艘航天器的雷达测线检查姿态和地形。'],
      ['integrators', '缩小步长，对照轨道传播的数值误差与模型偏差。'],
    ],
  },
  thermal: {
    image: '/images/diagrams/thermal-network.svg',
    follow: [
      [
        'project-board-probes',
        '从理想热容回到真实板卡，检查测点、接触与温差。',
      ],
      ['thermal-cycle', '让外部热流随入影和出影变化，观察响应滞后。'],
    ],
  },
  radiation: {
    image: '/images/archive/parker-heatshield-installation.jpg',
    follow: [
      ['thermal-cycle', '将持续受照改为周期遮挡，比较峰值与稳态温度。'],
      ['thermal', '给辐射面加一块接触热容，先单独研究界面传热。'],
    ],
  },
  mass: {
    image: 'sputnik-1',
    follow: [
      ['swing-inertia', '用自由摆动的周期检验由形状和质量估得的惯量。'],
      ['refuel', '把固定的质量分布换成两个贮箱之间的移动质量。'],
    ],
  },
  wls: {
    image: '/images/diagrams/stochastic-noise.svg',
    follow: [
      ['estimation', '改为逐次估计，检验观测中断对不确定度的影响。'],
      ['laser-ranging', '检查不同测站的实际测距记录，辨别测量量与解算量。'],
    ],
  },
  gci: {
    image: '/images/diagrams/grid-convergence.svg',
    follow: [
      ['naca', '回到具体翼型，将表面压力积分成升力与阻力。'],
      ['bearing-test', '换成结构网格，观察同一位置的应力对单元尺度有多敏感。'],
    ],
  },
  modes: {
    image: '/images/diagrams/six-dof-coupling.svg',
    follow: [
      ['swing-inertia', '先用单自由度的实测周期检验几何与惯量。'],
      ['bearing-test', '比较改变载荷位置与改变孔边接触方式对局部响应的影响。'],
    ],
  },
  apollo: {
    image: 'apollo-csm',
    follow: [
      ['apollo-descent', '从分舱前后的质量变化，回到登月舱实际下降时序。'],
      ['mass', '以球形卫星为对照，隔离几何分布对惯量的影响。'],
    ],
  },
  oem: {
    image: '/images/oem-v29/segments.svg',
    follow: [
      ['mro', '将合成星历换成实际火星轨道器的导航星历，先核对时标与参考系。'],
      ['slr-forecast', '在同一测距时刻插值两份预报，查看更换星历的影响。'],
    ],
  },
  integrators: {
    image: '/images/diagrams/two-body-orbit.svg',
    follow: [
      ['oem', '把算出的状态每分钟存一行，再查两行之间的误差从哪里来。'],
      ['gci', '对照空间网格和时间步的加密试验，辨认收敛条件。'],
    ],
  },
}
export type Continuation = {
  id: string
  img: string
  model: boolean
  name: string
  kind: string
  href: string
  reason: string
}
const directory = new Map(studies.map((s) => [s.id, s]))
export function studyIllustration(id: string) {
  const art = connections[id]?.image
  if (!art) return undefined
  const model = !art.startsWith('/')
  const source = model ? '/images/fleet-v26/' + art + '.webp' : art
  const key = source.slice(source.lastIndexOf('/') + 1, source.lastIndexOf('.'))
  const img = source.endsWith('.svg')
    ? source
    : '/images/reading-v27/' + key + '.webp'
  return { model, source, img }
}
export function continueStudy(id: string): Continuation[] {
  const paths = connections[id]?.follow ?? []
  return paths.flatMap(([next, reason]) => {
    const study = directory.get(next),
      art = studyIllustration(next)
    if (!study || !art) return []
    return [
      {
        id: next,
        name: study.title,
        kind: study.field,
        href: study.href,
        reason,
        img: art.img,
        model: art.model,
      },
    ]
  })
}
