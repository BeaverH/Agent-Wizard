import {initialState, now, uid, type Agent, type Approval, type DemoState, type InstantiateAgentInput, type ProjectInstance, type Version} from './model.ts';
import {candidateAssessment, deployGovernance, governanceGate, ensureGovernance} from './governance.ts';
import {skillBindingError, skillExecutionGate, snapshotSkills} from './skill-model.ts';

/** One project instance per definition. Legacy fields project that instance, never the newest publication. */
export function projectInstances(state:DemoState):DemoState {
 const agents:Agent[]=state.agents.map(a=>{
  const instance=state.instances.find(i=>i.agentId===a.id);
  return {...a,activeVersion:instance?.version??null,deployment:instance?.deployment??'none',enabled:instance?.enabled??false,access:instance?.access??'none'};
 });
 return {...state,agents};
}

export function migrateProjectInstances(state:DemoState):DemoState {
 // Add the published-only Garden example to older browsers without resetting edits,
 // granting access, or materializing a project instance. Only its known fixture
 // release receives the fixture's simulated governance evidence.
 if(!state.agents.some(a=>a.id==='AGT-009')){
  const seed=structuredClone(initialState.agents.find(a=>a.id==='AGT-009')!);
  const seedRecords=ensureGovernance({...state,agents:[seed],governance:undefined}).records;
  const governance=structuredClone(ensureGovernance(state));
  governance.records.push(...seedRecords);
  state={...state,agents:[seed,...state.agents],governance};
 }
 const credentialRefs=Array.isArray(state.credentialRefs)?state.credentialRefs:structuredClone(initialState.credentialRefs);
 const instances=Array.isArray(state.instances)?state.instances:state.agents.flatMap(a=>{
  const release=a.versions.find(v=>v.version===a.activeVersion);if(!release)return [];
  const available=a.enabled&&a.deployment==='available';
  return [{id:`INST-${a.id}`,agentId:a.id,releaseId:release.releaseId,version:release.version,name:a.name,credentialRef:'CRED-PROJECT',budget:{monthlyLimit:200,modelRef:state.resources.find(r=>r.kind==='model'&&r.name===release.model)?.id||'model-gpt'},enabled:available,access:a.access,deployment:available?'available' as const:'stopped' as const,createdAt:release.createdAt}];
 });
 const runs=state.runs.map(r=>({...r,instanceId:r.instanceId||instances.find(i=>i.agentId===r.agentId&&i.releaseId===r.releaseId)?.id||`HIST-${r.deploymentId}`}));
 return projectInstances({...state,credentialRefs,instances,runs});
}

export function publishApprovedAgent(state:DemoState,id:string):{state:DemoState;release:Version} {
 const a=state.agents.find(a=>a.id===id);
 if(!a||a.status!=='approved')throw new Error('请先取得当前版本的发布批准。');
 if(a.testedRevision!==a.revision||a.testResult!=='pass')throw new Error('请先验证当前修订，历史结果不能用于发布。');
 const approval=state.approvals.find(ap=>ap.type==='release'&&ap.agentId===id&&ap.status==='approved'&&ap.revision===a.revision&&ap.version===a.nextVersion);
 if(!approval?.evidence||approval.evidence.revision!==a.revision||approval.evidence.result!=='pass')throw new Error('缺少匹配的发布审批与验证证据。');
 const error=skillBindingError(state,a.skills??[]);if(error)throw new Error(error);
 if(candidateAssessment(state,a)?.status!=='passed')throw new Error('请先完成当前草稿的 Guardrail 验证。');
 if(a.versions.some(v=>v.version===a.nextVersion))throw new Error('该版本已发布，请使用新的版本号。');
 const release:Version={version:a.nextVersion,revision:a.revision,releaseId:uid('REL'),name:a.name,instructions:a.instructions,model:a.model,knowledge:[...a.knowledge],tools:[...a.tools],skills:[...(a.skills??[])],skillSnapshots:snapshotSkills(state,a.skills??[]),createdAt:now(),evidence:structuredClone(approval.evidence)};
 const parts=a.nextVersion.replace('v','').split('.').map(Number);
 return {release,state:{...state,governance:deployGovernance(state,a,release.releaseId),agents:state.agents.map(x=>x.id===id?{...x,status:'delivered',catalog:'listed',versions:[release,...x.versions],nextVersion:`v${parts[0]}.${parts[1]+1}.0`}:x)}};
}

function connectionError(state:DemoState,instance:Pick<ProjectInstance,'credentialRef'|'budget'>,release:Version):string|null {
 const model=state.resources.find(r=>r.id===instance.budget.modelRef&&r.kind==='model'&&r.status==='available');
 if(!model||model.name!==release.model)return '只能选择该发布版本使用的已批准模型。';
 const credential=state.credentialRefs.find(c=>c.id===instance.credentialRef&&c.status==='available');
 if(!credential||!credential.modelRefs.includes(model.id))return '请选择已授权且支持该模型的凭据引用。';
 if(!Number.isFinite(instance.budget.monthlyLimit)||instance.budget.monthlyLimit<=0||instance.budget.monthlyLimit>1_000_000)return '月度预算须大于 0 且不超过 1,000,000。';
 return null;
}

export function instantiatePublishedAgent(state:DemoState,input:InstantiateAgentInput,actor:'manager'|'user'='manager'):{state:DemoState;instance:ProjectInstance} {
 if(actor!=='manager')throw new Error('仅 Manager 可以创建项目实例。');
 const agent=state.agents.find(a=>a.id===input.agentId);
 const release=agent?.versions.find(v=>v.releaseId===input.releaseId);
 if(!agent||agent.catalog!=='listed'||!release)throw new Error('请选择 Agent Garden 中已发布的版本。');
 if(state.instances.some(i=>i.agentId===agent.id))throw new Error('该 Agent 已有项目实例，请管理现有实例；发布不会替换它的版本。');
 if(!input.name.trim()||input.name.trim().length>80)throw new Error('实例名称须为 1–80 个字符。');
 const error=connectionError(state,input,release);if(error)throw new Error(error);
 const skillGate=skillExecutionGate(state,agent.id,release.releaseId);if(!skillGate.allowed)throw new Error(skillGate.reason);
 const guard=governanceGate(state,agent.id,'general',release.releaseId);if(!guard.allowed)throw new Error(guard.reason);
 const instance:ProjectInstance={id:uid('INST'),agentId:agent.id,releaseId:release.releaseId,version:release.version,name:input.name.trim(),credentialRef:input.credentialRef,budget:{...input.budget},enabled:true,access:'none',deployment:'available',createdAt:now()};
 return {instance,state:projectInstances({...state,instances:[instance,...state.instances]})};
}

export function changeProjectInstance(state:DemoState,id:string,patch:Partial<Pick<ProjectInstance,'enabled'|'access'>>):DemoState {
 if(!state.instances.some(i=>i.id===id))throw new Error('项目实例不存在。');
 return projectInstances({...state,instances:state.instances.map(i=>i.id===id?{...i,...patch,deployment:(patch.enabled??i.enabled)?'available':'stopped'}:i)});
}

export function accessApprovalInstance(state:DemoState,approval:Approval):ProjectInstance|undefined {
 if(approval.type!=='access')return undefined;
 return state.instances.find(i=>i.agentId===approval.agentId&&i.version===approval.version&&(!approval.instanceId||i.id===approval.instanceId)&&(!approval.releaseId||i.releaseId===approval.releaseId));
}

export function changeInstanceBudget(state:DemoState,id:string,monthlyLimit:number):DemoState {
 const instance=state.instances.find(i=>i.id===id);if(!instance)throw new Error('项目实例不存在。');
 const release=state.agents.find(a=>a.id===instance.agentId)?.versions.find(v=>v.releaseId===instance.releaseId);
 if(!release)throw new Error('实例的冻结版本不存在。');
 const error=connectionError(state,{...instance,budget:{...instance.budget,monthlyLimit}},release);if(error)throw new Error(error);
 return {...state,instances:state.instances.map(i=>i.id===id?{...i,budget:{...i.budget,monthlyLimit}}:i)};
}

export function instanceRunGate(state:DemoState,instanceId:string):{allowed:boolean;reason:string} {
 const instance=state.instances.find(i=>i.id===instanceId);
 if(!instance||!instance.enabled||instance.deployment!=='available'||instance.access!=='granted')return {allowed:false,reason:'实例未启用或使用权限不足。'};
 const release=state.agents.find(a=>a.id===instance.agentId)?.versions.find(v=>v.releaseId===instance.releaseId&&v.version===instance.version);
 if(!release)return {allowed:false,reason:'实例的冻结版本不存在。'};
 const error=connectionError(state,instance,release);return {allowed:!error,reason:error??''};
}
