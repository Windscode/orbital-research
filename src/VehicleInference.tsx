import type {Vehicle} from './types';

export default function VehicleInference({vehicle}: {vehicle: Vehicle}) {
  const labels={derived:'依据公开量推算',reproduced:'已有复算结果',proposal:'尚待验证的问题'} as const;
  return <section className="vehicle-inference" aria-label="型号建模记录">
    <h2><span className="legend-dot inferred"/>建模依据与研究问题</h2>
    {vehicle.inference.map(item => <article className="inference-note" key={item.parameter}>
      {item.stage&&<span className={'inference-stage '+item.stage}>{labels[item.stage]}</span>}
      <h3>{item.parameter}</h3>
      <p>{item.method}</p>
      <dl><dt>输入条件</dt><dd>{item.assumptions}</dd><dt>能从资料中确定什么</dt><dd>{item.uncertainty}</dd></dl>
    </article>)}
  </section>;
}
