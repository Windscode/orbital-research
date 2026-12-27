export const families = [
  {
    id: 'orbit',
    title: '轨道运动',
    caption: '近地圆轨道 · 连续三圈的星下点',
    label: '轨道与数值方法',
  },
  {
    id: 'instruments',
    title: '观测与测量',
    caption: 'LAGEOS-1 · 剖开球体看内部配重',
    label: '光路、测距与遥感',
  },
  {
    id: 'systems',
    title: '任务系统',
    caption: '天舟一号与天宫二号 · 对接口相向',
    label: '任务与分系统',
  },
] as const
export const experiments = [
  {
    id: 'observe',
    family: 'orbit',
    title: '轨道与地面轨迹',
    detail: '切换六组初始条件，看地球自转怎样移动下一圈的星下点。',
    method: '开普勒传播',
    keys: '星下点 经纬度 轨道根数 地面轨迹 极轨 地球同步',
  },
  {
    id: 'transfer',
    family: 'orbit',
    title: '双脉冲变轨',
    detail: '分配两次脉冲的转面角，比较总速度增量。',
    method: '霍曼转移',
    keys: 'Hohmann GEO 平面变化 变轨代价 deltaV Δv 速度矢量',
  },
  {
    id: 'j2',
    family: 'orbit',
    title: '轨道面的长期漂移',
    detail: '调节倾角，比较升交点进动率与太阳的平均视运动。',
    method: 'J₂ 摄动',
    keys: '地球扁率 J2 太阳同步 岁差 稳定轨道',
  },
  {
    id: 'numerical',
    family: 'orbit',
    title: '积分器的误差',
    detail: '缩短步长，检查轨道闭合误差和能量漂移是否一起变小。',
    method: 'Euler · RK4 · Verlet',
    keys: '数值验证 稳定性 积分收敛 步长 误差阶 守恒 角动量 能量 开普勒 Kepler JSON CSV',
  },
  {
    id: 'webb',
    family: 'instruments',
    title: '韦布的星像与光路',
    detail: '比较调镜前后的星像，在十八片主镜中找出变化最大的一片。',
    method: '波前衍射 · 光线追迹',
    keys: '韦布 望远镜 JWST WSS PSF Webb NIRCam 光程差 衍射 波前 调镜 FFT 点扩散函数 STPSF',
  },
  {
    id: 'corner-cube',
    family: 'instruments',
    title: '角锥的三次反射',
    detail: '移动入射点，追踪光线能否经三个面从口径内返回。',
    method: '几何光学',
    keys: '角反射器 角锥棱镜 光路 LAGEOS-1 反射面',
  },
  {
    id: 'laser-ranging',
    family: 'instruments',
    title: '卫星激光测距',
    detail: '从台站逐发记录复算标准点，检查往返时间与单程斜距。',
    method: 'LAGEOS-1 · 三座测站',
    keys: 'SLR ILRS CRD 格林贝尔特 下里 筑波 飞行时间',
  },
  {
    id: 'light-time',
    family: 'instruments',
    title: '深空光行时',
    detail: '从地球接收时刻回推旅行者一号发出信号的位置。',
    method: 'JPL Horizons',
    keys: '光时 航海者 旅行者 1 号 Voyager 真空光速 星历 一光日',
  },
  {
    id: 'themis',
    family: 'instruments',
    title: '火星台地的亮温',
    detail: '选一片山坡，比较五次热红外观测和地平线遮挡。',
    method: 'THEMIS · MOLA',
    keys: '奥德赛号 昼夜 温度 地形剖面 热惯量 Cydonia',
  },
  {
    id: 'lro',
    family: 'systems',
    title: '绕月轨道的光与影',
    detail: '重放两小时的环月飞行。比较日照、对地通视和电量。',
    method: 'LRO · SPICE',
    keys: '月球勘测轨道器 月背 通信 月球遮挡 电源 太阳翼 LOLA',
  },
  {
    id: 'relay',
    family: 'systems',
    title: '中继与地面接收',
    detail: '让两个通信窗口错开，检查缓存和最后一个数据包。',
    method: '队列 · 通视',
    keys: '鹊桥二号 地面站 接收率 数据丢失 残包 误码 地形 仰角',
  },
  {
    id: 'refuel',
    family: 'systems',
    title: '在轨补加',
    detail: '让推进剂从一端流向另一端，比较不同参考轴下的转动惯量。',
    method: '天舟一号 · 天宫二号',
    keys: '质心 贮箱 质量守恒 组合体 质心轨迹',
  },
] as const
export const labSearchEntries = experiments.map((item) => ({
  id: 'lab-' + item.id,
  title: item.title,
  summary: item.detail,
  searchText: [
    item.id,
    item.method,
    item.keys,
    families.find((g) => g.id === item.family)!.title,
    '仿真实验室',
  ].join(' '),
  label: '交互实验',
  page: labHref(item.id).slice(2),
}))
export type Experiment = (typeof experiments)[number]
export type ExperimentId = Experiment['id']
export function readExperiment(hash: string) {
  const q = new URLSearchParams(hash.split('?')[1])
  return experiments.find((e) => e.id === q.get('experiment'))
}
export function labHref(id: ExperimentId) {
  return '#/lab?experiment=' + id
}
export function nextExperiment(id: ExperimentId) {
  const index = experiments.findIndex((e) => e.id === id)
  return experiments[(index + 1) % experiments.length]
}
