export const studies=[
 {id:'clipper',group:'任务与系统',field:'深空探测',title:'Europa Clipper：冰壳之下的海洋线索',question:'科学问题、仪器协作、工程取舍与任务进程，连到现有公开资料。',input:'NASA / JPL 仪器与设计说明 · 装配照片 · PDS / NAIF 目录',output:'9 种仪器的职责、4 项工程取舍、已完成和计划事件、数据获取边界',files:'官方影像 · 逐段来源 · 数据入口',href:'#/research?view=mission',code:'MISSION / 01',accent:'teal'},
 {id:'estimation',group:'估计与验证',field:'状态估计',title:'观测中断与滤波一致性',question:'比较真实误差、报告协方差与观测创新；检查噪声设错和固定偏置。',input:'一维位置—速度模型 · 200 次独立试验 · 5 种工况 · 合成数据',output:'误差时序、逐时 ANEES / ANIS、覆盖比例、完整观测与协方差',files:'JSON / CSV · 独立矩阵 Python',href:'#/research?view=estimation',code:'ESTIMATION / 05',accent:'teal'},
 {id:'galileo',group:'公开数据',field:'仪器观测',title:'Galileo：木星大气观测文件',question:'分别检查压力、大气温度与传感器温度，按实际采样时间计算统计量。',input:'PDS ASI · 8 行压力 · 821 行温度 · 原始 TAB 与标签',output:'原始行筛选、单位转换、时段差商、时间加权均值与逐行读数',files:'原始 TAB / LBL · SHA-256 · CSV / JSON · Python',href:'#/research?view=data&case=galileo-asi',code:'OBSERVATION / 04',accent:'copper'},
 {id:'thermal-cycle',group:'估计与验证',field:'热控',title:'轨道昼夜：两节点温度时序',question:'日照切换、设备与散热板温差、热容引起的温度滞后。',input:'两节点热容、热导、耗散与表面光学性质；全部为教学设定',output:'六圈温度曲线、逐时功率、能量残差与步长求精',files:'JSON / CSV · 独立隐式 Python',href:'#/research?view=thermal',code:'MODEL / 03',accent:'teal'},
 {id:'naca',group:'公开数据',field:'气动力',title:'NACA 0012：从表面压力到升力、阻力',question:'压力系数积分、风轴变换，以及压力阻力与总阻力的区别。',input:'CFL3D / SA · 3 个迎角 · 每组 513 个表面点',output:'压力积分、面元贡献、采样敏感性与原作者总气动力对照',files:'原始 DAT · CSV · Python',href:'#/research?view=data&case=naca0012',code:'CFD / 02',accent:'copper'},
 {id:'mro',group:'公开数据',field:'轨道',title:'MRO：二体轨道与导航星历',question:'区分数值积分误差、初值误差与二体模型缺失的摄动。',input:'JPL Horizons · 289 个六维状态 · 24 h / TDB',output:'瞬时根数、位置差、RTN 分量与 RK4 步长比较',files:'原始响应 · JSON / CSV · Python',href:'#/research?view=data',code:'EPHEMERIS / 01',accent:'teal'},
 {id:'thermal',group:'解析基准',field:'传热',title:'两热容接触换热',question:'守恒、温度误差与显式积分稳定性分别检查。',input:'热容、初温、界面导热系数与时间步',output:'解析温度、Euler 轨迹与稳定边界',files:'JSON / CSV · Python',href:'#/research?view=examples&case=thermal-contact'},
 {id:'radiation',group:'解析基准',field:'热环境',title:'单面散热板热平衡',question:'按波段、面积与朝向计算各项热流。',input:'面积、朝向、吸收率、发射率与环境通量',output:'功率收支与平衡温度',files:'JSON / CSV · Python',href:'#/research?view=examples&case=radiative-balance'},
 {id:'mass',group:'解析基准',field:'质量属性',title:'Sputnik 1：质量分布与惯量',question:'对比内部质量假设造成的惯量与角加速度变化。',input:'公开质量和直径；三种作者设定的内部质量分布',output:'惯性张量与转动响应，区分事实和假设',files:'JSON / CSV · Python',href:'#/research?view=examples&case=mass-distribution'},
 {id:'wls',group:'估计与验证',field:'参数估计',title:'带测距偏置的加权最小二乘',question:'求解位置与测距偏置，检查秩、残差与协方差。',input:'5 条作者构造的线性化观测、标准差与方向',output:'QR 解、残差、协方差与秩亏反例',files:'JSON · 逐步推导',href:'#/knowledge?read=lesson%2Forbit-determination'},
 {id:'gci',group:'估计与验证',field:'CFD 验证',title:'三组网格的压力恢复系数',question:'区分单调收敛、振荡与发散，判断外推条件。',input:'NASA NPARC 教程的三组结果',output:'观测阶、GCI、振荡和发散反例',files:'JSON · 原文数据表',href:'#/knowledge?read=lesson%2Fcfd-verification'},
 {id:'modes',group:'估计与验证',field:'结构动力学',title:'两自由度结构：模态截断',question:'用局部载荷反例检查模态截断遗漏的结构响应。',input:'两块 1 kg 质量、三根 100 N/m 弹簧与三种载荷',output:'完整解、单模态解、局部力与平衡残差',files:'交互对照 · 矩阵与推导',href:'#/knowledge?read=lesson%2Fstructural-dynamics'},
 {id:'apollo',group:'估计与验证',field:'任务质量属性',title:'Apollo 11：两舱质量与惯量重构',question:'依据任务原始表格检查质量、重心与平行轴项。',input:'任务报告表 A-I：两舱质量、站位重心与对角惯量',output:'单位换算、组合重心与平行轴项开关对照',files:'原报告页码 · 原始数据表',href:'#/vehicles?read=vehicle%2Fapollo-csm'},
 {id:'integrators',group:'估计与验证',field:'数值积分',title:'轨道数值验证台',question:'与开普勒解对照，比较误差、守恒量与计算步数。',input:'三种初值、时间跨度、步长与积分方法',output:'位置误差、能量漂移与步长求精',files:'JSON / CSV',href:'#/lab?experiment=numerical'}
];
export function filterStudies(group:string,query:string){
 const terms=query.normalize('NFKC').trim().toLocaleLowerCase().split(/\s+/u).filter(Boolean);
 return studies.filter(s=>{const text=[s.title,s.question,s.input,s.output,s.files,s.field,s.group].join(' ').normalize('NFKC').toLocaleLowerCase();return (group==='全部'||s.group===group)&&terms.every(t=>text.includes(t));});
}
