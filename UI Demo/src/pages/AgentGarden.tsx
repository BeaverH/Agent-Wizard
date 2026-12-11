import { useEffect, useState } from 'react';
import { ArrowRight, Boxes, GitBranch, KeyRound, Plus } from 'lucide-react';
import { useDemo, type PageProps } from '@/store';
import { AgentIcon, EmptyState, Field, Notice, PageHeader, SearchBox } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import '@/styles/manager-runtime.css';

export default function AgentGarden({selectedId,onNavigate}:PageProps) {
  const {state,instantiateAgent}=useDemo();
  const [query,setQuery]=useState('');
  const [category,setCategory]=useState('all');
  const [agentId,setAgentId]=useState<string|null>(null);
  const [releaseId,setReleaseId]=useState('');
  const [name,setName]=useState('');
  const [credentialRef,setCredentialRef]=useState('');
  const [monthlyLimit,setMonthlyLimit]=useState('1000');
  const [confirmed,setConfirmed]=useState(false);
  const publishedAgents=state.agents.filter(agent=>agent.catalog==='listed'&&agent.versions.length>0);
  const categoryOrder=['办公效率','业务协作','专业服务'];
  const categories=[...new Set(publishedAgents.map(agent=>agent.category).filter(Boolean))].sort((a,b)=>{
    const left=categoryOrder.indexOf(a);const right=categoryOrder.indexOf(b);
    return (left<0?categoryOrder.length:left)-(right<0?categoryOrder.length:right)||a.localeCompare(b,'zh-CN');
  });
  const searchMatches=publishedAgents.filter(agent=>`${agent.name} ${agent.description} ${agent.owner} ${agent.category}`.toLowerCase().includes(query.trim().toLowerCase()));
  const agents=searchMatches.filter(agent=>category==='all'||agent.category===category);
  const agent=state.agents.find(item=>item.id===agentId);
  const version=agent?.versions.find(item=>item.releaseId===releaseId);
  const model=state.resources.find(item=>item.kind==='model'&&item.name===version?.model&&item.status==='available');
  const credentials=state.credentialRefs.filter(item=>item.status==='available'&&!!model&&item.modelRefs.includes(model.id));
  const credential=credentials.find(item=>item.id===credentialRef);
  const limit=Number(monthlyLimit);
  const valid=!!agent&&agent.catalog==='listed'&&!!version&&!!model&&!!credential&&!!name.trim()&&Number.isFinite(limit)&&limit>0&&limit<=1_000_000&&confirmed&&!state.instances.some(item=>item.agentId===agent.id);

  function open(id:string) {
    const target=state.agents.find(item=>item.id===id);
    if(!target?.versions.length)return;
    const existing=state.instances.find(item=>item.agentId===id);
    if(existing){onNavigate('management','instances',existing.id);return;}
    const latest=target.versions[0];
    const versionModel=state.resources.find(item=>item.kind==='model'&&item.name===latest.model&&item.status==='available');
    setAgentId(id);setReleaseId(latest.releaseId);setName(`${target.name} · 本项目`);setMonthlyLimit('1000');setConfirmed(false);
    setCredentialRef(state.credentialRefs.find(item=>item.status==='available'&&!!versionModel&&item.modelRefs.includes(versionModel.id))?.id||'');
  }
  useEffect(()=>{if(selectedId)open(selectedId);},[selectedId]);
  useEffect(()=>{if(category!=='all'&&!state.agents.some(agent=>agent.catalog==='listed'&&agent.versions.length>0&&agent.category===category))setCategory('all');},[state.agents,category]);

  function changeVersion(next:string) {
    setReleaseId(next);setConfirmed(false);
    const chosen=agent?.versions.find(item=>item.releaseId===next);
    const versionModel=state.resources.find(item=>item.kind==='model'&&item.name===chosen?.model&&item.status==='available');
    setCredentialRef(state.credentialRefs.find(item=>item.status==='available'&&!!versionModel&&item.modelRefs.includes(versionModel.id))?.id||'');
  }
  function instantiate() {
    if(!valid||!agent||!version||!model)return;
    const id=instantiateAgent({agentId:agent.id,releaseId:version.releaseId,name:name.trim(),credentialRef,budget:{monthlyLimit:limit,modelRef:model.id}},'manager');
    if(id){setAgentId(null);onNavigate('management','instances',id);}
  }

  return <div className="mg-page">
    <PageHeader title="Agent Garden" description="Builder 发布的版本目录。选择确定版本，在本项目配置模型凭据引用和预算后创建运行实例。" actions={<Button variant="outline" onClick={()=>onNavigate('management','instances')}><Boxes/>Agent Instances</Button>}/>
    <div className="mr-catalog-intro"><div><GitBranch size={18}/><span>已发布版本</span></div><ArrowRight size={15}/><div><KeyRound size={18}/><span>项目凭据与预算</span></div><ArrowRight size={15}/><div><Boxes size={18}/><span>项目实例</span></div><Badge variant="outline">前端演示</Badge></div>
    <div className="mr-garden-filters"><div className="mg-toolbar"><SearchBox value={query} onChange={setQuery} placeholder="搜索已发布 Agent、用途、创建者或分类…"/><span className="mr-result-count" aria-live="polite">{agents.length} 个 Agent</span></div><div className="mr-category-filters" role="group" aria-label="Agent Garden 分类筛选"><button type="button" className={category==='all'?'active':''} aria-pressed={category==='all'} onClick={()=>setCategory('all')}>全部<span>{searchMatches.length}</span></button>{categories.map(item=><button type="button" key={item} className={category===item?'active':''} aria-pressed={category===item} onClick={()=>setCategory(item)}>{item}<span>{searchMatches.filter(agent=>agent.category===item).length}</span></button>)}</div></div>
    {!agents.length?<EmptyState title={publishedAgents.length?'没有匹配的 Agent':'暂无已发布的 Agent'} description={publishedAgents.length?'可以切换分类或清除搜索条件，查看其他已发布的 Agent。':'Builder 完成验证、发布审批与版本发布后，会出现在这里。'} action={publishedAgents.length?<Button variant="outline" onClick={()=>{setCategory('all');setQuery('');}}>清除筛选</Button>:<Button variant="outline" onClick={()=>onNavigate('builder','agents')}>前往 Builder<ArrowRight/></Button>}/>:<div className="mr-garden-grid">{agents.map(item=>{
      const latest=item.versions[0];const instance=state.instances.find(instance=>instance.agentId===item.id);
      return <article className="mr-garden-card" key={item.id}>
        <div className="mr-garden-card-top"><AgentIcon icon={item.icon}/><Badge variant="outline">{item.category}</Badge></div>
        <h2>{item.name}</h2><p>{item.description}</p>
        <div className="mr-version-summary"><span><GitBranch size={14}/><code>{latest.version}</code></span><span>{item.versions.length} 个发布版本</span></div>
        <dl className="mr-card-meta"><div><dt>创建者</dt><dd>{item.owner}</dd></div><div><dt>版本模型</dt><dd>{latest.model}</dd></div></dl>
        <div className="mr-garden-card-footer"><span>{instance?`已实例化 · ${instance.version}`:'尚未在本项目实例化'}</span><Button variant={instance?'outline':'default'} size="sm" onClick={()=>open(item.id)}>{instance?<Boxes/>:<Plus/>}{instance?'管理实例':'实例化'}</Button></div>
      </article>;
    })}</div>}
    <Dialog open={!!agentId} onOpenChange={open=>{if(!open)setAgentId(null);}}><DialogContent className="mg-modal mr-instance-modal"><DialogHeader><DialogTitle>创建项目实例</DialogTitle><DialogDescription>{agent?.name} · 数字化创新 / 企业智能助手</DialogDescription></DialogHeader>
      <form className="mr-instance-form" onSubmit={event=>{event.preventDefault();instantiate();}}>
        <div className="mg-modal-body">
          <div className="mr-selected-agent"><AgentIcon icon={agent?.icon||''}/><div><strong>{agent?.name}</strong><span>发布版本固定；新版本发布后不会自动更新此实例。</span></div></div>
          <div className="mr-form-grid"><Field label="发布版本"><select value={releaseId} onChange={event=>changeVersion(event.target.value)}>{agent?.versions.map(item=><option key={item.releaseId} value={item.releaseId}>{item.version} · r{item.revision}</option>)}</select></Field><Field label="实例名称"><Input required maxLength={60} value={name} onChange={event=>{setName(event.target.value);setConfirmed(false);}}/></Field></div>
          <dl className="mg-definition-grid mr-frozen-version"><div><dt>版本快照</dt><dd><code>{version?.releaseId}</code></dd></div><div><dt>版本锁定模型</dt><dd>{version?.model||'未知'}<small>来自发布版本，实例化不修改模型。</small></dd></div><div><dt>知识与工具</dt><dd>{version?.knowledge.length||0} 个知识源 · {version?.tools.length||0} 个工具</dd></div><div><dt>Skill</dt><dd>{version?.skills?.length||0} 个</dd></div></dl>
          <Field label="本项目模型凭据引用" hint="只展示支持版本模型且本项目可用的凭据引用。此演示不录入真实密钥。"><select required value={credentialRef} onChange={event=>{setCredentialRef(event.target.value);setConfirmed(false);}}><option value="" disabled>选择项目凭据引用</option>{credentials.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></Field>
          {(!model||!credentials.length)&&<Notice tone="warning">{!model?'版本使用的模型尚未在本项目准入。':'本项目没有支持该模型的可用凭据引用。'}请先处理共享资源，当前不能实例化。</Notice>}
          <Field label="实例月预算（¥）" hint="额度须大于 0 且不超过 1,000,000。此为本地演示配置，不是实时账单，也不会产生真实费用。"><Input type="number" required min="0.01" max="1000000" step="0.01" value={monthlyLimit} onChange={event=>{setMonthlyLimit(event.target.value);setConfirmed(false);}}/></Field>
          <label className="mr-budget-confirm"><input type="checkbox" checked={confirmed} onChange={event=>setConfirmed(event.target.checked)}/><span>确认使用上述项目凭据引用，设置 ¥{Number.isFinite(limit)?limit.toLocaleString('zh-CN'):0}/月的演示预算。</span></label>
          <Notice>创建后需单独授予使用权限。此演示每个 Agent 在本项目保留一个实例，不会覆盖已有实例。</Notice>
        </div>
        <DialogFooter><Button type="button" variant="outline" onClick={()=>setAgentId(null)}>取消</Button><Button type="submit" disabled={!valid}><Plus/>确认实例化</Button></DialogFooter>
      </form>
    </DialogContent></Dialog>
  </div>;
}
