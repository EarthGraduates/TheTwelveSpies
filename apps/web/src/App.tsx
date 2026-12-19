import {
  Background,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  api,
  type Artifact,
  type Issue,
  type IssueDetail,
  type RoleAcl,
  type RoleId,
  type RoleModel,
} from "./api";

const ROLES: Array<{ id: RoleId; title: string; subtitle: string }> = [
  { id: "proposal", title: "提案官", subtitle: "总体设计 · 议题卡" },
  { id: "research", title: "调研官", subtitle: "取证 · L1–L4" },
  { id: "tenth_man", title: "第十人", subtitle: "独立反向验证" },
  { id: "prototype", title: "推演验证官", subtitle: "定性到定量" },
  { id: "inquiry", title: "议会问询官", subtitle: "负反馈闭环" },
];

const STATUS_LABEL: Record<string, string> = {
  draft: "待推进",
  running: "运行中",
  blocked: "门禁拦截",
  awaiting_council: "待议会回应",
  awaiting_delivery: "待交付证据",
  closed: "已结案",
  idle: "未开始",
  passed: "已通过",
  rejected: "已驳回",
};

function statusColor(status: string) {
  if (status === "passed" || status === "closed") return "text-[var(--pass)]";
  if (status === "blocked" || status === "rejected") return "text-[var(--fail)]";
  if (status === "running") return "text-[var(--run)]";
  return "text-[var(--brass)]";
}

export default function App() {
  const [page, setPage] = useState<"council" | "config">("council");
  const [issues, setIssues] = useState<Issue[]>([]);
  const [ledger, setLedger] = useState({
    inputTokens: 0,
    outputTokens: 0,
    estimatedCostUsd: 0,
  });
  const [activeId, setActiveId] = useState<string>("");
  const [detail, setDetail] = useState<IssueDetail | null>(null);
  const [selected, setSelected] = useState<RoleId | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [demand, setDemand] = useState("");

  const refreshList = useCallback(async () => {
    const data = await api.listIssues();
    setIssues(data.issues);
    setLedger(data.ledger);
    if (!activeId && data.issues.length) {
      const preferred =
        data.issues.find((item) => item.id === "demo-settlement") ?? data.issues[0];
      setActiveId(preferred.id);
    }
  }, [activeId]);

  const refreshDetail = useCallback(async (id: string) => {
    if (!id) return;
    const data = await api.getIssue(id);
    setDetail(data);
  }, []);

  useEffect(() => {
    refreshList().catch((err) => setError(String(err.message || err)));
  }, [refreshList]);

  useEffect(() => {
    if (!activeId) return;
    refreshDetail(activeId).catch((err) => setError(String(err.message || err)));
    const source = new EventSource(`/api/issues/${activeId}/events`);
    source.addEventListener("council", () => {
      refreshDetail(activeId).catch(() => undefined);
      refreshList().catch(() => undefined);
    });
    return () => source.close();
  }, [activeId, refreshDetail, refreshList]);

  const nodes: Node[] = useMemo(() => {
    return ROLES.map((role, index) => {
      const status = detail?.issue.nodeStatuses[role.id] ?? "idle";
      const current = detail?.issue.currentNode === role.id;
      return {
        id: role.id,
        type: "role",
        position: { x: 80 + index * 220, y: 180 },
        width: 190,
        height: 92,
        data: {
          title: role.title,
          subtitle: role.subtitle,
          status,
          current,
        },
      };
    });
  }, [detail]);

  const edges: Edge[] = useMemo(
    () => [
      ...["proposal-research", "research-tenth_man", "tenth_man-prototype", "prototype-inquiry"].map(
        (id) => {
          const [source, target] = id.split("-") as [RoleId, RoleId];
          return {
            id,
            source,
            target,
            markerEnd: { type: MarkerType.ArrowClosed, color: "#c4a35a" },
            style: { stroke: "#c4a35a" },
          };
        },
      ),
      {
        id: "reject-research",
        source: "research",
        target: "proposal",
        label: "驳回",
        type: "smoothstep",
        style: { stroke: "#d36b5a", strokeDasharray: "4 4" },
      },
      {
        id: "reject-tenth",
        source: "tenth_man",
        target: "research",
        label: "驳回",
        type: "smoothstep",
        style: { stroke: "#d36b5a", strokeDasharray: "4 4" },
      },
    ],
    [],
  );

  async function withBusy(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
      if (activeId) await refreshDetail(activeId);
      await refreshList();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between border-b border-[var(--line)] px-5 py-3">
        <div>
          <div className="serif text-xl tracking-wide">TheTwelveSpies 议会工作台</div>
          <div className="text-xs text-[var(--muted)]">
            十人团反向验证 · 总体设计部 · 从定性到定量
          </div>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <div>
            Token {ledger.inputTokens + ledger.outputTokens} ｜ 预估 $
            {ledger.estimatedCostUsd.toFixed(4)}
          </div>
          <button
            className={`rounded px-3 py-1 ${page === "council" ? "bg-[var(--brass)] text-[var(--ink)]" : "border border-[var(--line)]"}`}
            onClick={() => setPage("council")}
          >
            议题流转
          </button>
          <button
            className={`rounded px-3 py-1 ${page === "config" ? "bg-[var(--brass)] text-[var(--ink)]" : "border border-[var(--line)]"}`}
            onClick={() => setPage("config")}
          >
            模型与角色配置
          </button>
        </div>
      </header>

      {error ? (
        <div className="bg-[#3a221c] px-5 py-2 text-sm text-[var(--fail)]">{error}</div>
      ) : null}

      {page === "config" ? (
        <ConfigPage />
      ) : (
        <div className="flex min-h-0 flex-1">
          <aside className="w-72 shrink-0 overflow-auto border-r border-[var(--line)] p-4">
            <button
              className="mb-3 w-full rounded bg-[var(--brass)] px-3 py-2 text-sm text-[var(--ink)]"
              onClick={() => setCreating(true)}
            >
              新建议题
            </button>
            {creating ? (
              <div className="mb-4 space-y-2 rounded border border-[var(--line)] p-3">
                <input
                  className="w-full rounded bg-[var(--panel-2)] px-2 py-1 text-sm"
                  placeholder="议题标题"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <textarea
                  className="h-24 w-full rounded bg-[var(--panel-2)] px-2 py-1 text-sm"
                  placeholder="原始需求"
                  value={demand}
                  onChange={(e) => setDemand(e.target.value)}
                />
                <button
                  className="w-full rounded border border-[var(--brass)] px-2 py-1 text-sm"
                  onClick={() =>
                    withBusy(async () => {
                      const created = await api.createIssue(title, demand);
                      setActiveId(created.issue.id);
                      setCreating(false);
                      setTitle("");
                      setDemand("");
                    })
                  }
                >
                  立案
                </button>
              </div>
            ) : null}
            <div className="space-y-2">
              {issues.map((issue) => (
                <button
                  key={issue.id}
                  onClick={() => {
                    setActiveId(issue.id);
                    setSelected(null);
                  }}
                  className={`w-full rounded border px-3 py-2 text-left ${
                    issue.id === activeId
                      ? "border-[var(--brass)] bg-[var(--panel-2)]"
                      : "border-[var(--line)] bg-[var(--panel)]"
                  }`}
                >
                  <div className="text-sm">{issue.title}</div>
                  <div className={`mt-1 text-xs ${statusColor(issue.status)}`}>
                    {STATUS_LABEL[issue.status] ?? issue.status}
                  </div>
                </button>
              ))}
            </div>
          </aside>

          <main className="relative min-w-0 flex-1">
            {detail ? (
              <>
                <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-2 text-sm">
                  <div>
                    <span className="serif">{detail.issue.title}</span>
                    <span className={`ml-3 ${statusColor(detail.issue.status)}`}>
                      {STATUS_LABEL[detail.issue.status]}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      disabled={busy}
                      className="rounded border border-[var(--line)] px-3 py-1"
                      onClick={() => withBusy(async () => api.runCurrent(detail.issue.id).then(() => undefined))}
                    >
                      推进当前节点
                    </button>
                    <button
                      disabled={busy}
                      className="rounded bg-[var(--brass)] px-3 py-1 text-[var(--ink)]"
                      onClick={() => withBusy(async () => api.autoRun(detail.issue.id).then(() => undefined))}
                    >
                      一键跑通
                    </button>
                  </div>
                </div>
                <div className="h-[calc(100%-48px)] w-full">
                  <CouncilCanvas
                    issueId={detail.issue.id}
                    drawerOpen={Boolean(selected)}
                    nodes={nodes}
                    edges={edges}
                    onNodeClick={(id) => setSelected(id)}
                  />
                </div>
              </>
            ) : (
              <div className="p-8 text-[var(--muted)]">正在载入示例议题…</div>
            )}
          </main>

          {selected && detail ? (
            <NodeDrawer
              role={selected}
              detail={detail}
              busy={busy}
              onClose={() => setSelected(null)}
              onRun={() =>
                withBusy(async () => api.runNode(detail.issue.id, selected).then(() => undefined))
              }
              onReject={() =>
                withBusy(async () =>
                  api.rejectNode(detail.issue.id, selected).then(() => undefined),
                )
              }
              onCouncil={(responses) =>
                withBusy(async () =>
                  api.submitCouncil(detail.issue.id, responses).then(() => undefined),
                )
              }
              onDelivery={(evidence) =>
                withBusy(async () =>
                  api.submitDelivery(detail.issue.id, evidence).then(() => undefined),
                )
              }
            />
          ) : null}
        </div>
      )}
    </div>
  );
}

function NodeDrawer({
  role,
  detail,
  busy,
  onClose,
  onRun,
  onReject,
  onCouncil,
  onDelivery,
}: {
  role: RoleId;
  detail: IssueDetail;
  busy: boolean;
  onClose: () => void;
  onRun: () => void;
  onReject: () => void;
  onCouncil: (responses: unknown) => void;
  onDelivery: (evidence: unknown) => void;
}) {
  const meta = ROLES.find((item) => item.id === role)!;
  const acl = detail.acls.find((item) => item.role === role);
  const model = detail.models.find((item) => item.role === role);
  const gates = detail.gates.filter((item) => item.node === role);
  const ledger = detail.ledger.filter((item) => item.node === role);
  const artifacts = artifactsForRole(role, detail.artifacts);
  const majority = detail.artifacts.find((item) => item.kind === "majority_report")
    ?.payload as { sources?: Array<{ id: string; level: string; title: string; publisher: string }> } | undefined;
  const tenth = detail.artifacts.find((item) => item.kind === "tenth_man_report")?.payload as
    | {
        challengesToConsensus: Array<{ id: string; argument: string }>;
        challengesToVetoes: Array<{ id: string; missedCompromise: string }>;
      }
    | undefined;
  const resolution = detail.artifacts.find((item) => item.kind === "resolution");

  const [responses, setResponses] = useState<Record<string, { decision: "adopt" | "reject"; reason: string }>>({});
  const [evidenceText, setEvidenceText] = useState(
    `data/issues/${detail.issue.id}/evidence/recon-month-end.md`,
  );

  const challengeIds = [
    ...(tenth?.challengesToConsensus.map((item) => item.id) ?? []),
    ...(tenth?.challengesToVetoes.map((item) => item.id) ?? []),
  ];

  return (
    <aside className="w-[420px] shrink-0 overflow-auto border-l border-[var(--line)] bg-[var(--panel)] p-4">
      <div className="mb-3 flex items-start justify-between">
        <div>
          <div className="serif text-lg">{meta.title}</div>
          <div className="text-xs text-[var(--muted)]">{meta.subtitle}</div>
        </div>
        <button onClick={onClose} className="text-sm text-[var(--muted)]">
          关闭
        </button>
      </div>

      <section className="mb-4">
        <h3 className="mb-2 text-sm text-[var(--brass)]">资料白名单 Context ACL</h3>
        <div className="text-xs leading-6 text-[var(--muted)]">
          可读：{(acl?.readableArtifacts ?? []).join("、") || "无"}
          <br />
          工具：{(acl?.allowedTools ?? []).join("、") || "无"}
        </div>
      </section>

      <section className="mb-4">
        <h3 className="mb-2 text-sm text-[var(--brass)]">模型与供应商</h3>
        <div className="text-xs text-[var(--muted)]">
          {model?.provider} / {model?.model}
          {model?.enableNativeSearch ? " ｜ 原生联网搜索" : ""}
        </div>
      </section>

      <section className="mb-4">
        <h3 className="mb-2 text-sm text-[var(--brass)]">输入输出产物</h3>
        {artifacts.length === 0 ? (
          <div className="text-xs text-[var(--muted)]">尚无产物</div>
        ) : (
          artifacts.map((artifact) => (
            <details key={artifact.kind} className="mb-2 rounded border border-[var(--line)] p-2">
              <summary className="cursor-pointer text-sm">{artifact.kind}</summary>
              <pre className="mt-2 whitespace-pre-wrap text-[11px] text-[var(--muted)]">
                {artifact.markdown || JSON.stringify(artifact.payload, null, 2)}
              </pre>
            </details>
          ))
        )}
      </section>

      {role === "research" && majority?.sources ? (
        <section className="mb-4">
          <h3 className="mb-2 text-sm text-[var(--brass)]">L1–L4 信源明细</h3>
          <ul className="space-y-1 text-xs">
            {majority.sources.map((source) => (
              <li key={source.id}>
                <span className="text-[var(--brass)]">{source.level}</span> {source.title} ｜{" "}
                {source.publisher}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mb-4">
        <h3 className="mb-2 text-sm text-[var(--brass)]">门禁校验日志</h3>
        {gates.length === 0 ? (
          <div className="text-xs text-[var(--muted)]">尚无门禁记录</div>
        ) : (
          gates.map((gate) => (
            <div key={gate.id} className="mb-2 rounded border border-[var(--line)] p-2 text-xs">
              <div className={statusColor(gate.result.verdict === "pass" ? "passed" : "blocked")}>
                {gate.result.gate} · {gate.result.verdict}
              </div>
              {gate.result.reasons.map((reason) => (
                <div key={reason} className="text-[var(--muted)]">
                  {reason}
                </div>
              ))}
            </div>
          ))
        )}
      </section>

      <section className="mb-4">
        <h3 className="mb-2 text-sm text-[var(--brass)]">Token / 费用明细</h3>
        {ledger.length === 0 ? (
          <div className="text-xs text-[var(--muted)]">尚无计费记录</div>
        ) : (
          ledger.map((entry) => (
            <div key={entry.id} className="text-xs text-[var(--muted)]">
              in {entry.usage.inputTokens} / out {entry.usage.outputTokens} ｜ $
              {entry.usage.estimatedCostUsd.toFixed(6)} ｜ {entry.model}
            </div>
          ))
        )}
      </section>

      {resolution?.markdown ? (
        <section className="mb-4">
          <h3 className="mb-2 text-sm text-[var(--brass)]">Markdown 决议</h3>
          <pre className="whitespace-pre-wrap rounded border border-[var(--line)] p-2 text-[11px]">
            {resolution.markdown}
          </pre>
        </section>
      ) : null}

      {detail.issue.status === "awaiting_council" && role === "tenth_man" ? (
        <section className="mb-4 space-y-2">
          <h3 className="text-sm text-[var(--brass)]">议会逐条回应</h3>
          {challengeIds.map((id) => (
            <div key={id} className="rounded border border-[var(--line)] p-2">
              <div className="text-xs">{id}</div>
              <select
                className="mt-1 w-full bg-[var(--panel-2)] text-xs"
                value={responses[id]?.decision ?? "adopt"}
                onChange={(e) =>
                  setResponses((prev) => ({
                    ...prev,
                    [id]: {
                      decision: e.target.value as "adopt" | "reject",
                      reason: prev[id]?.reason ?? "",
                    },
                  }))
                }
              >
                <option value="adopt">采纳</option>
                <option value="reject">驳回</option>
              </select>
              <textarea
                className="mt-1 w-full bg-[var(--panel-2)] p-1 text-xs"
                placeholder="理由"
                value={responses[id]?.reason ?? ""}
                onChange={(e) =>
                  setResponses((prev) => ({
                    ...prev,
                    [id]: {
                      decision: prev[id]?.decision ?? "adopt",
                      reason: e.target.value,
                    },
                  }))
                }
              />
            </div>
          ))}
          <button
            disabled={busy}
            className="w-full rounded bg-[var(--brass)] py-1 text-sm text-[var(--ink)]"
            onClick={() =>
              onCouncil(
                challengeIds.map((id) => ({
                  challengeId: id,
                  decision: responses[id]?.decision ?? "adopt",
                  reason: responses[id]?.reason ?? "",
                })),
              )
            }
          >
            提交议会回应
          </button>
        </section>
      ) : null}

      {detail.issue.status === "awaiting_delivery" ? (
        <section className="mb-4 space-y-2">
          <h3 className="text-sm text-[var(--brass)]">提交交付证据路径</h3>
          <textarea
            className="h-20 w-full bg-[var(--panel-2)] p-2 text-xs"
            value={evidenceText}
            onChange={(e) => setEvidenceText(e.target.value)}
          />
          <button
            disabled={busy}
            className="w-full rounded border border-[var(--brass)] py-1 text-sm"
            onClick={() =>
              onDelivery({
                summary: "人工提交交付证据",
                evidencePaths: evidenceText.split("\n").map((item) => item.trim()).filter(Boolean),
                deliveredAt: new Date().toISOString(),
              })
            }
          >
            提交并进入问询
          </button>
        </section>
      ) : null}

      <div className="flex gap-2">
        <button
          disabled={busy}
          className="flex-1 rounded bg-[var(--brass)] py-2 text-sm text-[var(--ink)]"
          onClick={onRun}
        >
          人工推进
        </button>
        <button
          disabled={busy}
          className="flex-1 rounded border border-[var(--fail)] py-2 text-sm text-[var(--fail)]"
          onClick={onReject}
        >
          驳回重跑
        </button>
      </div>
    </aside>
  );
}

type RoleNodeData = {
  title: string;
  subtitle: string;
  status: string;
  current: boolean;
};

function RoleNode({ data }: NodeProps<Node<RoleNodeData>>) {
  const border =
    data.status === "blocked"
      ? "#d36b5a"
      : data.status === "passed"
        ? "#6fbf8a"
        : data.current
          ? "#c4a35a"
          : "#3a3228";
  return (
    <div
      className="rounded-xl px-3 py-2 text-left"
      style={{
        width: 190,
        height: 92,
        background: data.current ? "#2c261c" : "#1d1914",
        color: "#f3ead7",
        border: `1px solid ${border}`,
      }}
    >
      <Handle type="target" position={Position.Left} />
      <div className="serif text-base">{data.title}</div>
      <div className="text-[11px] text-[var(--muted)]">{data.subtitle}</div>
      <div className={`mt-2 text-xs ${statusColor(data.status)}`}>
        {STATUS_LABEL[data.status] ?? data.status}
        {data.current ? " · 当前" : ""}
      </div>
      <Handle type="source" position={Position.Right} />
    </div>
  );
}

const NODE_TYPES = { role: RoleNode };

function CouncilCanvas({
  issueId,
  drawerOpen,
  nodes,
  edges,
  onNodeClick,
}: {
  issueId: string;
  drawerOpen: boolean;
  nodes: Node[];
  edges: Edge[];
  onNodeClick: (id: RoleId) => void;
}) {
  return (
    <ReactFlowProvider>
      <CouncilCanvasInner
        issueId={issueId}
        drawerOpen={drawerOpen}
        nodes={nodes}
        edges={edges}
        onNodeClick={onNodeClick}
      />
    </ReactFlowProvider>
  );
}

function CouncilCanvasInner({
  issueId,
  drawerOpen,
  nodes,
  edges,
  onNodeClick,
}: {
  issueId: string;
  drawerOpen: boolean;
  nodes: Node[];
  edges: Edge[];
  onNodeClick: (id: RoleId) => void;
}) {
  const { fitView } = useReactFlow();
  useEffect(() => {
    const timer = window.setTimeout(() => {
      fitView({ padding: 0.28, duration: 0 });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [issueId, drawerOpen, fitView, nodes]);

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      nodeTypes={NODE_TYPES}
      fitView
      minZoom={0.35}
      nodesDraggable={false}
      nodesConnectable={false}
      onNodeClick={(_, node) => onNodeClick(node.id as RoleId)}
    >
      <Background color="#3a3228" />
      <Controls />
    </ReactFlow>
  );
}

function artifactsForRole(role: RoleId, artifacts: Artifact[]) {
  const map: Record<RoleId, string[]> = {
    proposal: ["raw_demand", "issue_card"],
    research: ["issue_card", "research_draft", "majority_report"],
    tenth_man: ["issue_card", "majority_report", "tenth_man_report", "council_responses"],
    prototype: ["tenth_man_report", "council_responses", "resolution"],
    inquiry: ["resolution", "delivery_evidence", "inquiry_report"],
  };
  return artifacts.filter((item) => map[role].includes(item.kind));
}

function ConfigPage() {
  const [models, setModels] = useState<RoleModel[]>([]);
  const [acls, setAcls] = useState<RoleAcl[]>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");

  useEffect(() => {
    api.getConfig().then((data) => {
      setModels(data.models);
      setAcls(data.acls);
      setSettings(data.settings);
    });
  }, []);

  return (
    <div className="overflow-auto p-6">
      <h2 className="serif mb-4 text-2xl">模型与角色配置</h2>
      <p className="mb-6 max-w-3xl text-sm text-[var(--muted)]">
        默认使用 Demo Provider，无需 API Key 即可跑通。填写官方直连或 OpenRouter / LiteLLM
        兼容网关后，可按角色切换真实模型。密钥仅保存在本地 SQLite。
      </p>

      <div className="mb-8 grid gap-3">
        {models.map((model, index) => (
          <div
            key={model.role}
            className="grid grid-cols-5 gap-2 rounded border border-[var(--line)] p-3 text-sm"
          >
            <div className="serif">{ROLES.find((item) => item.id === model.role)?.title}</div>
            <select
              className="bg-[var(--panel-2)] px-2"
              value={model.provider}
              onChange={(e) => {
                const next = [...models];
                next[index] = { ...model, provider: e.target.value };
                setModels(next);
              }}
            >
              {["demo", "openai", "anthropic", "google", "openrouter", "litellm", "openai_compatible"].map(
                (item) => (
                  <option key={item}>{item}</option>
                ),
              )}
            </select>
            <input
              className="bg-[var(--panel-2)] px-2"
              value={model.model}
              onChange={(e) => {
                const next = [...models];
                next[index] = { ...model, model: e.target.value };
                setModels(next);
              }}
            />
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={model.enableNativeSearch}
                onChange={(e) => {
                  const next = [...models];
                  next[index] = { ...model, enableNativeSearch: e.target.checked };
                  setModels(next);
                }}
              />
              原生搜索
            </label>
            <div className="text-xs text-[var(--muted)]">
              ACL：{acls.find((item) => item.role === model.role)?.readableArtifacts.join("、")}
            </div>
          </div>
        ))}
      </div>

      <h3 className="serif mb-3 text-lg">供应商密钥与网关</h3>
      <div className="mb-6 grid max-w-3xl grid-cols-2 gap-3 text-sm">
        {[
          ["openaiApiKey", "OpenAI API Key"],
          ["anthropicApiKey", "Anthropic API Key"],
          ["googleApiKey", "Google API Key"],
          ["openrouterApiKey", "OpenRouter API Key"],
          ["openrouterBaseUrl", "OpenRouter Base URL"],
          ["litellmApiKey", "LiteLLM API Key"],
          ["litellmBaseUrl", "LiteLLM Base URL"],
          ["compatibleApiKey", "兼容网关 API Key"],
          ["compatibleBaseUrl", "兼容网关 Base URL"],
        ].map(([key, label]) => (
          <label key={key} className="block">
            <div className="mb-1 text-xs text-[var(--muted)]">{label}</div>
            <input
              type={key.toLowerCase().includes("key") ? "password" : "text"}
              className="w-full rounded bg-[var(--panel-2)] px-2 py-1"
              value={settings[key] ?? ""}
              onChange={(e) => setSettings({ ...settings, [key]: e.target.value })}
            />
          </label>
        ))}
      </div>

      <button
        className="rounded bg-[var(--brass)] px-4 py-2 text-sm text-[var(--ink)]"
        onClick={async () => {
          await api.saveConfig({ models, acls, settings });
          setMessage("配置已保存");
        }}
      >
        保存配置
      </button>
      {message ? <span className="ml-3 text-sm text-[var(--pass)]">{message}</span> : null}
    </div>
  );
}
