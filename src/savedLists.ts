export function parseSavedList(raw:string|null):string[]{try{const value:unknown=JSON.parse(raw||'[]');return Array.isArray(value)?[...new Set(value.filter((v):v is string=>typeof v==='string'))]:[];}catch{return [];}}
export function readSavedList(key:string,fallback:string[]=[]){try{return parseSavedList(localStorage.getItem(key));}catch{return fallback;}}
export async function toggleSavedList(key:string,id:string,fallback:string[]){
 const update=()=>{const current=readSavedList(key,fallback),values=current.includes(id)?current.filter(v=>v!==id):[...current,id];try{localStorage.setItem(key,JSON.stringify(values));return {values,persisted:true};}catch{return {values,persisted:false};}};
 // Web Locks serializes read-modify-write across same-origin tabs where available.
 if(typeof navigator!=='undefined'&&navigator.locks)return navigator.locks.request(key,update);
 return update();
}
