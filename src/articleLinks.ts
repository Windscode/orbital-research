/** Explicit reading links. A pathname keeps each step bookmarkable outside the reader. */
export type ReadingRoute={
 id:string
 title:string
 records:string[]
 href:string
 action:string
}
export const readingRoutes:ReadingRoute[]=[
 {id:'lunar-eclipse-test',title:'地球背后露出多少阳光？',records:['finite-sun','lro','lunar-limb','eclipse-illumination','spiceypy','jpl-horizons','aperture-photometry','numerical-integration'],href:'#/project?section=lunar-eclipse',action:'从月心移到蓝色幽灵号着陆点，复算生光和曝光'},
 {id:'limb',title:'飞到月背，何时能重新看见地球？',records:['lro-spice-68','lro','lunar-limb','spiceypy'],href:'#/lab?experiment=lro&t=6000',action:'沿飞行时间轴找出两个出影时刻'},
 {id:'height',title:'同一点的高度为什么有两个数？',records:['lro','frames-and-time','state-interpolation','lroc-quickmap'],href:'#/resources?task=lro-terrain',action:'对齐轨道半径、月球基准面和地形格点'},
 {id:'shadow',title:'入影时刻怎样影响电池余量？',records:['energy-envelope','eclipse-illumination','power-systems','lro-spice-68'],href:'#/lab?experiment=lro&t=2310&plot=power',action:'选取一段轨道，改变负载检查电能收支'},
 {id:'mercury',title:'指令执行后，两个部件真的分开了吗？',records:['bepi-mosif','bepi-separation','bepicolombo','flight-configuration'],href:'#/intelligence?view=missions&mission=bepicolombo',action:'逐条阅读地面信号和后续判断'},
 {id:'hardware',title:'从太阳翼的哪个点开始量？',records:['bepicolombo','geometry-reconstruction','bepicolombo-rehearsal-2026','spice'],href:'#/research?view=bepi',action:'比较形状核轮廓和结构点的标注'},
 {id:'radiance',title:'当太阳中心落在翼面的延长线上',records:['eclipse-illumination','radiative-view-factors','bepicolombo','cosmographia'],href:'#/research?view=bepi&day=18&beta=90',action:'比较日面和点光源在 90° 处的结果'},
 {id:'mars',title:'同一片火星山坡，红外相机看到了多大的温差？',records:['odyssey-final-frames','odyssey','mars-ode','jmars'],href:'#/lab?experiment=themis',action:'选取同一格点，改变观测对'},
 {id:'projection',title:'从观测编号追到一个有效像元',records:['odyssey','earth-observation-quality','nasa-pds','rasterio'],href:'#/resources?task=mars-ir',action:'按观测时刻、参考面和掩膜核对栅格'},
 {id:'relay',title:'落在月背的消息何时能送达？',records:['queqiao-2','relay-storage','communications-link','nasa-ion'],href:'#/lab?experiment=relay',action:'查看发送窗口关闭时中继星队列里的积压量'},
 {id:'packet',title:'采样、发送、收齐一帧相隔多久？',records:['relay-storage','event-time-reconstruction','ground-operations','space-packet-parser'],href:'#/lab?experiment=relay&case=pass',action:'调节地面站高度，检查最后一帧是否收齐'},
 {id:'prism',title:'棱镜里的一次往返',records:['lageos-1','laser-epochs','vectors-matrices'],href:'#/lab?experiment=corner-cube',action:'调整入射方向，逐面跟踪反射'},
 {id:'laser',title:'一枚反射器，三个地面站',records:['lageos-1','laser-epochs','orbit-determination','ilrs-edc'],href:'#/lab?experiment=laser-ranging',action:'用回波时标读出双程飞行时间'},
 {id:'voyager',title:'从探测器到地球的信号要走多久？',records:['voyager-dec-telemetry','voyager-one-light-day','voyager-1','jpl-horizons'],href:'#/lab?experiment=light-time',action:'对照地心距离和单程下行光时'},
 {id:'recovery',title:'怎样从地面判断一次遥测恢复？',records:['voyager-dec-telemetry','fdir','ground-operations','openmct'],href:'#/intelligence?view=missions&mission=voyager',action:'区分载波、工程遥测与科学数据'},
 {id:'m67',title:'换一版星表，还能找到同一颗星吗？',records:['gaia-dr4-release','gaia','catalogue-crossmatch','gaia-archive'],href:'#/resources?bench=gaia-archive',action:'用自行筛选疏散星团 M67 的候选成员'},
 {id:'rings',title:'土星环遮掉了多少无线电信号？',records:['cassini','radio-occultation','rms-opus','jpl-vicar'],href:'#/research?view=rings&radius=107000&field=tau',action:'对照两个接收通道和噪声门限'},
 {id:'tess',title:'提取光变曲线时该圈进哪些像元？',records:['tess','aperture-photometry','astropy-fits','lightkurve'],href:'#/research?view=tess',action:'在目标星周围重画测光孔径'},
 {id:'junocam-test',title:'朱诺号拍到的木卫三为何有三道彩边？',records:['juno','frames-and-time','attitude-kinematics','spice'],action:'用 28 次读出的原始色带核对时钟与姿态',href:'#/research?view=junocam'},
 {id:'gaia-scan-test',title:'同一颗星经过盖亚的两个视场，要等多久？',records:['gaia','gaia-dr4-release','catalogue-crossmatch','gaia-archive','new-horizons'],action:'从冥王星的九颗背景星，追到焦面上的逐次过境',href:'#/research?view=gaia'},
 {id:'submm-test',title:'赫歇尔与普朗克的波束匹配',records:['planck','herschel','observability','astropy-fits'],action:'对准同一天区，复算两幅图的亮度差',href:'#/research?view=submm'},
 {id:'nils-test',title:'月面负离子计数中，哪些能归给氢？',records:['change-6','change6-nils-ions','probability-processes','data-provenance'],href:'#/research?view=nils&energy=46&mass=1',action:'从 8.5 eV 的 M01 通道读出 2,619 次计数，检查归属'},
 {id:'insight-motion-test',title:'同一段火震换个频带，方向会变吗？',records:['insight','pymseed','frames-and-time','probability-processes'],action:'从三轴计数重建地速，核对着陆区仪器坐标',href:'#/research?view=insight'},
 {id:'mir-power-test',title:'和平号太阳翼怎样从电流算出电量？',records:['mir','power-systems','energy-envelope','eclipse-illumination'],action:'切换接线状态，在实测覆盖内对功率积分',href:'#/research?view=mcsa'},
 {id:'viking-stereo-test',title:'两幅维京一号影像能量出多远的岩石？',records:['viking-1-lander','frames-and-time','data-provenance'],action:'在两张原图上对准同一处地表，改动一列试算距离',href:'#/research?view=viking-stereo'},
 {id:'roper-test',title:'祝融号雷达回波中的一道亮带有多深？',records:['zhurong-roper-bandpass','zhurong','mro','data-provenance'],action:'切换滤波频带，估算介电常数对深度的影响',href:'#/research?view=roper&sol=288&record=64&sample=199&band=diff'},
 {id:'iss-power-test',title:'换装卷展翼以后，如何统计空间站旧翼的失效电池串？',records:['iss','energy-envelope','power-systems'],action:'核对八个供电通道，对照 1B 旧翼两侧的实测电流',href:'#/research?view=iss-power'},
 {id:'momag-test',title:'两台磁强计怎样对齐一次转向？',records:['tianwen-momag-turn','tianwen-1','maven','data-provenance','frames-and-time','space-environment'],action:'比较按行号和按时刻配对的磁场转角与过零时刻',href:'#/research?view=momag&row=591'},
 {id:'slr-forecast-test',title:'测站当时的预报有多准？',records:['range-residual','lageos-1','laser-epochs','state-interpolation','ilrs-edc'],action:'从同一条回波的发射时刻出发，分别代入两份预报',href:'#/research?view=slr-forecast'},
 {id:'k2-drift-test',title:'两颗星的像移为什么会反向？',records:['quality-mask','kepler-k2-roll-c05','kepler','wheel-authority','aperture-photometry','lightkurve'],action:'换掉对照星的测光孔径，再检查滚转遥测和轮速',href:'#/research?view=k2-drift&lc=108605'},
 {id:'change3-test',title:'嫦娥三号的平镜指向哪颗星？',records:['change-3','aperture-photometry','attitude-kinematics','frames-and-time','spiceypy'],action:'用五颗星核对单帧指向，再用七颗标准星重算测光零点',href:'#/research?view=change3&point=3'},
 {id:'hiric-test',title:'在天问一号上追踪 3I/ATLAS',records:['angular-motion','tianwen-1','frames-and-time','state-interpolation','spiceypy','jpl-horizons'],action:'换三个观测时刻，检查火星中心与轨道器视差',href:'#/research?view=hiric'},
 {id:'webb-wavefront',title:'调镜前后，星光在测光孔内集中了多少？',records:['jwst','astropy-fits','aperture-photometry','observability'],href:'#/lab?experiment=webb',action:'改变波长，比较两次在轨波前算出的星像'},
 {id:'pluto-direction',title:'在星场里怎样核对新视野号镜头的朝向？',records:['new-horizons','gaia','frames-and-time','astropy-fits'],href:'#/research?view=pluto&tool=stars',action:'比较九颗恒星的像面位置与两种姿态记录'},
 {id:'hrsc-time',title:'同一座火山过了多久才移到下一条线阵？',records:['mars-express','earth-observation-quality','state-interpolation','spice'],href:'#/research?view=hrsc',action:'把三次飞越的时差、交会角和地形放在一起看'},
 {id:'lucy-separation',title:'残差很小，为什么还量不准两颗小行星的间距？',records:['lucy','astropy-fits','observability','attitude-kinematics'],href:'#/research?view=lucy&section=stereo&ids=3682,3685,3694&pick=3694',action:'选用飞掠前后的观测，把最后一帧的中心移动一个像素'},
 {id:'samcam-geometry',title:'相机的视线落在贝努表面的哪里？',records:['bennu-sample-ledger','osiris-rex','spiceypy','event-time-reconstruction','pds4-tools'],href:'#/research?view=bennu',action:'对照相机历元、局部地形与加速度记录'},
 {id:'sample',title:'取样接触瞬间，碎石是怎样移动的？',records:['bennu-sample-ledger','osiris-rex','event-time-reconstruction','pds4-tools'],href:'#/images?view=compare',action:'对读相隔 1.219 秒的两次曝光'},
 {id:'tianwen',title:'刚采到的样品怎样离开小行星？',records:['tianwen2-first-sample','tianwen-2','flight-configuration','sensors-navigation'],href:'#/intelligence?view=missions&mission=tianwen2',action:'区分采样前的计划和实际公布的时刻'},
 {id:'lunarComm',title:'谁拍摄了这张影像，谁转发了数据？',records:['change-6','queqiao-2','change6-return-2024','moon-data-cn'],href:'#/images?collection=moon&q=鹊桥二号',action:'查看嫦娥六号图像的发布出处'},
 {id:'encounter',title:'接近双小行星时怎样辨认阴影？',records:['hera-autonomous-turn','hera-dsm-2026','sensors-navigation','terrain-relative-navigation'],href:'#/intelligence?observation=channels',action:'对照可见光与热红外图像'},
 {id:'estimate',title:'观测中断后怎样解释新息突变？',records:['observability','state-estimation','orbit-determination','ansys-odtk'],href:'#/research?view=estimation',action:'注入机动和观测间断，检查滤波一致性'},
 {id:'temperature',title:'两块板的温度为什么没有同时到峰值？',records:['thermal-control','multiphysics-coupling','thermal-desktop','esatan'],href:'#/research?view=thermal',action:'比较热容、接触导热与轨道受照的相位'},
 {id:'polar',title:'一次伽马暴持续多久？',records:['tiangong-2','probability-processes','event-time-reconstruction','radiation-transport'],href:'#/research?view=polar',action:'从天极触发记录里找出较弱的第三段，改变本底和时间窗'},
 {id:'refuel',title:'推进剂转移时，组合体往哪边移动？',records:['tianzhou','tiangong-2','mass-properties','six-dof'],href:'#/lab?experiment=refuel',action:'以对接面或质心为参照，比较位置与转动惯量'},
 {id:'mechanics',title:'质量相同，转动惯量差多少？',records:['sputnik-1','mass-properties','attitude-control','wheel-authority'],href:'#/research?view=examples&case=mass-distribution',action:'移动内部质量，读取惯量变化'},
 {id:'j2',title:'哪个倾角能让近地点的平均漂移率为零？',records:['perturbed-orbits','spherical-harmonic-gravity','orbit-propagation','icgem'],href:'#/lab?experiment=j2',action:'选择临界倾角，用数值积分复核长期漂移'},
 {id:'transfer',title:'两次点火之间怎样分配转面角？',records:['orbit-propagation','interplanetary-transfers','numerical-optimization','gmat'],href:'#/lab?experiment=transfer',action:'拖动代价曲线，找出总速度增量的最低点'},
 {id:'oem-test',title:'重复的历元该怎样读？',records:['orbit-data-messages','state-interpolation','ccsds-standards','orekit'],href:'#/research?view=oem&case=shared&t=150&method=linear',action:'用两段合成星历逐行检查插值输入'},
 {id:'missionTime',title:'时间步、输出采样与接收记录为何不同步？',records:['simulation-software','numerical-integration','real-time-hil','trick'],href:'#/project?section=architecture-study&stage=time',action:'在公开演示里比较推进步和采样点'},
 {id:'entry',title:'怎样把同一时间基准用到不同来源？',records:['orekit-14-jvm','orekit','frames-and-time','orbit-data-messages'],href:'#/research?view=data',action:'用火星轨道器数据对齐坐标系和历元'},
 {id:'iss',title:'从轨道面到地表覆盖',records:['iss','tiangong','relative-motion','frames-and-time'],href:'#/lab?experiment=observe',action:'比较同相位两圈在地面的经度差'},
 {id:'radar-roll',title:'机身翻转后，雷达接收到了什么？',records:['mro','attitude-kinematics','spice','spiceypy'],href:'#/research?view=sharad&trace=1233',action:'在同一时刻对照太阳翼角度和火星地表回波'},
 {id:'ctx',title:'一幅火星地形图要经过哪些处理？',records:['mro','usgs-isis','ames-stereo-pipeline','gdal'],href:'#/resources?view=compare&compare=usgs-isis,ames-stereo-pipeline,gdal',action:'比较立体测图与栅格处理的接口'},
 {id:'jwst',title:'改变定轨方法，速度增量的估计会变多少？',records:['jwst','orbit-determination','freeflyer','ansys-odtk'],href:'#/resources?view=compare&compare=ansys-odtk,freeflyer',action:'读取任务论文里三个中途修正量的差别'},
 {id:'naca',title:'翼型表面压力能给出多大的升力？',records:['aero-database','cfd-verification','su2','nasa-tmr'],href:'#/research?view=data&case=naca0012',action:'把压力系数沿翼型积分，对照天平测力'},
 {id:'seismic',title:'在火星地震记录中怎样识别到时？',records:['insight','pymseed','data-provenance','probability-processes'],href:'#/resources?task=mars-seis',action:'检查采样率、缺失值与手工拾取结果'},
]
const readerKinds = {vehicle:'vehicles',resource:'resources',lesson:'knowledge',briefing:'intelligence'}
export function articleHref(ref:{kind:keyof typeof readerKinds;id:string}){
 return '#/'+readerKinds[ref.kind]+'?read='+encodeURIComponent(ref.kind+'/'+ref.id)
}
export function routesFor(id:string) {
 return readingRoutes.filter(row=>row.records.includes(id))
}
