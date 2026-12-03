export const turntables = [
  {
    id: 'cassini',
    title: '卡西尼与惠更斯',
    tag: 'CASSINI–HUYGENS',
    date: '2004.12.25',
    states: [
      ['cassini', '组合巡航'],
      ['huygens', '惠更斯分离'],
      ['cassini-orbiter', '卡西尼轨道器'],
    ],
    story:
      '飞往土星时，惠更斯固定在卡西尼侧面。2004 年 12 月 25 日两器分离，惠更斯随后独自进入土卫六大气。',
    source:
      'https://science.nasa.gov/mission/cassini/spacecraft/huygens-probe/',
  },
  {
    id: 'stardust',
    title: '星尘号',
    tag: 'STARDUST',
    date: '2006.01.15',
    states: [
      ['stardust', '携带返回舱'],
      ['stardust-capsule', '闭合返回舱'],
      ['stardust-bus', '释放后的母船'],
    ],
    story:
      '星尘号将从怀尔德二号彗星附近取得的颗粒封入返回舱。返回舱与母船分离后，于 2006 年 1 月 15 日降落在美国犹他州。',
    source: 'https://science.nasa.gov/mission/stardust/',
  },
  {
    id: 'insight',
    title: '洞察号',
    tag: 'MARS INSIGHT',
    date: '2018.11.26',
    states: [
      ['insight-stowed', '翼板收拢'],
      ['insight', '太阳翼展开'],
      ['insight-arm', '机械臂展开'],
    ],
    story:
      '着陆后，圆形太阳翼伸向两侧。机械臂随后把地震仪放在火星地面，再为仪器盖上防风隔热罩。',
    source: 'https://science.nasa.gov/mission/insight/',
  },
] as const
