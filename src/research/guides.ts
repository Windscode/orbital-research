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
    id: 'ephemeris',
    title: '从轨道计算到文件交接',
    question: '同一条轨道，两套程序为什么在采样点之间相差几公里？',
    stages: [
      [
        'integrators',
        '先查传播步长',
        '固定一组初值，缩小步长和解析解比较，记录终点误差随步长改变的比例。',
      ],
      [
        'oem',
        '把误差定位到一次查询',
        '在第 150 秒切换插值方法，再试第 180 秒。检查可用区间、段号和参与运算的样本。',
      ],
      [
        'mro',
        '对照任务导航星历',
        '打开火星勘测轨道器的公开导航数据，查清时标、中心天体与基准系，再解释轨迹的偏差。',
      ],
    ],
    conclusion:
      '先分别核对状态生成、导出与插值。传播器在原始采样点的精度，不能代替接口在任意查询时刻的精度。',
    next: {
      name: '查阅轨道数据消息',
      href: '#/knowledge?read=lesson%2Forbit-data-messages',
    },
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
    id: 'vectors',
    title: '向量的三个分量',
    question: '读数够三条，方向就确定了吗？',
    stages: [
      [
        'rpwi',
        '换一条基线',
        '对照模式 1 和 0。给第一条通道加 1 mV，看看哪种模式反而能发现矛盾。',
      ],
      [
        'wls',
        '分清观测数和独立约束',
        '改用带测距偏差的线性化观测。比较足秩与秩亏时的结果，检查增添观测能否补足缺失方向。',
      ],
      [
        'momag',
        '给同一条观测换坐标',
        '查看第 278 条记录。切换 MAVEN 的机体和磁强计坐标系，再比较分量与模长的变化。',
      ],
    ],
    conclusion: '换坐标只改变同一向量的写法。要补足测不到的分量，需要独立的观测方向或额外的物理假设。',
    next: { name: '查看 JUICE 探针与支臂',href:'#/vehicles?model=juice&part=langmuir' },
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
    id: 'pointing',
    title: '望远镜看向哪里',
    question: '星在动，还是镜头在动？',
    stages: [
      [
        'change3',
        '读一帧月面星图',
        '选第 3 号星。用图心作约束，对照转台直算。只拟合一个共同偏转时，还有哪些差异留在视场边缘？',
      ],
      [
        'hiric',
        '把观察者移到火星轨道',
        '比较火星中心与轨道器的视线，再把两段运动的起点对齐。两地视差会全部变成拖影吗？',
      ],
      [
        'gaia-scan',
        '让恒星走过两片视场',
        '找到同一颗星前后两次过境，比较实测间隔和按自转速率推算的时间。',
      ],
    ],
    conclusion:
      '先确定观察者与坐标系，再核对指向和曝光时间。一个固定偏差可以移动整幅星图，曝光期间的相对运动才会沿着轨迹摊开星光。',
    next: {
      name: '回到嫦娥三号，试试像移对测光的影响',
      href: '#/research?view=change3&lab=light&run=14',
    },
  },
  {
    id: 'photometry',
    title: '日面、星像与孔径',
    question: '能看见目标，为什么没有收到预计的光？',
    stages: [
      [
        'lunar-eclipse',
        '从月面看日出',
        '在 08:55 对照日面面积和两个波段的直射光，试着把光轴偏向还在阴影中的一侧。',
      ],
      [
        'webb',
        '让一点星光成像',
        '换成韦伯的点源。保持测光孔半径不变，换波长再换波前，分别比较孔内的能量。',
      ],
      [
        'k2-drift',
        '从像元反查姿态',
        '用两颗邻星检查滚转。先比较任务孔径和 7 × 7 窗口，再查飞轮卸载时缺测的两帧。',
      ],
    ],
    conclusion:
      '视线几何改变可见的光源面积，光学系统重新分配亮度，取样窗口决定计入哪些像元。三者都能让同一目标看上去变暗。',
    next: { name: '在 TESS 图像里重画孔径', href: '#/research?view=tess' },
  },
  {
    id: 'ranging',
    title: '从一枚棱镜到一条预报',
    question: '同一发激光回波，为什么能算出两个不同的测距残差？',
    stages: [
      [
        'corner-cube',
        '先让光回到来处',
        '把入射点移向边缘。检查三次反射是否都发生，出射线与入射线平行时，确认两条线是否重合。',
      ],
      [
        'laser-ranging',
        '追到第 3 个标准点',
        '读下里站的发射时刻和往返时间。核对选入的 18 发回波如何分布，再比较发射、反射和接收三个事件。',
      ],
      [
        'slr-forecast',
        '只替换轨道预报',
        '固定下里第 3 点，核对 H5 中五个标识。比较两份预报的残差，再看去掉斜率后还剩多少散布。',
      ],
    ],
    conclusion:
      '换预报时实测光时不变，两列残差之差来自计算距离。单发散布、固定偏置和轨道预报误差要分开估计。',
    next: {
      name: '用五条合成观测估计测距偏置',
      href: '#/knowledge?read=lesson%2Forbit-determination',
    },
  },
  {
    id: 'response',
    title: '仪器改变了什么',
    question: '同一份记录，换一种校正，结论会差多少？',
    stages: [
      [
        'insight-motion',
        '从计数恢复地速',
        '在 P 波后 15 秒内保持窗口不动。先仅切换仪器校正，再仅切换通带，比较两步对主轴方位的影响。',
      ],
      [
        'nils',
        '读出混在一起的粒子',
        '查看图 6 对应的 E25 能道，改变最前 17 道的响应假设。分开看氢负离子拟合值、计数区间和偏差。',
      ],
      [
        'submm',
        '把两台望远镜放到同一尺度',
        '对着天鹰座同一片尘埃，逐步放宽赫歇尔波束。观察亮度差与相关系数会不会同时接近理想值。',
      ],
    ],
    conclusion:
      '响应可以改变幅相、把不同成分叠加，或把邻近天区的光混在一起。保留原读数，逐项替换响应假设，才能分清差异来自哪一步。',
    next: { name: '复查 SEIS 归档计数', href: '#/resources?task=mars-seis' },
  },
  {
    id: 'depth',
    title: '回波从哪里来',
    question: '火星雷达剖面上，地表下面的亮线就是地下界面吗？',
    stages: [
      [
        'mro',
        '先确定脚下是哪片地形',
        '在 MRO 的轨道记录上把初始状态交给二体模型，比较与导航星历的偏差。定位偏差会让地形对照选错地方。',
      ],
      [
        'sharad-vlr',
        '找出来自地表的迟到回波',
        '打开第 1233 道，把实测亮线与地形杂波模拟并列。侧向山坡也可能送回比正下方更晚的回波。',
      ],
      [
        'roper',
        '从双程时间估一个深度',
        '换到祝融号第 94 火星日。固定同一道回波，先改变时零对齐，再只改相对介电常数，比较峰值时间与换算深度。',
      ],
    ],
    conclusion:
      '杂波模拟提供一种可检验的解释。未被模拟解释的亮线还要排查滤波、天线响应和介质假设。轨道与车载雷达的频段、足迹和测区各不相同。',
    next: { name: '看祝融号低频天线', href: '#/vehicles?model=zhurong' },
  },
  {
    id: 'parallax',
    title: '从两条视线量距离',
    question: '把同一个点选偏一像素，测得的距离会变多少？',
    stages: [
      [
        'viking-stereo',
        '保持两台相机的位置不变',
        '分别选择近处采样沟和远处岩脊。只把一边的选点移一列，同时记录射线夹角、最近间距和解算距离。',
      ],
      [
        'hrsc-pass',
        '让飞行器带着相机向前飞',
        '切换前视和后视线阵，比较同一区域的成像时刻和投影。确认两条视线各自使用的姿态与地表高度。',
      ],
      [
        'lucy-flyby',
        '让目标也在基线之间移动',
        '对照三帧和九帧交会，将其中一个亮度中心沿一轴移动一像素。观察间距估计及各帧残差怎样变化。',
      ],
    ],
    conclusion:
      '估计一像素的代价需要像元角尺度和交会几何。两条射线贴得近，也可能因为几乎平行而量不准距离。对运动目标，多帧还能检验短时静止假设。',
    next: {
      name: '在维京一号上找两台相机',
      href: '#/vehicles?model=viking-1-lander',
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
    id: 'inverse',
    title: '从温度反推热导',
    question: '一组参数能拟合所有温度，时刻和热导就一定对吗？',
    stages: [
      [
        'thermal',
        '先检验热量交换',
        '从已知热导出发，核对两块热容的热量之和与温差衰减。',
      ],
      [
        'station-receipt',
        '确认哪一包收齐了',
        '在基准站读第 4 包的采样与收齐时刻，再看第 8 包还有多少字节没到。',
      ],
      [
        'thermal-inference',
        '从测温值反推功率与热导',
        '先看第 4 和第 6 包对应的两段可行热导，再加入 B 端温度。对比误用收齐时刻的结果。',
      ],
    ],
    conclusion:
      '收齐时间受队列和链路影响。即使误用该时间仍能得到可行参数，也要回到原始记录确认温度属于哪个时刻。',
    next: {
      name: '读可观测性与参数可辨识性',
      href: '#/knowledge?read=lesson%2Fobservability',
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
    id: 'power',
    title: '在轨能量收支',
    question: '接上更多太阳电池，整圈就能多用这么多电吗？',
    stages: [
      [
        'lro-orbit',
        '分清有光和能与地球通话',
        '找到太阳和地球各自重现的时间。把能发电与能通信的时段分开记录，这里的几何来自绕月器。',
      ],
      [
        'mir-power',
        '把测到的功率放在同一条件下',
        '换到近地轨道的和平号。依次比较母线功率、接入块数和日照折算，再把一组离散电流按采样时刻积分。',
      ],
      [
        'iss-power',
        '追踪新旧电路如何接替',
        '在国际空间站 1B 通道对照失效位置与改接范围，再查分流电流。按串数、按安培、按瓦时比较各需要哪些条件？',
      ],
    ],
    conclusion:
      '先确定日照窗口，再按实际接线统计有效电路，最后对功率按时间积分。三个场景各自检验一步。某组电路恢复供电，无法直接给出整站新增的可用电量。',
    next: {
      name: '查阅和平号的合作太阳翼',
      href: '#/vehicles?model=mir&part=mcsa',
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
    'laser-ranging': '#/lab?experiment=laser-ranging&station=simosato&point=3',
    'slr-forecast': '#/research?view=slr-forecast&station=simosato&point=3',
    'station-receipt':
      '#/lab?experiment=relay&case=pass&show=a&step=360&record=4',
    'thermal-inference':
      '#/project?section=thermal-inference&packets=46&sensor=A&at=sample&q=0.5',
    momag: '#/research?view=momag&frame=py&row=278',
    rpwi: '#/research?view=rpwi&mode=1&bias=channel&mv=1',
    oem: '#/research?view=oem&case=shared&t=150&method=linear',
    change3: '#/research?view=change3&point=3',
    roper: '#/research?view=roper&sol=94',
    'iss-power': '#/research?view=iss-power&channel=1B',
    'viking-stereo': '#/research?view=viking-stereo&pair=trenches',
    'lucy-flyby':
      '#/research?view=lucy&section=stereo&ids=3682,3685,3694&pick=3694',
    'hrsc-pass':
      '#/research?view=hrsc&orbit=17050&ccd=GR&body=mola&image=relief',
    nils: '#/research?view=nils&energy=25&mass=8',
    'mir-power': '#/research?view=mcsa&date=1996-06-20&group=6',
    'bennu-touch': '#/research?view=bennu&section=pairs',
    'sharad-vlr': '#/research?view=sharad&trace=1233',
    'saturn-rings': '#/research?view=rings&geometry=1&radius=107000&band=X',
  }
  return direct[id] ?? byId.get(id)!.href
}
