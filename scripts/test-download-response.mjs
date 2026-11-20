import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {loadTypeScript} from './load-typescript.mjs';
const {readDownload}=loadTypeScript(fileURLToPath(new URL('../src/downloadResponse.ts',import.meta.url)));
assert.equal((await readDownload(new Response(new Uint8Array([0,1,2])),'grid.tif')).size,3);
for(const reply of [new Response(null,{status:204}),new Response(''),new Response('Failure',{status:404}),new Response('<html>app</html>',{headers:{'content-type':'text/html; charset=utf-8'}})])
 await assert.rejects(()=>readDownload(reply,'measurement.tif'));
assert.equal(await (await readDownload(new Response('<html/>',{headers:{'content-type':'text/html'}}),'report.html')).text(),'<html/>');
console.log('PASS: data downloads reject empty, missing, and HTML fallback responses.');
