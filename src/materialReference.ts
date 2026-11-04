// UR 304L physical properties; L/L20 endpoints derived from interval-mean alpha.
export const ur304l=[
 {temperatureC:20,cp:500,k:15,ratio:1},
 {temperatureC:100,cp:500,k:16,ratio:1+16e-6*80},
 {temperatureC:200,cp:520,k:17.5,ratio:1+17e-6*180},
 {temperatureC:300,cp:530,k:19,ratio:1+17e-6*280},
 {temperatureC:400,cp:540,k:20.5,ratio:1+18e-6*380},
 {temperatureC:500,cp:540,k:22,ratio:1+18e-6*480}
];
export function materialReference(temperatureC:number,lengthM:number){
 if(!Number.isFinite(temperatureC)||temperatureC<20||temperatureC>500||!Number.isFinite(lengthM)||lengthM<=0)throw Error('材料参考仅支持 20–500°C 与正长度');
 const upper=ur304l.findIndex(p=>p.temperatureC>=temperatureC),j=Math.max(1,upper),a=ur304l[j-1],b=ur304l[j],weight=(temperatureC-a.temperatureC)/(b.temperatureC-a.temperatureC);
 const mix=(field:'cp'|'k'|'ratio')=>a[field]+weight*(b[field]-a[field]);
 return {temperatureC,lengthM,ratio:mix('ratio'),expansionMm:(mix('ratio')-1)*lengthM*1000,cp:mix('cp'),k:mix('k'),lower:a,upper:b,weight};
}
