import { useEffect, useState } from 'react';
import { Plus, ArrowRight, ArrowLeft, Play, Save, Send, ChevronRight, FlaskConical, GitBranch, ShieldCheck, ExternalLink, Database, Wrench, CheckCircle2, LockKeyhole, LoaderCircle, MoreHorizontal, Rocket, FileCode2, Check, Workflow } from 'lucide-react';
import { useDemo, type PageProps } from '@/store';
import { labels, type Agent } from '@/model';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AgentIcon, StatusBadge, PageHeader, SectionTitle, SearchBox, EmptyState, Field, Notice, Lifecycle, TextLink, InfoTip } from '@/components/common';
import { GovernanceBadge, GovernancePanel } from '@/components/GovernancePanel';
import { candidateAssessment, getAgentGovernance } from '@/governance';

export default function Builder({page,selectedId,onNavigate}:PageProps){
 const demo=useDemo();const {state,createAgent}=demo;
 const [search,setSearch]=useState('');const [filter,setFilter]=useState('all');const [create,setCreate]=useState(false);const [name,setName]=useState('');const [description,setDescription]=useState('');
 const agent=state.agents.find(a=>a.id===selectedId)||state.agents[0];
 const go=(a:Agent,p='editor')=>onNavigate('builder',p,a.id);
 if(['editor','tests','releases','governance'].includes(page))return <AgentEditor key={agent.id+'-'+page} agent={agent} initialTab={page==='tests'?'test':page==='releases'?'release':page==='governance'?'governance':'config'} onNavigate={onNavigate}/>;
 if(['knowledge','tools'].includes(page))return <><PageHeader eyebrow="SHARED CAPABILITIES" title={page==='knowledge'?'知识与上下文':'工具与连接'} actions={<Button variant="outline" onClick={()=>onNavigate('management','resources')}>管理共享资源<ExternalLink/></Button>}/><div className="resource-grid">{state.resources.filter(r=>r.kind===(page==='knowledge'?'knowledge':'tool')).map(r=><div className="resource-card" key={r.id}><div className="resource-top"><div className="resource-symbol">{page==='knowledge'?<Database/>:<Wrench/>}</div><StatusBadge status={r.status}/></div><h3>{r.name}</h3><p>{r.detail}</p><div className="card-meta">{r.owner}<span>{r.scope}</span></div></div>)}</div></>;
 const filtered=state.agents.filter(a=>(filter==='all'||a.status===filter||(filter==='mine'&&a.owner==='黄小明'))&&`${a.name}${a.description}${a.owner}`.toLowerCase().includes(search.toLowerCase()));
 return <>
  <PageHeader eyebrow="AGENT BUILDER" title="Agent Registry" description="构建、验证并发布可复用版本。项目 Manager 在 Agent Garden 中选择版本并创建实例。" actions={<Button onClick={()=>setCreate(true)}><Plus/>Register an agent</Button>}/>
  <div className="toolbar">
   <div className="filter-pills" role="group" aria-label="Agent 状态筛选">{[['all','全部 Agent'],['mine','我创建的'],['draft','草稿'],['pending','待审批'],['delivered','已发布']].map(([v,l])=><button key={v} className={filter===v?'active':''} aria-pressed={filter===v} onClick={()=>setFilter(v)}>{l}{v==='all'&&<span>{state.agents.length}</span>}</button>)}</div>
   <div className="toolbar-right"><SearchBox value={search} onChange={setSearch}/></div>
  </div>
  {filtered.length===0?<EmptyState/>:<ul className="agent-registry" role="list" aria-label="Agent 列表">
   {filtered.map(a=><li className="agent-registry-row" key={a.id}>
    <AgentIcon icon={a.icon}/>
    <div className="agent-registry-summary">
     <h2><button onClick={()=>go(a)}>{a.name}</button></h2>
     <p>{a.description}</p>
     <div className="agent-registry-meta">
      <Badge variant="outline">{a.category}</Badge>
      <button className="gov-badge-button" aria-label={`${a.name}的防护与评估`} onClick={()=>go(a,'governance')}><GovernanceBadge agent={a}/></button>
      <span>{a.owner} · {a.updatedAt}</span>
     </div>
    </div>
    <div className="agent-registry-release">
     <StatusBadge status={a.status}/>
     <span>{a.versions[0]?<><code>{a.versions[0].version}</code> · {a.versions.length} 个版本</>:'尚无发布版本'}</span>
    </div>
    <Button variant="ghost" size="sm" aria-label={`编辑${a.name}`} onClick={()=>go(a)}>编辑<ArrowRight/></Button>
   </li>)}
  </ul>}
  <Dialog open={create} onOpenChange={setCreate}><DialogContent aria-describedby={undefined}><DialogHeader><DialogTitle>Register an agent</DialogTitle></DialogHeader><form onSubmit={e=>{e.preventDefault();if(!name.trim())return;const id=createAgent(name.trim(),description.trim()||'为团队提供可靠的智能协作服务。');setCreate(false);onNavigate('builder','editor',id);}}><div className="dialog-body"><Field label="Agent 名称"><Input autoFocus required maxLength={40} placeholder="例如：采购申请助手" value={name} onChange={e=>setName(e.target.value)}/></Field><Field label="用途说明"><Textarea maxLength={180} placeholder="它可以帮助谁，完成什么任务？" value={description} onChange={e=>setDescription(e.target.value)}/></Field><Notice>先保存可编辑的定义。发布版本后，由项目 Manager 配置预算与模型凭据并创建运行实例。</Notice><div className="form-details"><span>Owner：黄小明 · Builder</span></div></div><DialogFooter><Button type="button" variant="outline" onClick={()=>setCreate(false)}>取消</Button><Button type="submit" disabled={!name.trim()}><Plus/>创建草稿</Button></DialogFooter></form></DialogContent></Dialog>
 </>;
}

function AgentEditor({agent,initialTab,onNavigate}:{agent:Agent;initialTab:string;onNavigate:PageProps['onNavigate']}){
 const {state,saveAgent,testAgent,submitRelease,publishAgent,notify}=useDemo();
 const [tab,setTab]=useState(initialTab);const formKey='agent-wizard-unsaved-'+agent.id;const [form,setForm]=useState(()=>{const saved={name:agent.name,description:agent.description,instructions:agent.instructions,model:agent.model,knowledge:[...agent.knowledge],tools:[...agent.tools],skills:[...(agent.skills??[])]};try{const cached=JSON.parse(sessionStorage.getItem(formKey)||'null');if(cached&&cached.revision===agent.revision&&cached.form)return {...saved,...cached.form,skills:Array.isArray(cached.form.skills)?cached.form.skills:saved.skills} as typeof saved;}catch{}return saved;});
 const [input,setInput]=useState(agent.testInput);const [mode,setMode]=useState('normal');const [testing,setTesting]=useState(false);const [output,setOutput]=useState('');
 const saved={name:agent.name,description:agent.description,instructions:agent.instructions,model:agent.model,knowledge:agent.knowledge,tools:agent.tools,skills:agent.skills??[]};const dirty=JSON.stringify(form)!==JSON.stringify(saved);
 useEffect(()=>{try{if(dirty)sessionStorage.setItem(formKey,JSON.stringify({revision:agent.revision,form}));else sessionStorage.removeItem(formKey);}catch{}},[form,dirty,agent.revision]);
 const verified=agent.testedRevision===agent.revision&&agent.testResult==='pass'&&!dirty;const guardrailVerified=candidateAssessment(state,agent)?.status==='passed';const currentPublished=agent.versions.find(v=>v.revision===agent.revision);const guardrailCheck=!!currentPublished||guardrailVerified;const pending=agent.status==='pending';
 useEffect(()=>{if(!testing)return;const t=setTimeout(()=>{const valid=testAgent(agent.id,input,mode==='failure',agent.revision);if(!valid){setOutput('配置修订已变化，本次测试结果不再适用于当前草稿。');setTesting(false);return;}setOutput(mode==='failure'?'验证失败：采购申请服务连接超时。请检查工具连接后重新验证。':'已根据采购管理制度整理建议：\n\n申请需明确用途、规格与预算归属，并依次提交部门负责人、预算负责人和采购部门审批。\n\n引用：《采购管理制度》第 3.2 节。');setTesting(false);},1300);return()=>clearTimeout(t);},[testing]);
 const save=()=>{if(!form.name.trim()||!form.instructions.trim()){notify('请填写 Agent 名称与系统指令。');return false;}return saveAgent(agent.id,form);};
 const runTest=()=>{if(dirty){notify('请先保存草稿，再验证新的配置修订。');return;}if(!input.trim()){notify('请输入测试内容。');return;}setTesting(true);setOutput('');};
 const toggleResource=(kind:'knowledge'|'tools'|'skills',id:string)=>setForm(f=>({...f,[kind]:f[kind].includes(id)?f[kind].filter(x=>x!==id):[...f[kind],id]}));
 return <>
  <button className="back-link" onClick={()=>onNavigate('builder','agents')}><ArrowLeft size={14}/>Agent Registry</button>
  <PageHeader eyebrow={`${agent.id} · CONFIGURATION r${agent.revision}`} title={agent.name} description="修改定义产生新草稿。已发布版本与项目内现有实例保持各自版本。" actions={<><StatusBadge status={agent.status}/><Button variant="outline" disabled={!dirty||pending||testing} onClick={save}><Save/>保存草稿</Button><Button disabled={!verified||!guardrailVerified||pending||agent.status==='approved'||agent.status==='delivered'} onClick={()=>submitRelease(agent.id)}><Send/>提交版本审批</Button></>}/>
  <div className="editor-meta"><span>Owner <strong>{agent.owner}</strong></span><span>交付目标 <strong>Agent Garden · 可实例化版本</strong></span></div>
  <Tabs value={tab} onValueChange={setTab}><TabsList variant="line" className="editor-tabs"><TabsTrigger value="config">基础配置</TabsTrigger><TabsTrigger value="resources">知识与工具</TabsTrigger><TabsTrigger value="test">测试与评估</TabsTrigger><TabsTrigger value="governance">防护与评估</TabsTrigger><TabsTrigger value="release">版本与发布</TabsTrigger></TabsList></Tabs>
  {dirty&&<Notice tone="warning">有未保存的更改。</Notice>}
  {pending&&<Notice>r{agent.revision} 正在审批。<TextLink onClick={()=>onNavigate('management','approvals')}>查看审批</TextLink></Notice>}
  {tab==='governance'&&<GovernancePanel agent={agent} onNavigate={onNavigate}/>}
  {(tab==='config'||tab==='resources'||tab==='test')&&<div className={`editor-columns ${tab==='test'?'testing-layout':''}`}><section className="editor-config panel"><div className="panel-heading"><h2>{tab==='config'?'定义 Agent':tab==='resources'?'绑定共享能力':'当前修订与验证'}</h2><Badge variant="outline">r{agent.revision}</Badge></div><fieldset disabled={pending||testing} className="config-fields">
   {tab==='config'&&<><Field label="Agent 名称"><Input value={form.name} maxLength={40} onChange={e=>setForm({...form,name:e.target.value})}/></Field><Field label="用途说明"><Textarea value={form.description} maxLength={180} onChange={e=>setForm({...form,description:e.target.value})}/></Field><Field label="系统指令" hint="说明职责、输出要求，以及需要人工确认的业务边界。"><Textarea className="instructions" value={form.instructions} onChange={e=>setForm({...form,instructions:e.target.value})}/></Field><Field label="模型" hint="只展示当前项目已准入的模型引用。"><select value={form.model} onChange={e=>setForm({...form,model:e.target.value})}>{state.resources.filter(r=>r.kind==='model'&&r.status==='available').map(r=><option key={r.id}>{r.name}</option>)}</select></Field><div className="two-fields"><Field label="输入形式"><Input value="自然语言任务" readOnly/></Field><Field label="输出形式"><Input value="结构化建议 + 引用" readOnly/></Field></div></>}
   {tab==='resources'&&<>{(['knowledge','tools','skills'] as const).map(kind=><div className="resource-options" key={kind}><SectionTitle title={kind==='knowledge'?'知识源':kind==='tools'?'工具与连接':'Skill'} description={kind==='skills'?'Skill 引用保存在 Agent 配置与交付版本中；新增绑定需要重新验证和发布。技能依赖的知识与工具仍需单独授权。':undefined} action={kind==='skills'?<TextLink onClick={()=>onNavigate('builder','skills')}>浏览 Skill</TextLink>:undefined}/>{state.resources.filter(r=>r.kind===(kind==='knowledge'?'knowledge':kind==='tools'?'tool':'skill')).map(r=><label className={`resource-option ${r.status!=='available'&&!form[kind].includes(r.id)?'unavailable':''}`} key={r.id}><input type="checkbox" aria-label={`绑定${kind==='skills'?' Skill ':''}${r.name}`} checked={form[kind].includes(r.id)} disabled={r.status!=='available'&&!form[kind].includes(r.id)} onChange={()=>toggleResource(kind,r.id)}/><div><strong>{r.name}{kind==='skills'&&r.version&&<span className="mono"> · v{r.version.replace(/^v/,'')}</span>}</strong><p>{r.detail}</p></div>{r.status!=='available'?<StatusBadge status={r.status}>{kind==='skills'&&r.status==='offline'?'已停用':undefined}</StatusBadge>:<CheckCircle2 size={15}/>}</label>)}{kind==='skills'&&form.skills.filter(id=>!state.resources.some(r=>r.id===id&&r.kind==='skill')).map(id=><label className="resource-option" key={id}><input type="checkbox" aria-label={`移除不可用 Skill ${id}`} checked onChange={()=>toggleResource('skills',id)}/><div><strong>{id}</strong><p>该 Skill 已不可用，请移除后重新保存。</p></div><StatusBadge status="offline">不可用</StatusBadge></label>)}</div>)}</>}
   {tab==='test'&&<><dl className="detail-list"><div><dt>配置修订</dt><dd className="mono">r{agent.revision}</dd></div><div><dt>最近被测修订</dt><dd className="mono">{agent.testedRevision?'r'+agent.testedRevision:'尚未测试'}</dd></div><div><dt>验证状态</dt><dd>{agent.testedRevision!==agent.revision?<StatusBadge status="draft">需要重新验证</StatusBadge>:<StatusBadge status={agent.testResult||'draft'}/>}</dd></div><div><dt>验证方法</dt><dd>单次示例输入 · 模拟结果</dd></div></dl><div className="button-row"><Button variant="outline" onClick={()=>setTab('governance')}><ShieldCheck/>查看防护与评估</Button></div></>}
  </fieldset></section>
  <section className="playground panel"><div className="panel-heading"><h2><FlaskConical size={17}/>Playground</h2><Badge variant="outline">开发验证</Badge></div><div className="playground-content"><div className="playground-meta"><span>{form.model}</span><span className="mono">r{agent.revision}</span></div><Field label="测试输入"><Textarea disabled={testing} value={input} onChange={e=>setInput(e.target.value)} placeholder="输入一条代表性任务…" className="test-input"/></Field><div className="test-controls"><select disabled={testing} aria-label="验证情境" value={mode} onChange={e=>setMode(e.target.value)}><option value="normal">正常返回</option><option value="failure">模拟工具异常</option></select><Button disabled={testing||!input.trim()||dirty} onClick={runTest}>{testing?<LoaderCircle className="spin"/>:<Play/>}{testing?'验证中…':'运行测试'}</Button></div>{output?<div className={`test-output ${mode==='failure'?'error':''}`}><div><StatusBadge status={mode==='failure'?'fail':'pass'}/><span className="mono">r{agent.testedRevision}</span></div><pre>{output}</pre></div>:<div className="test-placeholder"><FlaskConical size={23}/><p>测试结果将在这里显示</p></div>}</div></section></div>}
  {tab==='release'&&<>
   <Lifecycle agent={agent}/>
   <div className="release-columns">
    <section className="panel">
     <div className="panel-heading"><h2>{currentPublished?'当前已发布版本':'下一次版本发布'}</h2><span className="mono">{currentPublished?.version||agent.nextVersion}</span></div>
     <div className="dialog-body">
      <div className="release-checks">{[[!dirty,'Agent 定义已保存'],[verified,'当前配置修订开发验证通过'],[guardrailCheck,'当前修订防护验证通过'],[agent.status==='approved'||!!currentPublished,'取得版本发布批准'],[!!currentPublished,'版本已发布到 Agent Garden']].map(([ok,text])=><div key={String(text)}><span className={ok?'check-circle':'empty-circle'}>{ok&&<Check size={12}/>}</span>{text}</div>)}</div>
      {agent.reviewNote&&<Notice tone={agent.status==='rejected'?'warning':'info'}>审批意见：{agent.reviewNote}</Notice>}
      <Notice>发布会冻结指令与能力引用。项目 Manager 再为选定版本分配模型凭据与预算，创建项目实例。</Notice>
      <div className="button-row">
       {!guardrailCheck&&<Button variant="outline" onClick={()=>setTab('governance')}><ShieldCheck/>完成防护验证</Button>}
       {agent.status==='approved'?<Button disabled={dirty||!verified||!guardrailVerified} onClick={()=>publishAgent(agent.id)}><GitBranch/>发布到 Agent Garden</Button>:!currentPublished&&<Button disabled={!verified||!guardrailVerified||pending} onClick={()=>submitRelease(agent.id)}><Send/>提交版本审批</Button>}
       {currentPublished&&<Badge variant="outline">{currentPublished.version} 已发布</Badge>}
      </div>
     </div>
    </section>
    <section className="panel"><div className="panel-heading"><h2>Garden 中的版本</h2><Badge variant="secondary">{agent.versions.length}</Badge></div>{agent.versions.length===0?<EmptyState title="尚无发布版本" description="完成验证与版本审批后，将当前定义发布到 Agent Garden。"/>:<div className="version-history">{agent.versions.map(v=><div key={v.releaseId}><div className="version-icon"><GitBranch size={18}/></div><div><strong className="mono">{v.version}</strong><p>配置 r{v.revision} · {v.model}{v.skills?.length?` · ${v.skills.length} 个 Skill`:null}</p><small>{v.createdAt}</small><span className="mono">{v.releaseId}</span></div><StatusBadge status="delivered">已发布</StatusBadge></div>)}</div>}</section>
   </div>
  </>}

 </>;
}
function ArrowUpRightIcon(){return <span className="prompt-arrow"><ChevronRight size={15}/></span>}
