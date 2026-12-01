import { useEffect, useState } from 'react'
import { ArrowDownToLine, ArrowLeft, ArrowUpRight } from 'lucide-react'
import dossier from '../research/soho-recovery-v21.json'
import frames from '../research/soho-frames-v21.json'
import { assetUrl } from './assetUrl'
import EitPixelReadout from './EitPixelReadout'
import AssetDownload from './AssetDownload'
import './soho-study.css'

const { stages, sources } = dossier
const file = (name: string) => assetUrl('/data/soho-recovery/' + name)
function Source({ id }: { id: string }) {
  const [title, url] = sources[id as keyof typeof sources]
  return (
    <a href={url} target="_blank" rel="noreferrer">
      {title} <ArrowUpRight size={13} />
    </a>
  )
}
function readSelection() {
  const params = new URLSearchParams(location.hash.split('?')[1])
  return {
    stage: stages.find((s) => s.id === params.get('stage')) || stages[0],
    frame: frames.find((f) => f.id === params.get('frame')) || frames[0],
  }
}
export default function SohoStudy() {
  const [{ stage, frame }, setSelection] = useState(readSelection)
  const [inspect, setInspect] = useState(false)
  const [xy, setXY] = useState<[number, number]>([512, 512])
  const [mark, setMark] = useState(false)
  useEffect(() => {
    const restore = () => setSelection(readSelection())
    window.addEventListener('hashchange', restore)
    return () => window.removeEventListener('hashchange', restore)
  }, [])
  function select(key: string, value: string) {
    const p = new URLSearchParams(location.hash.split('?')[1])
    p.set('view', 'soho')
    p.set(key, value)
    location.hash = '/research?' + p.toString()
  }
  return (
    <article className="soho-study">
      <header className="soho-opening">
        <div>
          <a href="#/research?material=records">
            <ArrowLeft size={15} /> 飞行日志与调查报告
          </a>
          <h1>SOHO 失联以后</h1>
          <p>
            1998 年夏天，地面先找回了雷达回波，随后听到断续的载波。直到十月，EIT
            相机才又留下太阳的全日面影像。值班日记、热分析图和原始曝光各自记下了这段时间的一部分。
          </p>
        </div>
        <figure>
          <img
            src={file('working.webp')}
            alt="1998 年 9 月，工程人员围在任务控制室终端旁核对记录"
            width="666"
            height="456"
          />
          <figcaption>
            9 月 16 至 17 日 · SOHO 恢复工作现场　
            <Source id="photos" />
          </figcaption>
        </figure>
      </header>
      <section className="soho-section">
        <header>
          <small>1998.06 — 1998.11</small>
          <h2>值班台上何时有了新证据？</h2>
          <p>
            选择日期，按当时地面已经收到的材料重读恢复过程。时刻均为世界时。
          </p>
        </header>
        <div className="soho-log">
          <nav aria-label="恢复事件">
            {stages.map((s) => (
              <button
                key={s.id}
                aria-pressed={s.id === stage.id}
                onClick={() => select('stage', s.id)}
              >
                <time>{s.date.replace('-', '.')}</time>
                {s.label}
              </button>
            ))}
          </nav>
          <div className="soho-entry" aria-live="polite">
            <small>
              1998-{stage.date}　{stage.time ? stage.time + ' UTC' : '按日发布'}
            </small>
            <h3>{stage.finding}</h3>
            <p>{stage.evidence}</p>
            <h4>当班仍待确认</h4>
            <p>{stage.limit}</p>
            <footer>
              {stage.sources.map((id) => (
                <Source key={id} id={id} />
              ))}
            </footer>
          </div>
        </div>
        <AssetDownload className="soho-download" href={file('events.csv')}>
          <ArrowDownToLine size={16} /> 下载事件与出处（CSV）
        </AssetDownload>
      </section>
      <section className="soho-section">
        <header>
          <small>EIT　/　1998.10.13</small>
          <h2>当晚传回的五份曝光</h2>
          <p>
            同一目录里有四个极紫外通道，195 Å
            拍了两次。选择文件查看当时的日冕、实际曝光时长和零值位置。
          </p>
        </header>
        <div className="soho-viewer">
          <figure className="soho-frame">
            <button
              type="button"
              className="soho-pick"
              aria-label="选择太阳影像上的像元，键盘激活可输入行列"
              onClick={(e) => {
                const bounds = e.currentTarget.getBoundingClientRect()
                if (e.detail > 0) {
                  const axis = (n: number) =>
                    Math.min(1023, Math.max(0, Math.floor(n * 1024)))
                  setXY([
                    1 + axis((e.clientX - bounds.left) / bounds.width),
                    1024 - axis((e.clientY - bounds.top) / bounds.height),
                  ])
                }
                setInspect(true)
              }}
            >
              <img
                width="1024"
                height="1024"
                src={file(frame.id + '.webp')}
                alt={
                  frame.time + ' UTC 所摄太阳，EIT ' + frame.sector + ' 通道'
                }
              />
            </button>
            {inspect && (
              <b
                aria-hidden="true"
                className="soho-cross"
                style={{
                  left: (100 * (xy[0] - 0.5)) / 1024 + '%',
                  bottom: (100 * (xy[1] - 0.5)) / 1024 + '%',
                }}
              />
            )}
            {mark &&
              frame.zeroTiles.map(([x, y]) => (
                <i
                  key={x + ',' + y}
                  style={{
                    left: (100 * x) / 1024 + '%',
                    bottom: (100 * y) / 1024 + '%',
                  }}
                />
              ))}
          </figure>
          <div className="soho-controls">
            <label htmlFor="soho-frame">EIT 归档文件</label>
            <select
              id="soho-frame"
              value={frame.id}
              onChange={(e) => select('frame', e.target.value)}
            >
              {frames.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.time}　·　{f.sector.replace('A', ' Å')}　·　{f.id}
                </option>
              ))}
            </select>
            <dl>
              <dt>通道 / SECTOR</dt>
              <dd>{frame.sector.replace('A', ' Å')}</dd>
              <dt>曝光 / EXPTIME</dt>
              <dd>{frame.exposure} s</dd>
              <dt>原始尺寸</dt>
              <dd>1024 × 1024</dd>
              <dt>零值像元 / DATAZER</dt>
              <dd>{frame.zeros.toLocaleString('zh-CN')}</dd>
            </dl>
            <label className="soho-check">
              <input
                type="checkbox"
                checked={mark}
                onChange={(e) => setMark(e.target.checked)}
              />{' '}
              在影像上圈出零值区
            </label>
            <p aria-live="polite">
              {frame.zeros
                ? '原始数组含三个 32 × 32 的全零块，其中两个上下相接。它们的边界沿像素网格排列。归档头记录了总数，没有给出这些块的成因。'
                : '对本帧逐像元计数，零值为 0。切换到 21:18 的 171 Å 图像可查看三块零值区。'}
            </p>
            <button
              className="soho-probe-toggle"
              type="button"
              aria-expanded={inspect}
              onClick={() => setInspect(!inspect)}
            >
              {inspect ? '收起像元读数' : '检查原始像元'}
            </button>
            {inspect && (
              <EitPixelReadout
                key={frame.id}
                url={file(frame.id + '.fts.gz')}
                xy={xy}
                choose={setXY}
                hasZero={frame.zeros > 0}
              />
            )}
            <AssetDownload
              className="soho-download"
              href={file(frame.id + '.fts.gz')}
            >
              <ArrowDownToLine size={15} /> {frame.id}.fts.gz
            </AssetDownload>
          </div>
        </div>
        <details className="soho-method">
          <summary>这些灰度值怎样显示？怎样复算？</summary>
          <p>
            从 Level 0.5 文件读取有符号 16 位整数。浏览图把第一个 FITS
            图像行放在底部。图像保留探测器方位，未转为日北朝上。每帧独立取非零值第
            1 与 99.5 百分位，按反双曲正弦拉伸。当前两端为 {frame.low} 和{' '}
            {frame.high} DN。不同曝光、不同通道的屏幕亮度不适合直接相除。FITS 的
            TIME-OBS 是曝光时刻，DATE 是文件制作日期。
          </p>
          <p>
            将清单与脚本下载到同一目录，运行{' '}
            <code>python verify.py --fetch</code> 从 NRL
            核对原件。若已下载五份压缩 FITS，可在同一目录运行{' '}
            <code>python verify.py</code> 离线复算。脚本核对解压后的
            SHA-256，逐像元计数，并检查三块零值的坐标覆盖。
          </p>
          <footer>
            <AssetDownload href={file('frames.json')}>
              文件清单与哈希
            </AssetDownload>
            <AssetDownload href={file('verify.py')}>
              Python 核对脚本
            </AssetDownload>
            <Source id="eit" />
          </footer>
        </details>
      </section>
      <section className="soho-section">
        <header>
          <small>CELIAS　/　热分析</small>
          <h2>工程师手里的两张温度预报</h2>
          <p>
            在平台恢复指向前，P. Ayache
            为载荷舱计算了两个加热工况。沿图例找到同一部件，再读横轴经过的小时数和纵轴摄氏温度。两张图的纵轴范围不同。
          </p>
        </header>
        <div className="soho-models">
          {[
            ['celias-off.gif', '替代加热器关闭'],
            ['celias-on.gif', '按指定占空比加热'],
          ].map(([img, title]) => (
            <figure key={img}>
              <a href={file(img)} target="_blank" rel="noreferrer">
                <img
                  width="792"
                  height="612"
                  loading="lazy"
                  src={file(img)}
                  alt={'CELIAS 载荷温度模型：' + title + '，点击查看原图'}
                />
              </a>
              <figcaption>{title} · MMS-F / SOHO</figcaption>
            </figure>
          ))}
        </div>
        <p>
          工况表为 CTOF、MTOF 列出 100%，为 STOF、DPU 列出
          90%。这些百分数是这次热分析采用的输入。要检验预测是否贴近飞行实况，还需同一测点的遥测、实际加热时段和两者共同的时间原点。
        </p>
        <footer>
          <Source id="thermal" />
          <Source id="settings" />
        </footer>
      </section>
      <section className="soho-section soho-notes">
        <header>
          <small>故障调查 / 复验</small>
          <h2>把仿真接回飞行记录</h2>
        </header>
        <div>
          <h3>地面两套模拟器没有给出一致结果</h3>
          <p>
            联合调查报告记载，NASA
            模拟器没有同步全部星上软件改动，无法独立证实预定操作序列。执行时，两套模拟器之间的差异仍在分析。委员会将事故追溯到地面程序、状态判断和运行管理的多项失误。复查一项地面试验，首先要写明机上软件版本、模拟器版本、两边的初始状态，以及差异由谁复核。
          </p>
          <Source id="board" />
        </div>
        <div>
          <h3>相机给出图像以后，校准仍在继续</h3>
          <p>
            LASCO 团队在 10 月 13 日分别做了零秒、60 秒和 300
            秒暗场，并检查灯和快门。10 月 15 日的日志还记录了 C3
            偏振产品的问题。因此，检查文件传输、检查成像、验收派生科学量，各需要自己的样本和判据。
          </p>
          <Source id="lasco" />
        </div>
      </section>
    </article>
  )
}
