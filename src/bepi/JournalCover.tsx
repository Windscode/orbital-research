import { ArrowUpRight, Box, MoveRight } from 'lucide-react'
import openingPlate from 'virtual:orbital-journal-cover'
import ProgressivePlate from '../ProgressivePlate'
import { assetUrl } from '../assetUrl'

export const sequences = [
  {
    id: 'cruise',
    date: '09.03 前',
    name: '联合巡航',
    plate: 'cruise',
    label: '巡航组合体',
    alt: '转移舱的两片长翼横跨整个组合体，Mio 位于顶部的遮阳罩内。',
    detail:
      '飞向水星的途中，转移舱 MTM 用两片长翼供电。日本的 Mio 藏在罩内，由欧洲的水星行星轨道器 MPO 携带。',
  },
  {
    id: 'capture',
    date: '11.21',
    name: '水星入轨',
    plate: 'capture',
    label: 'Mio 仍在罩内',
    alt: '从斜上方能看到 Mio 的八边形顶面及天线，外侧是银色的遮阳罩。',
    detail:
      '转移舱已在 9 月离开。两台轨道器一起进入水星轨道。从罩口望下去，里面有一颗八边形的卫星。',
  },
  {
    id: 'released',
    date: '12.09',
    name: 'Mio 分离',
    plate: 'mio',
    label: '独立飞行的 Mio',
    alt: '脱离组合体的八边形 Mio，长天线与伸杆在图中保持收拢。',
    detail:
      '22:47 UTC，Mio 离开遮阳罩。日本臼田地面站随后收到它的无线电信号。此图保留收拢的长天线和伸杆。',
  },
  {
    id: 'command',
    date: '12.16',
    name: '抛罩操作',
    plate: 'separated',
    label: '抛罩操作前',
    alt: '抛罩操作之前的 MPO，原本装有 Mio 的圆筒已经空了。',
    detail:
      '18:29 UTC，地面批准执行抛罩序列。早期遥测一度指向分离成功。图中是操作前的构型，罩内已经空了。',
  },
  {
    id: 'review',
    date: '12.18',
    name: '修正判断',
    plate: 'separated',
    label: 'MOSIF 仍在位',
    alt: 'Mio 离开后，空的 MOSIF 遮阳罩仍然连接在 MPO 上。',
    detail:
      '早期遥测指向分离成功。后续观测改变了这个判断。欧洲航天局在 12 月 18 日报告，空的 MOSIF 遮阳罩仍连在 MPO 上。',
  },
] as const

export default function JournalCover({
  sequence,
  choose,
}: {
  sequence: string | null
  choose: (s: string) => void
}) {
  const scene = sequences.find((row) => row.id === sequence) ?? sequences[4]
  const base = assetUrl('/images/plates/' + scene.plate)
  const model = '#/vehicles?model=bepicolombo&assembly=' + scene.plate
  return (
    <section aria-label="贝皮科伦坡号分离记录" className="mission-register">
      <header>
        <div>
          <small>BEPICOLOMBO</small>
          <span>水星轨道 · 2026</span>
        </div>
        <h2>
          Mio 已离开，
          <br />
          遮阳罩呢？
        </h2>
      </header>
      <div className="register-copy">
        <p aria-live="polite">{scene.detail}</p>
        <div>
          <a href="#/intelligence?read=briefing%2Fbepi-mosif">
            阅读分析 <MoveRight size={19} />
          </a>
          <a href="#/intelligence?view=missions&mission=bepicolombo">
            事件与出处 <ArrowUpRight size={15} />
          </a>
        </div>
      </div>
      <figure>
        <a href={model} aria-label={'打开三维模型，' + scene.label}>
          <ProgressivePlate
            src={base + '.webp'}
            preview={
              scene.plate === 'separated' ? openingPlate : base + '-192.webp'
            }
            srcSet={base + '-672.webp 672w, ' + base + '.webp 1536w'}
            sizes="(max-width: 800px) 95vw, (max-width: 1600px) 55vw, 880px"
            alt={scene.alt}
            width={1536}
            height={1024}
            fallback="仍可打开三维模型"
          />
          <span>
            <Box size={16} />
            三维查看
          </span>
        </a>
        <figcaption>
          <strong>{scene.label}</strong>
          <a href="#/research?view=bepi">
            构型示意 · 复核尺寸 <ArrowUpRight size={14} />
          </a>
        </figcaption>
      </figure>
      <div
        role="group"
        aria-label="按日期对照构型，时间为 UTC"
        className="register-ruler"
      >
        {sequences.map((row) => (
          <button
            key={row.id}
            type="button"
            onClick={() => choose(row.id)}
            aria-pressed={row.id === scene.id}
          >
            <span>{row.date}</span>
            <b>{row.name}</b>
          </button>
        ))}
      </div>
    </section>
  )
}
