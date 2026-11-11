import assert from 'node:assert/strict';
import {loadTypeScript} from './load-typescript.mjs';
const {parseSavedList,readSavedList,toggleSavedList}=loadTypeScript('src/savedLists.ts');
const values=new Map();let blocked=false;
globalThis.localStorage={getItem:k=>{if(blocked)throw Error('blocked');return values.get(k)??null;},setItem:(k,v)=>{if(blocked)throw Error('blocked');values.set(k,v);}};
assert.deepEqual(parseSavedList('["a","a",3,null]'),['a']);assert.deepEqual(parseSavedList('{}'),[]);assert.deepEqual(parseSavedList('bad'),[]);
await toggleSavedList('reading','a',[]);
// Tab B has not received Tab A's event. It must merge current storage, not its stale array.
await toggleSavedList('reading','b',[]);assert.deepEqual(readSavedList('reading'),['a','b']);
values.clear();assert.deepEqual(readSavedList('reading',['a','b']),[]);
await toggleSavedList('reading','c',['a','b']);assert.deepEqual(readSavedList('reading'),['c']);
values.set('reading','["newer"]');assert.deepEqual(readSavedList('reading'),['newer']);
blocked=true;const session=await toggleSavedList('reading','local',['session']);assert.deepEqual(session,{values:['session','local'],persisted:false});
blocked=false;
// Exercise serialization contract with competing callers and an async lock queue.
let queue=Promise.resolve();Object.defineProperty(globalThis,'navigator',{configurable:true,value:{locks:{request:(_key,task)=>{const result=queue.then(task);queue=result.catch(()=>{});return result;}}}});
values.clear();await Promise.all([toggleSavedList('reading','x',[]),toggleSavedList('reading','y',[])]);assert.deepEqual(readSavedList('reading'),['x','y']);
console.log('PASS saved lists: malformed data, stale snapshots, clear without resurrection, current storage reread, blocked persistence, serialized concurrent writes.');
