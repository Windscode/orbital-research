import {clockText, groundHeight, observation, passage, type Events, type Orbit, type Reference} from './geometry'

/** Piecewise constant source and load. Positive energy is a net surplus.
 * No battery efficiency, clipping, bus losses or partial-disk correction. */
export function energyAt(seconds:number, events:Events, load:number, solar:number){
  const dark = Math.max(0, Math.min(events.sun.egress, seconds) - events.sun.ingress)
  return ((seconds-dark)*solar - seconds*load)/3600
}
export function energyBudget(span:number, events:Events, load:number, solar:number){
  return {
    eclipse:load*events.sun.duration/3600,
    end:energyAt(span,events,load,solar),
    threshold:solar*(1-events.sun.duration/span),
  }
}
export function passCsv(o:Orbit, ref:Reference, offset:number, load:number, solar:number, interval=10){
  const events=passage(o,offset)
  const rows=[
    'utc,elapsed_s,frame,x_km,y_km,z_km,vx_km_s,vy_km_s,vz_km_s,lat_deg,east_lon_deg,reference_height_km,LOLA_m,radial_clearance_km,limb_offset_km,sun_center_margin_deg,earth_center_margin_deg,sun_center_visible,earth_center_visible,assumed_load_W,assumed_solar_W,net_Wh'
  ]
  for(let t=0;t<=o.span;t+=interval) {
    const p=observation(o,t,offset), h=groundHeight(ref,t)
    rows.push([
      o.utc.slice(0,11)+clockText(o,t)+'Z',t,o.frame,
      ...p.r.map(x=>x.toFixed(7)),...p.v.map(x=>x.toFixed(10)),
      p.lat.toFixed(5),p.lon.toFixed(5),p.height.toFixed(5),Math.round(h*1000),
      (p.height-h).toFixed(5),offset,p.sunAngle.toFixed(6),p.earthAngle.toFixed(6),
      Number(p.sunAngle>=0),Number(p.earthAngle>=0),load,solar,
      energyAt(t,events,load,solar).toFixed(5)
    ].join(','))
  }
  return rows.join('\r\n')+'\r\n'
}
