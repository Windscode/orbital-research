import {directoryEntry, directoryTerms} from './src/fleetDirectoryData';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// Derive small client indexes from the same records as the reader, in dev and production.
function catalogIndexes(): Plugin {
  const modules = ['virtual:orbital-directory','virtual:orbital-fleet-terms','virtual:orbital-references','virtual:orbital-fleet','virtual:orbital-route-links','virtual:orbital-review-flags'];
  const sources = {
    lesson: {file:'learning', fields:['id','title','sources']},
    resource: {file:'library', fields:['id','title','url','docsUrl','license','verifiedOn']},
    vehicle: {file:'vehicles', fields:['id','name','sources']},
    briefing: {file:'briefings', fields:['id','title','source','date','publishedOn']},
  };
  const pick = (records:Record<string,unknown>[], fields:string[]) =>
    records.map(record => Object.fromEntries(fields.map(field => [field,record[field]])));
  const serialize = (value:unknown) => `export default ${JSON.stringify(value)}`;
  return {
    name: 'orbital-catalog-indexes',
    resolveId(source) { if (modules.includes(source)) return '\0' + source; },
    async load(source) {
      if (!source.startsWith('\0') || !modules.includes(source.slice(1))) return;
      const read = async (name:string) => {
        const path = fileURLToPath(new URL(`./research/${name}.json`, import.meta.url));
        this.addWatchFile(path);
        return JSON.parse(await readFile(path, 'utf8'));
      };
      if (source === '\0virtual:orbital-review-flags') {
        const result:Record<string,Record<string,string>> = {};
        const {records} = await read('tools-audit-v26');
        for (const item of records) {
          result[item.id] = Object.fromEntries(['homepage','docs','application','license'].map(k => [k,item[k].status]));
        }
        return serialize(result);
      }
      if (source === '\0virtual:orbital-directory') {
        return serialize((await read('vehicles')).map(directoryEntry));
      }
      if (source === '\0virtual:orbital-fleet-terms') {
        const records = await read('vehicles');
        return serialize(Object.fromEntries(records.map((v:Parameters<typeof directoryTerms>[0])=>[v.id,directoryTerms(v)])));
      }
      if (source === '\0virtual:orbital-fleet') {
        return serialize(pick(await read('vehicles'), ['id','name','family','type','country','year','organization','mission']));
      }
      if (source === '\0virtual:orbital-route-links') {
        const plans = [...await read('workflows'), ...(await read('research-dossiers-v10')).dossiers];
        const links:Record<string,unknown> = {};
        for (const [kind, {file,fields}] of Object.entries(sources)) {
          const ids = new Set(plans.flatMap(plan => plan[kind+'Ids'] || []));
          const records = await read(file);
          if (kind === 'resource') links.resourceCount = records.length;
          const items = records.filter((item:{id:string}) => ids.has(item.id));
          // Preserve the ordering of citations in existing dossier exports.
          if (kind === 'briefing') items.sort((a:{date:string},b:{date:string}) => b.date.localeCompare(a.date));
          links[kind+'s'] = pick(items,fields);
        }
        return serialize(links);
      }
      const references:Record<string,unknown> = {};
      for (const [kind, {file}] of Object.entries(sources)) {
        for (const item of await read(file)) {
          if (Object.hasOwn(references, item.id)) this.error(`Duplicate reading ID: ${item.id}`);
          references[item.id] = {kind, id:item.id, title:item.title ?? item.name};
        }
      }
      return serialize(references);
    },
  };
}
export default defineConfig({ base:'./', plugins: [react(), catalogIndexes()], build:{manifest:true}, server: { host: '127.0.0.1', port: 5173, strictPort: true } });
