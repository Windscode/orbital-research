import {useId, useRef, useState} from 'react';
import type {PointerEvent} from 'react';
import {ArrowUpRight, Crosshair, Expand, Sun} from 'lucide-react';
import study from '../research/viking-camera-v19.json';
import {vehicleImages} from './media';
import {useMediaViewer} from './VisualMedia';
import './viking-camera.css';

const collection = vehicleImages(study.vehicleId);
type Frame = typeof study.frames[number];
type Point = {x: number; y: number};

function PixelInspector({frame}: {frame: Frame}) {
  const media = collection.find(item => item.id === frame.mediaId)!;
  const openMedia = useMediaViewer();
  const picture = useRef<HTMLImageElement>(null);
  const [pixels, setPixels] = useState<Uint8Array | null>(null);
  const [point, setPoint] = useState<Point>(frame.landmarks[0]);
  const [bright, setBright] = useState(false);
  const [failed, setFailed] = useState(false);
  const id = useId();
  const missing = frame.missingColumns.some(column => column === point.x);
  const dn = pixels?.[(point.y - 1) * frame.width + point.x - 1];

  function loadPixels() {
    const image = picture.current;
    if (!image || image.naturalWidth !== frame.width || image.naturalHeight !== frame.height) {
      setFailed(true);
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = frame.width;
    canvas.height = frame.height;
    const context = canvas.getContext('2d');
    if (!context) {
      setFailed(true);
      return;
    }
    try {
      context.drawImage(image, 0, 0);
      // Read the unfiltered source once. Reject a rescaled, recoloured or
      // otherwise incompatible raster before reporting any camera codes.
      const {data} = context.getImageData(0, 0, frame.width, frame.height);
      const gray = new Uint8Array(frame.width * frame.height);
      let sum = 0;
      for (let i = 0; i < gray.length; i++) {
        const offset = 4 * i, value = data[offset];
        if (value % 4 || value !== data[offset + 1] || value !== data[offset + 2] ||
            data[offset + 3] !== 255) throw new Error('影像编码与 EDR 不符');
        gray[i] = value;
        sum += value;
      }
      if (sum !== frame.checksum) throw new Error('灰度和与 EDR 不符');
      setPixels(gray);
    } catch {
      setFailed(true);
    }
  }

  function pickPoint(event: PointerEvent<HTMLImageElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;
    const at = (fraction: number, size: number) => Math.max(1, Math.min(size, Math.floor(fraction * size) + 1));
    setPoint({x: at((event.clientX - bounds.left) / bounds.width, frame.width), y: at((event.clientY - bounds.top) / bounds.height, frame.height)});
  }

  return <div className="vk-inspector">
    <div className="vk-image-options">
      <span><Crosshair size={14} aria-hidden="true"/> 选取像元</span>
      <button type="button" aria-pressed={bright} onClick={() => setBright(!bright)}><Sun size={14} aria-hidden="true"/> 提亮显示</button>
      <button type="button" onClick={() => openMedia(media, collection)}><Expand size={14} aria-hidden="true"/> 查看大图</button>
    </div>
    <div className="vk-plane">
      <img ref={picture} src={media.src} width={frame.width} height={frame.height} alt={media.alt}
        onLoad={loadPixels} onError={() => setFailed(true)} onPointerDown={pickPoint} draggable={false}
        className={bright ? 'vk-bright' : ''}/>
      <span className="vk-cross" aria-hidden="true" style={{left: `${(point.x - 0.5) / frame.width * 100}%`, top: `${(point.y - 0.5) / frame.height * 100}%`}}/>
    </div>
    <div className="vk-presets" aria-label="图中的位置">
      {frame.landmarks.map(p => <button type="button" key={p.name} aria-pressed={point.x === p.x && point.y === p.y} onClick={() => setPoint(p)}>{p.name}</button>)}
    </div>
    <div className="vk-readout">
      <div className="vk-coordinates">
        {(['x','y'] as const).map(axis => <div key={axis}>
          <label htmlFor={id + axis}>{axis === 'x' ? '列' : '行'} <strong>{point[axis]}</strong></label>
          <input id={id + axis} type="range" min="1" max={axis === 'x' ? frame.width : frame.height} value={point[axis]}
            aria-label={axis === 'x' ? '图像列' : '图像行'} onChange={e => setPoint({...point, [axis]: e.target.valueAsNumber})}/>
        </div>)}
      </div>
      <div className="vk-values" role="status" aria-label="所选像元读数">
        <div><small>归档灰度 DN</small><strong>{dn ?? '—'}</strong></div>
        <div><small>{missing ? '采样标记' : '相机 6 位码'}</small><strong className={missing ? 'vk-missing' : ''}>{missing ? '缺测' : dn === undefined ? '—' : dn / 4}</strong></div>
      </div>
    </div>
    <p className="vk-hint">{failed ? '图片采样不可用。可在下方下载带标签的 PDS 文件，读取对应行列。' : missing ? '首幅最右一列的 512 个像元全部补零。这个位置没有返回测量值。' : '左上角为第 1 行、第 1 列。相机会把电信号量化为 0–63，地面制作 EDR 时将数值乘以 4。归档灰度还没有换算为物理亮度。'}{bright && ' 提亮只改变屏幕显示。'}</p>
    <dl className="vk-metadata">
      <div><dt>像元网格 · 列 × 行</dt><dd>{frame.width} × {frame.height}</dd></div>
      <div><dt>相机方位 · 起点至终点</dt><dd>{frame.azimuth[0]}° → {frame.azimuth[1]}°</dd></div>
      <div><dt>中心仰角 / 采样间隔</dt><dd>{frame.centerElevation}° / {frame.interval}°</dd></div>
      <div><dt>扫描区间 · UTC</dt><dd>{frame.startUtc} – {frame.stopUtc}</dd></div>
    </dl>
    <p className="vk-purpose">{frame.purpose}</p>
    <a className="vk-file" href={media.assetUrl} target="_blank" rel="noreferrer">下载 {frame.product} 带标签原始文件 <ArrowUpRight size={15}/></a>
  </div>;
}

export default function VikingCameraStudy({onModel}: {onModel: (part: 'cameras' | 'footpads') => void}) {
  const [selected, select] = useState(0);
  const frame = study.frames[selected];
  const openMedia = useMediaViewer();
  const diagram = collection.find(item => item.id === 'viking-lander-components');

  return <section className="viking-camera-study" aria-label="维京一号双帧读图">
    <header className="vk-heading"><div>CHRYSE PLANITIA <span>1976.07.20</span></div>
      <h2>维京一号落地后的两幅扫描</h2>
      <p>相机先低头看脚垫，再抬起视线扫向地平线。两张图都来自着陆日的 2 号相机。点选岩块或天空，可以读到当时传回的数字。</p>
    </header>
    <div className="vk-switch" role="group" aria-label="选择扫描记录">
      {study.frames.map((item, i) => <button type="button" key={item.product} aria-pressed={selected === i} onClick={() => select(i)}>
        <span>{item.name}</span><small>{item.product} · {item.mode}</small>
      </button>)}
    </div>
    <PixelInspector key={frame.product} frame={frame}/>
    <div className="vk-model-links">
      <strong>在三维模型中找部件</strong>
      <p>两根直立的镜筒在平台上方，三只浅盘位于支腿末端。模型按组着色，保留整机供位置对照。</p>
      <button type="button" onClick={() => onModel('cameras')}>定位双扫描相机 <ArrowUpRight size={14}/></button>
      <button type="button" onClick={() => onModel('footpads')}>定位三只脚垫 <ArrowUpRight size={14}/></button>
      <a className="vk-file" href="#/research?view=viking-stereo&pair=survey">加入 1 号相机的全景做双目测距 <ArrowUpRight size={14}/></a>
    </div>
    <details className="vk-notes"><summary>这两幅图在相机里是怎样形成的？</summary>
      <p>相机的反射镜从低仰角向上转动，每个方位采 512 个点。随后镜面复位，相机头转到下一个方位，逐列扫完一幅图。第一幅的名义采样间隔为 0.04°，第二幅换用 0.12°。档案把它们整理成可逐行读取的矩形像元数组。</p>
      <p>角度以相机自身为基准。两幅图的仰角和方位覆盖均有改变。两者的时间取自产品标签，字典注明结束时刻为近似值。</p>
      <a href={study.camera} target="_blank" rel="noreferrer">PDS 卷册 · 相机结构与数据处理 ↗</a>
      <a href={study.dictionary} target="_blank" rel="noreferrer">标签字段及角度定义 ↗</a>
    </details>
    <details className="vk-notes"><summary>照片里是哪只脚垫？</summary>
      <p>首幅右下方是 3 号脚垫。美国地质调查局的任务研究报告图 16A 和图 86A 都列出了原始帧号 12A001/000。
        图 5 也把 3 号腿画在 2 号相机一侧，与本帧的扫描方位一致。NASA 的任务初报第 32 至 33 页同样写明 3 号。
        后来的 PIA00381 图注写成 2 号，这里采用带原始帧号的任务记录。</p>
      <a href={study.footpadFrame} target="_blank" rel="noreferrer">USGS 图 16A · 原始帧号与脚垫编号 ↗</a>
      <a href={study.earlyResults} target="_blank" rel="noreferrer">NASA 任务初报 · 图 4-1 和图 4-2 ↗</a>
      <a href={study.pressKit} target="_blank" rel="noreferrer">NASA 飞前资料 · First Pictures ↗</a>
      <a href={study.photojournal} target="_blank" rel="noreferrer">NASA/JPL 实拍图注 · PIA00381 ↗</a>
    </details>
    <footer className="vk-credit">影像由 Viking Lander Imaging Team 取得，E. A. Guinness 归档于 NASA PDS（1997）。本站自 EDR 中无损提取像元，保留原图大小、方向和缺列。
      <div><a href={study.index} target="_blank" rel="noreferrer">着陆器 1 全部影像索引 ↗</a>
      {diagram && <button type="button" onClick={() => openMedia(diagram, collection)}>查看着陆器结构图 ↗</button>}</div>
    </footer>
  </section>;
}
