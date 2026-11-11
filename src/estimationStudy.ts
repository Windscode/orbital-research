/** Synthetic constant-velocity experiment. SI units, independent ensemble at each epoch. */
export type EstimatorScenario='matched'|'gap'|'low-r'|'zero-q'|'bias';
export const estimatorScenarios:Record<EstimatorScenario,{title:string;detail:string;q:number;sigma:number;bias:number;gap:boolean}>={
 matched:{title:'模型匹配',detail:'滤波器使用与生成过程相同的 Q 和 R。检查统计带的含义。',q:.1,sigma:10,bias:0,gap:false},
 gap:{title:'观测中断',detail:'20–40 s（含端点）没有观测；只传播状态和协方差，41 s 恢复更新。',q:.1,sigma:10,bias:0,gap:true},
 'low-r':{title:'低估观测噪声',detail:'真实测量标准差为 10 m，滤波器却使用 3 m；R 从 100 变为 9 m²。',q:.1,sigma:3,bias:0,gap:false},
 'zero-q':{title:'忽略过程噪声',detail:'真实运动仍受随机加速度扰动，滤波器将过程噪声 Q 置零。',q:0,sigma:10,bias:0,gap:false},
 bias:{title:'未建模测量偏置',detail:'60 s 起观测增加 +25 m；滤波器未设置偏置状态，也不做异常值剔除。',q:.1,sigma:10,bias:25,gap:false}
};
export const ensembleSize=200;
// Independent chi-square quantiles (Poisson finite sum and bisection), not temporal confidence intervals.
export const consistencyBounds={nees:[1.7324088268145612,2.286527409830326],nis:[.8136399125092223,1.2052894775315546]} as const;
export type EstimatorPoint={time:number;truthPosition:number;truthVelocity:number;position:number;velocity:number;p00:number;p01:number;p11:number;measurement:number|null;innovation:number|null;innovationVariance:number|null;nis:number|null;nees:number;error:number;bound:number};
export type EnsemblePoint={time:number;anees:number;anis:number|null;positionRmse:number;positionCoverage:number};
export type EstimatorResult={scenario:EstimatorScenario;seed:number;trace:EstimatorPoint[];ensemble:EnsemblePoint[]};
export function gaussianGenerator(seed:number){
 let s=seed>>>0,spare:number|null=null;
 const uniform=()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return (s+.5)/4294967296;};
 return ()=>{if(spare!==null){const z=spare;spare=null;return z;}const r=Math.sqrt(-2*Math.log(uniform())),a=2*Math.PI*uniform();spare=r*Math.sin(a);return r*Math.cos(a);};
}
export function processCovariance(q:number,dt:number){
 if(!Number.isFinite(q)||q<0||!Number.isFinite(dt)||dt<=0)throw new Error('q ≥ 0 and dt > 0 must be finite');
 return [q*dt**3/3,q*dt**2/2,q*dt] as const;
}
export function filterStep(position:number,velocity:number,p00:number,p01:number,p11:number,q:number,r:number,measurement:number|null){
 if(!(r>0)||!Number.isFinite(r))throw new Error('R must be positive');
 const Q=processCovariance(q,1),xp=position+velocity,a=p00+2*p01+p11+Q[0],b=p01+p11+Q[1],c=p11+Q[2];
 if(measurement===null)return {position:xp,velocity,p00:a,p01:b,p11:c,innovation:null,innovationVariance:null,nis:null};
 const innovation=measurement-xp,S=a+r,k0=a/S,k1=b/S,u=1-k0;
 // Joseph: (I-KH) P- (I-KH)^T + K R K^T.
 return {position:xp+k0*innovation,velocity:velocity+k1*innovation,p00:u*u*a+k0*k0*r,p01:u*(b-k1*a)+k0*k1*r,p11:c-2*k1*b+k1*k1*a+k1*k1*r,innovation,innovationVariance:S,nis:innovation*innovation/S};
}
export function runEstimator(scenario:EstimatorScenario='matched',seed=20261111):EstimatorResult{
 if(!Object.hasOwn(estimatorScenarios,scenario)||!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw new Error('Invalid scenario or uint32 seed');
 const setting=estimatorScenarios[scenario],normal=gaussianGenerator(seed),trace:EstimatorPoint[]=[],ensemble:EnsemblePoint[]=Array.from({length:121},(_,time)=>({time,anees:0,anis:time===0||(setting.gap&&time>=20&&time<=40)?null:0,positionRmse:0,positionCoverage:0}));
 const l00=Math.sqrt(.1/3),l10=.05/l00,l11=Math.sqrt(.1-l10*l10);
 for(let trial=0;trial<ensembleSize;trial++){
  let tp=20*normal(),tv=1+5*normal(),p=0,v=1,a=400,b=0,c=25;
  for(let time=0;time<=120;time++){
   let measurement:number|null=null,innovation:number|null=null,innovationVariance:number|null=null,nis:number|null=null;
   if(time>0){
    const u=normal(),w=normal(),measurementNoise=10*normal();
    tp+=tv+l00*u;tv+=l10*u+l11*w;
    // Draw even when missing so every scenario has the same underlying random trajectory.
    measurement=setting.gap&&time>=20&&time<=40?null:tp+measurementNoise+(time>=60?setting.bias:0);
    const next=filterStep(p,v,a,b,c,setting.q,setting.sigma**2,measurement);
    p=next.position;v=next.velocity;a=next.p00;b=next.p01;c=next.p11;innovation=next.innovation;innovationVariance=next.innovationVariance;nis=next.nis;
   }
   const error=p-tp,ev=v-tv,nees=(c*error*error-2*b*error*ev+a*ev*ev)/(a*c-b*b),bound=1.959963984540054*Math.sqrt(a),row=ensemble[time];
   row.anees+=nees/ensembleSize;if(nis!==null)row.anis!+=nis/ensembleSize;row.positionRmse+=error*error/ensembleSize;row.positionCoverage+=Number(Math.abs(error)<=bound)/ensembleSize;
   if(trial===0)trace.push({time,truthPosition:tp,truthVelocity:tv,position:p,velocity:v,p00:a,p01:b,p11:c,measurement,innovation,innovationVariance,nis,nees,error,bound});
  }
 }
 for(const row of ensemble)row.positionRmse=Math.sqrt(row.positionRmse);
 return {scenario,seed,trace,ensemble};
}
export function estimationPacket(result:EstimatorResult){return {
 schema:'orbital-estimation/v1',createdFrom:'Synthetic teaching experiment; not spacecraft telemetry',
 model:{states:['position_m','velocity_m_s'],dt_s:1,steps:120,trials:ensembleSize,initialEstimate:[0,1],initialCovariance:[[400,0],[0,25]],trueProcessSpectralDensity_m2_s3:.1,trueMeasurementSigma_m:10,processCovariance:'q [[dt^3/3, dt^2/2], [dt^2/2, dt]]',filter:estimatorScenarios[result.scenario],random:'uint32 LCG 1664525 / 1013904223; midpoint uniform; Box-Muller with cached sine; trial-major, initial p/v then per-step process pair and measurement'},
 interpretation:{error:'estimate minus truth',covariance:'posterior; prediction only when measurement missing',bounds:'95% pointwise independent-ensemble chi-square acceptance; not simultaneous time coverage',neesBounds:consistencyBounds.nees,nisBounds:consistencyBounds.nis,positionBand:'1.959963984540054 * sqrt(P00), marginal position only',missing:'JSON null; CSV empty'},...result
};}
export function estimationCsv(r:EstimatorResult){return ['time_s,truth_position_m,estimate_position_m,error_m,position_95halfwidth_m,truth_velocity_m_s,estimate_velocity_m_s,P00_m2,P01_m2_s,P11_m2_s2,measurement_m,innovation_m,S_m2,NIS,NEES,ANEES,ANIS,ensemble_position_RMSE_m,ensemble_position_coverage',...r.trace.map((p,i)=>{const e=r.ensemble[i];return [p.time,p.truthPosition,p.position,p.error,p.bound,p.truthVelocity,p.velocity,p.p00,p.p01,p.p11,p.measurement,p.innovation,p.innovationVariance,p.nis,p.nees,e.anees,e.anis,e.positionRmse,e.positionCoverage].map(v=>v??'').join(',');})].join('\n');}
