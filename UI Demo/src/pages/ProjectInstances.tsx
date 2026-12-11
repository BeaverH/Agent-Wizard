import { useEffect, useState } from 'react';
import { ArrowRight, Boxes, KeyRound, Pause, Play, Settings2, ShieldX, Wallet } from 'lucide-react';
import { useDemo, type PageProps } from '@/store';
import { AgentIcon, EmptyState, Field, Notice, PageHeader, SearchBox, StatusBadge } from '@/components/common';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import '@/styles/manager-runtime.css';

export default function ProjectInstances({selectedId,onNavigate}:PageProps) {
  const {state,setInstanceEnabled,setInstanceAccess,updateInstanceBudget}=useDemo();
  const [query,setQuery]=useState('');const [status,setStatus]=useState('all');
  const [selected,setSelected]=useState<string|undefined>(selectedId);
  const [monthlyLimit,setMonthlyLimit]=useState('');const [confirmation,setConfirmation]=useState<'stop'|'revoke'|'grant'|null>(null);
  const instance=state.instances.find(item=>item.id===selected||item.agentId===selected);
  const agent=state.agents.find(item=>item.id===instance?.agentId);
  const version=agent?.versions.find(item=>item.releaseId===instance?.releaseId);
  const credential=state.credentialRefs.find(item=>item.id===instance?.credentialRef);
  const modelName=(id:string)=>state.resources.find(resource=>resource.id===id)?.name||id;
  const items=state.instances.filter(item=>{
    const source=state.agents.find(agent=>agent.id===item.agentId);
    return `${item.name} ${item.id} ${source?.name||''} ${item.version}`.toLowerCase().includes(query.trim().toLowerCase())&&(status==='all'||(status==='available'?item.enabled&&item.deployment==='available':!item.enabled||item.deployment==='stopped'));
  });
  useEffect(()=>{setSelected(selectedId);setConfirmation(null);},[selectedId]);
  useEffect(()=>{setMonthlyLimit(instance?String(instance.budget.monthlyLimit):'');setConfirmation(null);},[instance?.id,instance?.budget.monthlyLimit]);
  const budget=Number(monthlyLimit);const canSaveBudget=!!instance&&Number.isFinite(budget)&&budget>0&&budget<=1_000_000&&budget!==instance.budget.monthlyLimit;
  function confirm() {
    if(!instance)return;
    const changed=confirmation==='stop'?setInstanceEnabled(instance.id,false):setInstanceAccess(instance.id,confirmation==='grant'?'granted':'revoked');
    if(changed)setConfirmation(null);
  }
  return <div className="mg-page">
    <PageHeader title="Agent Instances" description="本项目实际使用的 Agent 实例。每个实例固定发布版本，单独管理运行状态、使用授权和演示预算。" actions={<Button variant="outline" onClick={()=>onNavigate('management','garden')}><Boxes/>从 Garden 实例化</Button>}/>
    <div className="mg-toolbar"><SearchBox value={query} onChange={setQuery} placeholder="搜索实例名称、ID、Agent 或版本…"/><label className="mg-filter"><span>运行状态</span><select aria-label="实例运行状态" value={status} onChange={event=>setStatus(event.target.value)}><option value="all">全部状态</option><option value="available">运行中</option><option value="stopped">已停用</option></select></label></div>
    <section className="mg-panel mg-table-panel"><div className="mg-list-summary"><span>企业智能助手 <span className="mg-count">{items.length}</span></span><small>版本发布与运行实例独立管理</small></div>
      <div className="mg-table-scroll"><table className="mg-table"><thead><tr><th>实例</th><th>固定版本</th><th>模型 / 凭据引用</th><th>演示月预算</th><th>服务 / 授权</th><th className="mg-align-right">操作</th></tr></thead><tbody>{items.map(item=>{
        const source=state.agents.find(agent=>agent.id===item.agentId);const ref=state.credentialRefs.find(ref=>ref.id===item.credentialRef);
        return <tr key={item.id}><td><div className="mg-agent-cell"><AgentIcon icon={source?.icon||''}/><div><button className="mg-name-link" onClick={()=>setSelected(item.id)}>{item.name}</button><small>{item.id}</small></div></div></td><td><code>{item.version}</code><small className="mg-table-sub">{source?.name||item.agentId}</small></td><td>{modelName(item.budget.modelRef)}<small className="mg-table-sub">{ref?.name||item.credentialRef}</small></td><td><span className="mr-money">¥{item.budget.monthlyLimit.toLocaleString('zh-CN')}</span><small className="mg-table-sub">额度配置 · 非实时账单</small></td><td><div className="mr-status-stack"><StatusBadge status={item.enabled&&item.deployment==='available'?'available':'stopped'}>{item.enabled&&item.deployment==='available'?'运行中':'已停用'}</StatusBadge><StatusBadge status={item.access}>{item.access==='none'?'未授权':undefined}</StatusBadge></div></td><td className="mg-align-right"><Button variant="ghost" size="sm" onClick={()=>setSelected(item.id)}>管理<ArrowRight/></Button></td></tr>;
      })}</tbody></table></div>{!items.length&&<EmptyState title="暂无项目实例" description="从 Agent Garden 选择已发布版本，配置项目凭据引用和预算后实例化。" action={<Button variant="outline" onClick={()=>onNavigate('management','garden')}>打开 Agent Garden<ArrowRight/></Button>}/>}</section>
    <Dialog open={!!instance} onOpenChange={open=>{if(!open)setSelected(undefined);}}><DialogContent className="mg-modal mr-instance-modal"><DialogHeader><DialogTitle>{instance?.name}</DialogTitle><DialogDescription>数字化创新 / 企业智能助手 · 项目运行实例</DialogDescription></DialogHeader>{instance&&<div className="mg-modal-body">
      <div className="mr-selected-agent"><AgentIcon icon={agent?.icon||''}/><div><strong>{agent?.name}</strong><span>{instance.id} · 创建于 {instance.createdAt}</span></div><StatusBadge status={instance.enabled&&instance.deployment==='available'?'available':'stopped'}/></div>
      <dl className="mg-definition-grid mr-frozen-version"><div><dt>固定发布版本</dt><dd>{instance.version}<small>{instance.releaseId}</small></dd></div><div><dt>版本模型</dt><dd>{version?.model||modelName(instance.budget.modelRef)}</dd></div><div><dt>项目凭据引用</dt><dd>{credential?.name||instance.credentialRef}<small>只显示引用名称，不显示真实密钥。</small></dd></div><div><dt>使用授权</dt><dd><StatusBadge status={instance.access}>{instance.access==='none'?'未授权':undefined}</StatusBadge></dd></div></dl>
      <div className="mg-management-actions"><div><strong>执行服务</strong><small>新发布版本不会替换此实例。</small></div>{instance.enabled?<Button variant="outline" onClick={()=>setConfirmation('stop')}><Pause/>停用实例</Button>:<Button variant="outline" onClick={()=>setInstanceEnabled(instance.id,true)}><Play/>启动实例</Button>}</div>
      <div className="mg-management-actions"><div><strong>本项目使用授权</strong><small>授权主体：黄小明</small></div>{instance.access==='granted'?<Button variant="outline" onClick={()=>setConfirmation('revoke')}><ShieldX/>撤销使用授权</Button>:<Button variant="outline" onClick={()=>setConfirmation('grant')}><KeyRound/>授予使用授权</Button>}</div>
      {confirmation&&<div className="mg-confirm-box"><ShieldX size={19}/><div><strong>{confirmation==='stop'?'停用此项目实例？':confirmation==='revoke'?'撤销黄小明的使用授权？':'授予黄小明此实例的使用权限？'}</strong><p>{confirmation==='stop'?'停用后拒绝新执行，保留历史任务与成果。':confirmation==='revoke'?'撤权后拒绝新的使用请求，保留历史记录；不会更改共享发布版本。':'授权仅作用于本项目实例，底层知识、工具与治理条件仍需满足。'}</p><div className="mg-action-group"><Button variant="outline" size="sm" onClick={()=>setConfirmation(null)}>取消</Button><Button variant={confirmation==='grant'?'default':'destructive'} size="sm" onClick={confirm}>{confirmation==='grant'?'确认授权':'确认'}</Button></div></div></div>}
      <section className="mr-budget-section"><div><Wallet size={18}/><h3>实例预算</h3><span>演示配置</span></div><div className="mr-budget-editor"><Field label="月预算（¥）" hint="须大于 0 且不超过 1,000,000。"><Input type="number" min="0.01" max="1000000" step="0.01" value={monthlyLimit} onChange={event=>setMonthlyLimit(event.target.value)}/></Field><Button variant="outline" disabled={!canSaveBudget} onClick={()=>updateInstanceBudget(instance.id,budget)}><Settings2/>保存预算</Button></div><p>仅保存本地额度配置，不表示实时用量、扣费或真实成本控制。</p></section>
      <Notice>实例固定 {instance.version}。调整 Agent 定义请到 Builder；新版本发布不自动替换现有实例。</Notice>
    </div>}<DialogFooter><Button variant="outline" onClick={()=>agent&&onNavigate('management','policies',agent.id)}>防护与治理</Button><Button onClick={()=>setSelected(undefined)}>关闭</Button></DialogFooter></DialogContent></Dialog>
  </div>;
}
