import {readFile,writeFile} from 'node:fs/promises';
const root=new URL('../',import.meta.url);
const read=async name=>JSON.parse(await readFile(new URL(`research/${name}.json`,root),'utf8'));
const briefings=await read('briefings');
const payload={briefings:briefings.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3).map(({id,title,date})=>({id,title,date}))};
await writeFile(new URL('research/home-bootstrap.json',root),JSON.stringify(payload,null,2)+'\n');
console.log('Prepared three headline links for the homepage.');
