import {Component} from 'react';
import type {ErrorInfo,ReactNode} from 'react';
export default class LoadBoundary extends Component<{children:ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 componentDidCatch(_error:Error,_info:ErrorInfo){/* Keep the recovery UI available if a deferred asset cannot load. */}
 render(){return this.state.failed?<main className="load-recovery"><span className="eyebrow">ORBITAL / RECOVER</span><h1>这个页面暂时没有加载完成。</h1><p>部分页面文件未能载入。请重新加载以取得当前版本。尚未保存的输入会在刷新时清除。</p><button className="button primary" onClick={()=>location.reload()}>重新加载页面</button></main>:this.props.children;}
}
