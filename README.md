# Agent Wizard

面向企业 Agent 的产品方案与前端交互演示。Builder 构建并发布 Agent 版本，Project Manager 在所属 Department / Project 内实例化、配置资源预算并授权，User Portal 使用项目已授权实例组织任务协作。

当前产品文档为 [PRD v0.4](agent-wizard-prd-v0.4.docx)，包含 Guardrail 治理、Measure 反馈与整改、Skill 共享能力及验收规则。

## 本地启动

推荐使用 Node.js 24 和 npm。在 PowerShell 中执行：

```powershell
git clone https://github.com/BeaverH/Agent-Wizard.git
cd '.\Agent-Wizard\UI Demo'
npm ci
npm run dev
```

- [Builder](http://127.0.0.1:18123/#builder/agents)
- [User Portal](http://127.0.0.1:18123/#portal/tasks)
- [Manager](http://127.0.0.1:18123/#management/registry)

## 企业项目交付流程

1. **Builder** 创建与编辑定义，完成开发和防护验证，提交版本审批；批准后发布到 Agent Garden。
2. **Project Manager** 从 [Agent Garden](http://127.0.0.1:18123/#management/garden) 选择发布版本，为本项目配置实例名称、支持该版本模型的凭据引用与月度预算，确认后创建实例。
3. **Project Manager** 在 [项目实例](http://127.0.0.1:18123/#management/instances) 中管理启停、使用授权与预算。新实例默认未授权。
4. **User Portal** 展示项目实例，用户可以申请使用并发起业务任务；不提供实例化、模型凭据或预算配置入口。

发布版本与运行实例分别保存。实例固定发布版本，新版本发布不切换已有实例；Garden 下架不撤销已有实例。当前 Demo 沿用每个 Agent 在本项目一个实例的范围，模型凭据仅保存引用，预算为模拟配置，不产生真实计费。

左下角切换工作区。应用使用 hash 路由，通过 HTTP 服务访问。

## 演示内容

- **Agent 交付**：配置、共享资源和 Skill 绑定、开发与防护验证、发布审批、部署和目录状态。
- **任务协作**：一个 Work 对应一次交付，包含总协作、按需专题、子任务依赖、成果版本与负责人验收。
- **Guardrail 治理**：独立的 Ready、Limited、Not Ready 与风险评估；支持模拟策略撤销、影响分析、整改待办、复测与恢复。
- **Skill**：Manager 查看共享资源与引用，Builder 绑定到草稿，Portal 通过生产版本已绑定的 Agent 使用。

## 验证与构建

```powershell
cd '.\UI Demo' # 已在 UI Demo 目录时跳过此行
npm run test:work
npm run test:governance
npm run test:skills
npm run test:instances
npm run build
npm run preview
```

验证脚本覆盖协作、治理与执行检查点、Skill，以及版本发布和项目实例生命周期。生产构建输出至 `UI Demo/dist/`，预览地址为 [127.0.0.1:18124](http://127.0.0.1:18124/)。

## 项目结构

```text
Agent-Wizard/
├── agent-wizard-prd-v0.4.docx  当前 PRD
├── agent-wizard-prd-v0.1.docx  历史文档
├── agent-wizard-prd-v0.2.docx
├── agent-wizard-prd-v0.3.docx
└── UI Demo/
    ├── src/                   React 界面与状态逻辑
    ├── scripts/               本地验证脚本
    ├── package-lock.json      依赖锁文件
    ├── README.md              交互和数据说明
    └── THIRD_PARTY_NOTICES.md  第三方来源及许可证
```

## 数据与实现范围

本项目为纯前端 Demo。数据保存在当前浏览器的 `localStorage`，未保存的 Agent 编辑暂存于 `sessionStorage`。身份、模型、部署、审批、Guardrail 事件和签署均为模拟；无真实多人同步、SSO、服务端授权或外部业务系统写入。

Guardrail Measure 的链接指向另行运行的本地 Demo `127.0.0.1:18082`，本仓库可独立演示治理流程，不会订阅或写回该系统。Skill 示例不安装外部技能，也不执行真实模型调用。

`node_modules/`、`dist/`、本地截图与文档校对目录 `output/` 以及日志不纳入版本管理。完整交互说明见 [UI Demo README](UI%20Demo/README.md)。

## 第三方来源

基础 UI 组件与设计 token 复用自 [AgentEval](https://github.com/BeaverH/AgentEval) 的 `v0.2.23` 基线。来源、复用文件和 Apache License 2.0 文本见 [第三方声明](UI%20Demo/THIRD_PARTY_NOTICES.md)。
