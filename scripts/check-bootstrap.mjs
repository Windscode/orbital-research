import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const read=async name=>JSON.parse(await readFile(new URL(`../research/${name}.json`,import.meta.url),'utf8'));
const [boot,briefings]=await Promise.all(['home-bootstrap','briefings'].map(read));
const expected=briefings.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,3).map(({id,title,date})=>({id,title,date}));
assert.deepEqual(boot,{briefings:expected});
console.log('PASS: The homepage carries only verified headline links, not full catalog records.');
