import { nameOf, numbers, type Bind } from './session'
export function SegmentControl({ s, set }: Bind) {
  return (
    <label className="wb-select">
      主镜片
      <select value={s.id} onChange={(e) => set({ id: +e.target.value })}>
        {numbers.map(({ name, id }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  )
}
export function testPhrase({ s }: Pick<Bind, 's'>) {
  const name = nameOf(s.id)
  switch (s.mode) {
    case 'after':
      return '两次测量相隔 42 分 35 秒，共用同一张有效口径掩膜。'
    case 'ideal':
      return '把所有镜片的光程差清零。镜片间隙和支臂投影仍然参与衍射。'
    case 'swap':
      return '以调镜前为底，仅把 ' + name + ' 这一片的光程差换成调镜后的测量。'
    case 'restore':
      return '以调镜后为底，仅将 ' + name + ' 换回原来的光程差。'
    case 'planar':
      return (
        '在调镜前的 ' + name + ' 上，加上由前后差值拟合的偏移和两个方向的斜率。'
      )
    case 'piston':
      return (
        '在调镜前的 ' +
        name +
        ' 上加入均匀的光程差。单色光下，相位每隔一个波长重复。'
      )
  }
}
