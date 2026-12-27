import {accessLabels} from './resourceAccess';

export const fieldHref = (id: string) => '#/resources?bench=' + encodeURIComponent(id)

const areaLabels = {all:'全部', mission:'轨道与任务', flight:'飞行动力学', physics:'多物理场', design:'设计与优化', data:'数据与环境'};
const depthLabels = {all:'全部内容', steps:'含操作步骤', example:'有工程实例', index:'资源索引'};
export const directoryDefaults = {category:'全部', access:'全部许可', query:'', depth:'全部内容', applications:false};
export type DirectoryFilters = typeof directoryDefaults;
export const directoryCategories = Object.values(areaLabels);
function code(labels:Record<string,string>, value:string) {
  return Object.keys(labels).find(key=>labels[key]===value);
}
function label(labels:Record<string,string>, key:string|null, fallback:string) {
  return key && Object.hasOwn(labels,key) ? labels[key] : fallback;
}

export function readToolRoute(hash:string, tasks:string[], resources:string[]) {
  const params=new URLSearchParams(hash.split('?')[1]);
  const id=params.get('task')??'all';
  const compare=[...new Set((params.get('compare')??'').split(','))].filter(item=>resources.includes(item)).slice(0,3);
  return {
    task:tasks.includes(id)?id:'all', compare, showCompare:compare.length>=2 && params.get('view')==='compare',
    filters:{
      category:label(areaLabels,params.get('area'),directoryDefaults.category),
      access:label(accessLabels,params.get('access'),directoryDefaults.access),
      query:params.get('q')??'',
      depth:label(depthLabels,params.get('depth'),directoryDefaults.depth),
      applications:params.get('evidence')==='application'
    }
  };
}
export function toolDirectoryHash(hash:string, filters:DirectoryFilters, compare:string[], showCompare:boolean) {
  const params=new URLSearchParams(hash.split('?')[1]);
  function assign(key:string, value:string|undefined|false) {if(value)params.set(key,value);else params.delete(key);}
  assign('area',filters.category!==directoryDefaults.category && code(areaLabels,filters.category));
  assign('access',code(accessLabels,filters.access));
  assign('q',filters.query);
  assign('depth',filters.depth!==directoryDefaults.depth && code(depthLabels,filters.depth));
  assign('evidence',filters.applications && 'application');
  assign('compare',compare.join(','));
  assign('view',showCompare && compare.length>=2 && 'compare');
  return '#/resources'+(params.size?'?'+params.toString():'');
}
export function taskDirectoryHash(hash:string, id:string) {
  const params=new URLSearchParams(hash.split('?')[1]);
  params.delete('plan');params.delete('read');
  if(params.get('task')==='telemetry-packets'&&id!=='telemetry-packets'){
    for(const key of ['packet','signal','sheet','day'])params.delete(key);
  }
  if(id==='all')params.delete('task');else params.set('task',id);
  return '#/resources'+(params.size?'?'+params.toString():'');
}
