import {useEffect, useId, useRef, useState} from 'react';
import {clockTime, rangeKm, rmsMm} from './slrObservations';
import type {NormalPoint} from './slrObservations';

const metrics = [
  { id: 'range', label: '测站斜距', unit: 'km', get: (p: NormalPoint) => rangeKm(p.flightSeconds) },
  { id: 'returns', label: '合并回波', unit: '次', get: (p: NormalPoint) => p.returns },
  { id: 'rms', label: '窗内离散度', unit: 'mm', get: (p: NormalPoint) => rmsMm(p.rmsPs) },
] as const;

export default function LaserRangeChart({points, selected, onSelect}: {
  points: NormalPoint[]; selected: number; onSelect: (i: number) => void;
}) {
  const [mode, setMode] = useState<typeof metrics[number]['id']>('range');
  const plot = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(610);
  useEffect(() => {
    if (!plot.current) return;
    const observer = new ResizeObserver(entries => {
      setWidth(Math.max(265, Math.round(entries[0].contentRect.width)));
    });
    observer.observe(plot.current);
    return () => observer.disconnect();
  },[]);
  const metric = metrics.find(item => item.id === mode)!;
  const values = points.map(metric.get);
  const first = points[0].seconds, last = points.at(-1)!.seconds;
  const min = mode === 'returns' ? 0 : Math.min(...values), max = Math.max(...values);
  const rawStep = Math.max((max - min) / 4, 0.1);
  const scale = 10 ** Math.floor(Math.log10(rawStep));
  const step = ([1, 2, 5, 10].find(value => value >= rawStep / scale) ?? 10) * scale;
  const low = Math.floor(min / step) * step, high = Math.max(low + step, Math.ceil(max / step) * step);
  const yTicks = Array.from({length: Math.round((high - low) / step) + 1}, (_, i) => low + i * step);
  const left = 46, right = width - 36;
  const x = (sec: number) => left + (sec - first) / (last - first) * (right - left);
  const y = (v: number) => 170 - (v - low) / (high - low) * 135;
  const titleId = useId();
  const pointsAttr = points.map((p, i) => `${x(p.seconds)},${y(values[i])}`).join(' ');
  return <div className="slr-chart">
    <div className="slr-chart-menu" role="group" aria-label="纵轴读数">
      {metrics.map(item => <button key={item.id} aria-pressed={mode === item.id} onClick={() => setMode(item.id)}>{item.label}</button>)}
    </div>
    <svg ref={plot} viewBox={`0 0 ${width} 207`} role="group" aria-labelledby={titleId}>
      <title id={titleId}>{metric.label}随观测时间变化，点可选。横轴为 UTC，纵轴单位为 {metric.unit}。</title>
      <text x="12" y="17">{metric.unit}</text>
      {yTicks.map(t => <g key={t}><line className="slr-scope-grid" x1={left} x2={right} y1={y(t)} y2={y(t)}/><text x={left-7} y={y(t)+4} textAnchor="end">{Number(t.toFixed(1))}</text></g>)}
      {[0, 0.5, 1].map(f => {
        const s = first + f * (last - first);
        return <g key={f}><line className="slr-scope-grid" x1={x(s)} x2={x(s)} y1="35" y2="175"/><text x={x(s)} y="195" textAnchor="middle">{clockTime(s)}</text></g>;
      })}
      <line className="slr-cursor" x1={x(points[selected].seconds)} x2={x(points[selected].seconds)} y1="25" y2="171"/>
      {mode === 'range' && <polyline className="slr-scope-path" points={pointsAttr}/>}
      {points.map((point, i) => <g key={point.seconds} className="slr-scope-point" role="button" tabIndex={0}
        aria-pressed={selected === i} aria-label={`标准点 ${i+1}，${clockTime(point.seconds)} UTC，${metric.label} ${Number(values[i].toFixed(2))} ${metric.unit}`}
        onClick={() => onSelect(i)} onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ' ') {e.preventDefault(); onSelect(i);}
        }}>
        {mode !== 'range' && <line x1={x(point.seconds)} x2={x(point.seconds)} y1={y(values[i])} y2="170" className="slr-stem"/>}
        <circle cx={x(point.seconds)} cy={y(values[i])} r="15" fill="transparent"/>
        <circle className="slr-mark" cx={x(point.seconds)} cy={y(values[i])} r={selected === i ? 6 : 4}/>
      </g>)}
    </svg>
    <p>{mode === 'range' ? '横轴按实际发射时刻排列。折线连接相邻标准点，点间没有连续观测值。' : mode === 'returns' ? '一根线代表一个标准点。回波数是测站筛选后合并的观测次数。' : '窗内均方根按双程光时换算为单程等效毫米，描述去趋势后各回波的散布。'}</p>
  </div>;
}
