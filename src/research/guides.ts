import { studies } from '../studyCatalog'

type Stage = [study: string, step: string, note: string]
export type Guide = {
  id: string
  title: string
  question: string
  stages: Stage[]
  conclusion: string
  next: { name: string; href: string }
}
export const guides: Guide[] = [
  {
    id: 'pixels',
    title: '从像元到地面',
    question: '两幅影像中的同一列、同一行，落在同一块地面吗？',
    stages: [
      [
        'bennu-touch',
        '从镜头出发',
        '从配准图选第 22 点。核对相机视线与地形的交点，看看投影能否在下一张照片里找到相似的纹理。',
      ],
      [
        'lunar-frames',
        '检查地图坐标',
        '把同一个月面反射器放到两种坐标定义下。排查基准面、行列起点与像元中心的差别。',
      ],
      [
        'themis',
        '再比较温度',
        '在火星台地上选同一格，逐一检查覆盖、地方时、太阳高度与地形遮挡。',
      ],
    ],
    conclusion:
      '几何重合只是第一步。比较亮温、颜色或反照率之前，还要核对照明、观测时间与产品处理过程。',
    next: { name: '重读贝努原始像元', href: '#/home?exposure=6&view=pixels' },
  },
  {
    id: 'navigation',
    title: '轨道、姿态与测量',
    question: '有了轨道，能否预测传感器看到了什么？',
    stages: [
      [
        'mro',
        '估计轨道误差',
        '对照二体传播与导航星历。先确认时间尺度和坐标系，再读位置偏差。',
      ],
      [
        'sharad-vlr',
        '补上机体指向',
        '在 MRO 的雷达记录上选择一条回波，检查滚转角、观测位置与地形杂波。',
      ],
      [
        'saturn-rings',
        '追到接收时刻',
        '沿卡西尼的电波追踪发射、穿环与接收三个事件。只替换环面法向，观察半径差值。',
      ],
    ],
    conclusion:
      '一条观测需要位置、方向和时间的共同定义。对同一参数做单独替换，才容易看清几何模型带来的影响。',
    next: { name: '试算月球遮挡', href: '#/lab?experiment=lro&t=2310' },
  },
  {
    id: 'signal',
    title: '从噪声中找信号',
    question: '窗口和本底的选择，怎样改变一次测量？',
    stages: [
      [
        'polar-burst',
        '圈定事件时间',
        '调整信号段与本底段，检查计数扣除、持续时间和可用方位事件数。',
      ],
      [
        'tess',
        '圈定成像区域',
        '给同一颗恒星增减孔径像元，比较缺测点、背景和凌星深度。',
      ],
      [
        'swift-xrt',
        '只统计有效曝光',
        '在事件文件里核对有效观测区间。无观测的时间段不能直接记作零计数。',
      ],
    ],
    conclusion:
      '把筛选规则、有效时长和原始计数一起保留。只报告一个净值，别人很难判断遗漏与本底的影响。',
    next: {
      name: '读取一个射电频谱',
      href: '#/vehicles?read=vehicle%2Fvoyager-1',
    },
  },
  {
    id: 'inertia',
    title: '从外形到转动惯量',
    question: '知道飞行器质量和尺寸，离确定转动惯量还差什么？',
    stages: [
      [
        'mass',
        '给质量换个位置',
        '保持质量和半径相同，比较实心球与球壳的转动惯量。',
      ],
      [
        'refuel',
        '转移推进剂',
        '固定转轴后观察质量迁移，再把转轴移到组合体质心，比较两种惯量。',
      ],
      [
        'swing-inertia',
        '用振荡周期检验',
        '从自由振荡记录复算惯量，比较不同悬挂支点与质量假设的影响。',
      ],
    ],
    conclusion:
      '总体尺寸给出几何范围。质量如何分布、关于哪根轴、如何测量，需要各自的依据。',
    next: {
      name: '查看结构动力学研究计划',
      href: '#/research?topic=geometry-mass-dynamics',
    },
  },
  {
    id: 'telemetry',
    title: '从采样到接收',
    question: '机上采集了八条数据，为什么地面只收到七条？',
    stages: [
      [
        'relay-buffer',
        '先检查可见时段',
        '把上行和下行窗口错开，逐秒检查入队、出队和缓存峰值。',
      ],
      [
        'station-receipt',
        '对照接收队列',
        '换用地面接收算例，改变站高。把分段发送、地面收齐、未完成数据分开计数。',
      ],
      [
        'ctim-telemetry',
        '把原始包解成量值',
        '换到 CTIM 的公开记录，核查包头、字典、单位和科学产品之间的关系。',
      ],
    ],
    conclusion:
      '前两步在合成链路上核对字节守恒，最后一步检查真实遥测格式。它们回答通信与解码两个不同问题。',
    next: {
      name: '查看 AerospaceSimUE 的采样与回传',
      href: '#/project?section=architecture-study&stage=receipt',
    },
  },
  {
    id: 'thermal',
    title: '热模型怎样验算',
    question: '一条平滑的温度曲线，足够说明计算正确吗？',
    stages: [
      [
        'thermal',
        '从守恒量开始',
        '对两个封闭热容求平衡温度，在解析解上观察总能量是否守恒。',
      ],
      [
        'thermal-cycle',
        '给边界加入昼夜',
        '引入时变外热流，比较时间步长、温度极值和相位滞后。',
      ],
      [
        'project-board-probes',
        '回到工程测点',
        '在 AcubeSAT 板卡记录中核对测点、接触条件与运行版本，再讨论温差。',
      ],
    ],
    conclusion:
      '解析解检验实现，时间步对照检验离散影响，测点对照检验模型的适用条件。三项证据不能相互代替。',
    next: {
      name: '查看热控与能源研究计划',
      href: '#/research?topic=thermal-power-coupling',
    },
  },
]
export const byId = new Map(studies.map((s) => [s.id, s]))
export function guideHref(id: string) {
  return '#/research?guide=' + encodeURIComponent(id)
}
export function readingHref(id: string) {
  const direct: Record<string, string> = {
    'bennu-touch': '#/research?view=bennu&section=pairs',
    'sharad-vlr': '#/research?view=sharad&trace=1233',
    'saturn-rings': '#/research?view=rings&geometry=1&radius=107000&band=X',
  }
  return direct[id] ?? byId.get(id)!.href
}
