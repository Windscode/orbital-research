import {ArrowUpRight} from 'lucide-react';
import type {Vehicle} from './types';

export default function VehicleInference({vehicle}: {vehicle: Vehicle}) {
  const hasProposal = vehicle.inference.some(item => 'stage' in item && item.stage === 'proposal');
  return <section className="vehicle-inference" aria-label="型号建模记录">
    <h2><span className="legend-dot inferred"/>{hasProposal ? '待验证的建模问题' : '参数推算与依据'}</h2>
    {vehicle.inference.map(item => <article className="inference-note" key={item.parameter}>
      <h3>{item.parameter}</h3>
      <p>{item.method}</p>
      <dl><dt>输入条件</dt><dd>{item.assumptions}</dd><dt>能从资料中确定什么</dt><dd>{item.uncertainty}</dd></dl>
    </article>)}
    {hasProposal && <p className="reader-footnote">部件划分见本页“系统组成与功能”。进行质量建模还需取得部件质量、局部质心、安装坐标和惯性张量。
      {' '}<a href="#/knowledge?read=lesson%2Fmass-properties">组合体质量、质心与惯量的计算方法 <ArrowUpRight size={12}/></a>
    </p>}
  </section>;
}
