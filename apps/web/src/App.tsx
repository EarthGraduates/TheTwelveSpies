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
  type LibraryEntry,
  type NobelCategory,
  type RoleAcl,
  type RoleId,
  type RoleModel,
} from "./api";
import {
  persistLocale,
  readStoredLocale,
  translate,
  type Locale,
} from "./i18n";

const NOBEL_IDS: NobelCategory[] = [
  "physics",
  "chemistry",
  "physiology_medicine",
  "literature",
  "peace",
  "economics",
];

const ROLE_IDS: RoleId[] = [
  "proposal",
  "research",
  "tenth_man",
  "prototype",
  "inquiry",
];

function statusColor(status: string) {
  if (status === "passed" || status === "closed") return "text-[var(--pass)]";
  if (status === "blocked" || status === "rejected") return "text-[var(--fail)]";
  if (status === "running") return "text-[var(--run)]";
  return "text-[var(--brass)]";
}

export default function App() {
  const [locale, setLocale] = useState<Locale>(readStoredLocale);
  const t = (key: string) => translate(locale, key);
  const [page, setPage] = useState<"council" | "library" | "config">("council");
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
    return ROLE_IDS.map((roleId, index) => {
      const role = {
        id: roleId,
        title: t(roleId),
        subtitle: t(`${roleId}Sub`),
      };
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
  }, [detail, locale]);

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
        label: t("rejectEdge"),
        type: "smoothstep",
        style: { stroke: "#d36b5a", strokeDasharray: "4 4" },
      },
      {
        id: "reject-tenth",
        source: "tenth_man",
        target: "research",
        label: t("rejectEdge"),
        type: "smoothstep",
        style: { stroke: "#d36b5a", strokeDasharray: "4 4" },
      },
    ],
    [locale],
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
          <div className="serif text-xl tracking-wide">{t("appTitle")}</div>
          <div className="text-xs text-[var(--muted)]">{t("appSubtitle")}</div>
        </div>
        <div className="flex items-center gap-4 text-sm">
          <div>
            {t("tokens")} {ledger.inputTokens + ledger.outputTokens} | {t("estimated")} $
            {ledger.estimatedCostUsd.toFixed(4)}
          </div>
          <div className="flex overflow-hidden rounded border border-[var(--line)]">
            <button
              className={`px-2 py-1 ${locale === "en" ? "bg-[var(--brass)] text-[var(--ink)]" : ""}`}
              onClick={() => {
                setLocale("en");
                persistLocale("en");
                document.documentElement.lang = "en";
                document.title = "TheTwelveSpies · Council Workbench";
                void api.saveConfig({ settings: { locale: "en" } });
              }}
            >
              EN
            </button>
            <button
              className={`px-2 py-1 ${locale === "zh-CN" ? "bg-[var(--brass)] text-[var(--ink)]" : ""}`}
              onClick={() => {
                setLocale("zh-CN");
                persistLocale("zh-CN");
                document.documentElement.lang = "zh-CN";
                document.title = "TheTwelveSpies · 议会工作台";
                void api.saveConfig({ settings: { locale: "zh-CN" } });
              }}
            >
              中文
            </button>
          </div>
          <button
            className={`rounded px-3 py-1 ${page === "council" ? "bg-[var(--brass)] text-[var(--ink)]" : "border border-[var(--line)]"}`}
            onClick={() => setPage("council")}
          >
            {t("navCouncil")}
          </button>
          <button
            className={`rounded px-3 py-1 ${page === "library" ? "bg-[var(--brass)] text-[var(--ink)]" : "border border-[var(--line)]"}`}
            onClick={() => setPage("library")}
          >
            {t("navLibrary")}
          </button>
          <button
            className={`rounded px-3 py-1 ${page === "config" ? "bg-[var(--brass)] text-[var(--ink)]" : "border border-[var(--line)]"}`}
            onClick={() => setPage("config")}
          >
            {t("navConfig")}
          </button>
        </div>
      </header>

      {error ? (
        <div className="bg-[#3a221c] px-5 py-2 text-sm text-[var(--fail)]">{error}</div>
      ) : null}

      {page === "config" ? (
        <ConfigPage locale={locale} />
      ) : page === "library" ? (
        <LibraryPage locale={locale} />
      ) : (
        <div className="flex min-h-0 flex-1">
          <aside className="w-72 shrink-0 overflow-auto border-r border-[var(--line)] p-4">
            <button
              className="mb-3 w-full rounded bg-[var(--brass)] px-3 py-2 text-sm text-[var(--ink)]"
              onClick={() => setCreating(true)}
            >
              {t("newIssue")}
            </button>
            {creating ? (
              <div className="mb-4 space-y-2 rounded border border-[var(--line)] p-3">
                <input
                  className="w-full rounded bg-[var(--panel-2)] px-2 py-1 text-sm"
                  placeholder={t("issueTitle")}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
                <textarea
                  className="h-24 w-full rounded bg-[var(--panel-2)] px-2 py-1 text-sm"
                  placeholder={t("rawDemand")}
                  value={demand}
                  onChange={(e) => setDemand(e.target.value)}
                />
                <button
                  className="w-full rounded border border-[var(--brass)] px-2 py-1 text-sm"
                  onClick={() =>
                    withBusy(async () => {
                      const created = await api.createIssue(title, demand, "none", locale);
                      setActiveId(created.issue.id);
                      setCreating(false);
                      setTitle("");
                      setDemand("");
                    })
                  }
                >
                  {t("fileIssue")}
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
                    {t(issue.status) ?? issue.status}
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
                      {t(detail.issue.status)}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      disabled={busy}
                      className="rounded border border-[var(--line)] px-3 py-1"
                      onClick={() => withBusy(async () => api.runCurrent(detail.issue.id).then(() => undefined))}
                    >
                      {t("runCurrent")}
                    </button>
                    <button
                      disabled={busy}
                      className="rounded bg-[var(--brass)] px-3 py-1 text-[var(--ink)]"
                      onClick={() => withBusy(async () => api.autoRun(detail.issue.id).then(() => undefined))}
                    >
                      {t("autoRun")}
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
              <div className="p-8 text-[var(--muted)]">{t("loading")}</div>
            )}
          </main>

          {selected && detail ? (
            <NodeDrawer
              locale={locale}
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
  locale,
  role,
  detail,
  busy,
  onClose,
  onRun,
  onReject,
  onCouncil,
  onDelivery,
}: {
  locale: Locale;
  role: RoleId;
  detail: IssueDetail;
  busy: boolean;
  onClose: () => void;
  onRun: () => void;
  onReject: () => void;
  onCouncil: (responses: unknown) => void;
  onDelivery: (evidence: unknown) => void;
}) {
  const t = (key: string) => translate(locale, key);
  const meta = { title: t(role), subtitle: t(`${role}Sub`) };
  const acl = detail.acls.find((item) => item.role === role);
  const model = detail.models.find((item) => item.role === role);
  const gates = detail.gates.filter((item) => item.node === role);
  const ledger = detail.ledger.filter((item) => item.node === role);
  const artifacts = artifactsForRole(role, detail.artifacts);
  const majority = detail.artifacts.find((item) => item.kind === "majority_report")
    ?.payload as
    | {
        sources?: Array<{ id: string; level: string; title: string; publisher: string }>;
        libraryHits?: Array<{
          id: string;
          title: string;
          category: string;
          sourceLevel: string;
          sourceUrl?: string;
        }>;
        librarySaved?: Array<{
          id: string;
          title: string;
          category: string;
          action: string;
        }>;
      }
    | undefined;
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
          {t("close")}
        </button>
      </div>

      <section className="mb-4">
        <h3 className="mb-2 text-sm text-[var(--brass)]">{t("acl")}</h3>
        <div className="text-xs leading-6 text-[var(--muted)]">
          {t("readable")}: {(acl?.readableArtifacts ?? []).join(", ") || t("none")}
          <br />
          {t("tools")}: {(acl?.allowedTools ?? []).join(", ") || t("none")}
          <br />
          {t("libraryAcl")}: {acl?.libraryPermission ?? "none"} |{" "}
          {(acl?.libraryCategories ?? []).map((item) => t(item)).join(", ") || t("noCategory")}
        </div>
      </section>

      <section className="mb-4">
        <h3 className="mb-2 text-sm text-[var(--brass)]">{t("modelProvider")}</h3>
        <div className="text-xs text-[var(--muted)]">
          {model?.provider} / {model?.model}
          {model?.enableNativeSearch ? ` | ${t("nativeSearch")}` : ""}
        </div>
      </section>

      <section className="mb-4">
        <h3 className="mb-2 text-sm text-[var(--brass)]">{t("artifacts")}</h3>
        {artifacts.length === 0 ? (
          <div className="text-xs text-[var(--muted)]">{t("noArtifacts")}</div>
        ) : (
          artifacts.map((artifact) => (
            <details key={artifact.kind} className="mb-2 rounded border border-[var(--line)] p-2">
              <summary className="cursor-pointer text-sm">{artifact.kind}</summary>
              <pre className="mt-2 whitespace-pre-wrap text-[11px] text-[var(--muted)]">
                {artifact.markdown || JSON.stringify(artifact.payload, null, 2)}
              </pre>
              <GroundsView
                grounds={(artifact.payload as { grounds?: import("./api").Ground[] })?.grounds}
                t={t}
              />
            </details>
          ))
        )}
      </section>

      {role === "research" ? (
        <section className="mb-4">
          <h3 className="mb-2 text-sm text-[var(--brass)]">{t("libraryHits")}</h3>
          {(majority?.libraryHits ?? []).length === 0 ? (
            <div className="text-xs text-[var(--muted)]">{t("noHits")}</div>
          ) : (
            <ul className="space-y-1 text-xs">
              {majority?.libraryHits?.map((item) => (
                <li key={item.id}>
                  {item.title} ｜ {t(item.category)} ｜{" "}
                  {item.sourceLevel}
                </li>
              ))}
            </ul>
          )}
          <h3 className="mb-2 mt-3 text-sm text-[var(--brass)]">{t("librarySaved")}</h3>
          {(majority?.librarySaved ?? []).length === 0 ? (
            <div className="text-xs text-[var(--muted)]">{t("noSaved")}</div>
          ) : (
            <ul className="space-y-1 text-xs">
              {majority?.librarySaved?.map((item) => (
                <li key={`${item.id}-${item.action}`}>
                  {item.action === "created" ? t("created") : t("updated")} {item.title} ｜{" "}
                  {t(item.category)}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {role === "research" && majority?.sources ? (
        <section className="mb-4">
          <h3 className="mb-2 text-sm text-[var(--brass)]">{t("sources")}</h3>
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
        <h3 className="mb-2 text-sm text-[var(--brass)]">{t("gates")}</h3>
        {gates.length === 0 ? (
          <div className="text-xs text-[var(--muted)]">{t("noGates")}</div>
        ) : (
          gates.map((gate) => (
            <div key={gate.id} className="mb-2 rounded border border-[var(--line)] p-2 text-xs">
              <div className={statusColor(gate.result.verdict === "pass" ? "passed" : "blocked")}>
                {gate.result.gate === "grounds" ? t("groundsGate") : gate.result.gate} · {gate.result.verdict}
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
        <h3 className="mb-2 text-sm text-[var(--brass)]">{t("ledger")}</h3>
        {ledger.length === 0 ? (
          <div className="text-xs text-[var(--muted)]">{t("noLedger")}</div>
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
          <h3 className="mb-2 text-sm text-[var(--brass)]">{t("resolutionMd")}</h3>
          <pre className="whitespace-pre-wrap rounded border border-[var(--line)] p-2 text-[11px]">
            {resolution.markdown}
          </pre>
          <div className="mt-3">
            <GroundsView
              grounds={(resolution.payload as { grounds?: import("./api").Ground[] })?.grounds}
              t={t}
            />
          </div>
        </section>
      ) : null}

      {detail.issue.status === "awaiting_council" && role === "tenth_man" ? (
        <section className="mb-4 space-y-2">
          <h3 className="text-sm text-[var(--brass)]">{t("councilReply")}</h3>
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
                <option value="adopt">{t("adopt")}</option>
                <option value="reject">{t("reject")}</option>
              </select>
              <textarea
                className="mt-1 w-full bg-[var(--panel-2)] p-1 text-xs"
                placeholder={t("reason")}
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
            {t("submitCouncil")}
          </button>
        </section>
      ) : null}

      {detail.issue.status === "awaiting_delivery" ? (
        <section className="mb-4 space-y-2">
          <h3 className="text-sm text-[var(--brass)]">{t("deliveryPaths")}</h3>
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
                summary: t("manualDelivery"),
                evidencePaths: evidenceText.split("\n").map((item) => item.trim()).filter(Boolean),
                deliveredAt: new Date().toISOString(),
              })
            }
          >
            {t("submitInquiry")}
          </button>
        </section>
      ) : null}

      <div className="flex gap-2">
        <button
          disabled={busy}
          className="flex-1 rounded bg-[var(--brass)] py-2 text-sm text-[var(--ink)]"
          onClick={onRun}
        >
          {t("manualAdvance")}
        </button>
        <button
          disabled={busy}
          className="flex-1 rounded border border-[var(--fail)] py-2 text-sm text-[var(--fail)]"
          onClick={onReject}
        >
          {t("rejectRerun")}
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
        {translate(readStoredLocale(), data.status)}
        {data.current ? ` · ${translate(readStoredLocale(), "current")}` : ""}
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

function GroundsView({
  grounds,
  t,
}: {
  grounds?: import("./api").Ground[];
  t: (key: string) => string;
}) {
  return (
    <section className="mb-4">
      <h3 className="mb-2 text-sm text-[var(--brass)]">{t("grounds")}</h3>
      {!grounds || grounds.length === 0 ? (
        <div className="text-xs text-[var(--muted)]">{t("noGrounds")}</div>
      ) : (
        <div className="space-y-2">
          {grounds.map((ground) => (
            <div key={ground.id} className="rounded border border-[var(--line)] p-2 text-xs">
              <div>
                {ground.id} · {ground.kind}
                {ground.sourceLevel ? ` · ${ground.sourceLevel}` : ""}
              </div>
              {ground.workId ? (
                <div>
                  {ground.workId}
                  {ground.revisionId ? ` / ${ground.revisionId}` : ""}
                </div>
              ) : null}
              {ground.url ? (
                <a className="text-[var(--brass)] underline" href={ground.url} target="_blank" rel="noreferrer">
                  {ground.url}
                </a>
              ) : null}
              {ground.artifactPath ? <div>{ground.artifactPath}</div> : null}
              <div className="text-[var(--muted)]">{ground.note}</div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function LibraryPage({ locale }: { locale: Locale }) {
  const t = (key: string) => translate(locale, key);
  const [category, setCategory] = useState<NobelCategory | "">("");
  const [query, setQuery] = useState("");
  const [entries, setEntries] = useState<LibraryEntry[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [selected, setSelected] = useState<LibraryEntry | null>(null);
  const [editing, setEditing] = useState<Partial<LibraryEntry> | null>(null);
  const [error, setError] = useState("");
  const [autoTrigger, setAutoTrigger] = useState(false);
  const [history, setHistory] = useState<Array<{ revisionNo: number; actorType: string; reason: string; diffPatch: string; recordedAt: string }>>([]);
  const [conflicts, setConflicts] = useState<Array<{ conflictId: string; conflictType: string; status: string; workA: string; workB: string; evidence: string; tenthManSuggestion?: string }>>([]);
  const [ledger, setLedger] = useState<Array<{ seq: number; action: string; reason: string }>>([]);

  async function refresh() {
    const data = await api.listLibrary({
      category: category || undefined,
      q: query || undefined,
    });
    const charter = data.entries.find((item) => item.id === "lib-t0-charter")
      ? undefined
      : (await api.listLibrary({})).entries.find((item) => item.id === "lib-t0-charter");
    setEntries(charter ? [charter, ...data.entries] : data.entries);
    setCounts(data.counts);
    const conflictData = await api.listConflicts();
    setConflicts(conflictData.conflicts);
    const ledgerData = await api.libraryLedger();
    setLedger(ledgerData.ledger.slice(-8));
    const config = await api.getConfig();
    setAutoTrigger(Boolean(config.settings.autoTriggerCouncilOnMarkdownEdit));
  }

  useEffect(() => {
    refresh().catch((err) => setError(String(err.message || err)));
  }, [category, query]);

  return (
    <div className="flex min-h-0 flex-1">
      <aside className="w-64 shrink-0 overflow-auto border-r border-[var(--line)] p-4">
        <button
          className={`mb-2 w-full rounded px-3 py-2 text-left text-sm ${category === "" ? "bg-[var(--panel-2)]" : ""}`}
          onClick={() => setCategory("")}
        >
          {t("all")}
        </button>
        {NOBEL_IDS.map((id) => {
          const item = { id, label: t(id) };
          return (
          <button
            key={item.id}
            className={`mb-2 w-full rounded px-3 py-2 text-left text-sm ${category === item.id ? "bg-[var(--panel-2)]" : ""}`}
            onClick={() => setCategory(item.id)}
          >
            {item.label}
            <span className="ml-2 text-[var(--muted)]">{counts[item.id] ?? 0}</span>
          </button>
          );
        })}
      </aside>
      <main className="min-w-0 flex-1 overflow-auto p-5">
        <label className="mb-3 flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={autoTrigger}
            onChange={async (e) => {
              const next = e.target.checked;
              setAutoTrigger(next);
              await api.saveConfig({ settings: { autoTriggerCouncilOnMarkdownEdit: next } });
            }}
          />
          {t("autoTrigger")}
        </label>
        <div className="mb-4 flex gap-2">
          <button
            className="rounded border border-[var(--line)] px-3 py-2 text-sm"
            onClick={async () => {
              await api.syncMarkdown();
              await refresh();
            }}
          >
            {t("syncMarkdown")}
          </button>
          <input
            className="flex-1 rounded bg-[var(--panel-2)] px-3 py-2 text-sm"
            placeholder={t("searchLibrary")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            className="rounded bg-[var(--brass)] px-3 py-2 text-sm text-[var(--ink)]"
            onClick={() =>
              setEditing({
                title: "",
                category: (category || "economics") as NobelCategory,
                summary: "",
                body: "",
                sourceLevel: "L3",
                tags: [],
                verificationStatus: "pending",
              })
            }
          >
            {t("addEntry")}
          </button>
        </div>
        {error ? <div className="mb-3 text-sm text-[var(--fail)]">{error}</div> : null}
        <div className="grid gap-3">
          {[...entries]
            .sort((a, b) => Number(b.id === "lib-t0-charter") - Number(a.id === "lib-t0-charter"))
            .map((entry) => (
            <button
              key={entry.id}
              className={`rounded border p-3 text-left ${entry.id === "lib-t0-charter" ? "border-[var(--brass)]" : "border-[var(--line)]"}`}
              onClick={async () => {
                setSelected(entry);
                const detail = await api.libraryHistory(entry.id);
                setHistory(detail.revisions);
              }}
            >
              <div className="text-sm">
                {entry.id === "lib-t0-charter" ? `${t("charter")} · ` : ""}
                {entry.title}
              </div>
              <div className="mt-1 text-xs text-[var(--muted)]">
                {t(entry.category)} | {entry.sourceLevel} | T{entry.authorityTier ?? "?"} | {entry.flag ?? "none"} | {entry.status ?? "active"}
              </div>
              <div className="mt-2 text-xs text-[var(--muted)]">{entry.summary}</div>
            </button>
          ))}
        </div>
        <h3 className="mt-6 text-sm text-[var(--brass)]">{t("conflicts")}</h3>
        {conflicts.map((conflict) => (
          <div key={conflict.conflictId} className="mt-2 rounded border border-[var(--line)] p-3 text-xs">
            <div>
              {conflict.conflictType} · {conflict.status} · {conflict.workA} / {conflict.workB}
            </div>
            <div className="text-[var(--muted)]">{conflict.evidence}</div>
            {conflict.tenthManSuggestion ? <div>{conflict.tenthManSuggestion}</div> : null}
            {conflict.status === "open" ? (
              <div className="mt-2 flex gap-2">
                <button
                  className="rounded border border-[var(--line)] px-2 py-1"
                  onClick={async () => {
                    await api.suggestConflict(conflict.conflictId, "Tenth Man: keep the higher or human-locked side pending review.");
                    await refresh();
                  }}
                >
                  {t("suggest")}
                </button>
                <button
                  className="rounded border border-[var(--brass)] px-2 py-1"
                  onClick={async () => {
                    await api.resolveConflict(conflict.conflictId, {
                      resolution: "human confirmed",
                      reason: "Human final confirmation",
                      acceptProposal: false,
                    });
                    await refresh();
                  }}
                >
                  {t("resolve")}
                </button>
              </div>
            ) : null}
          </div>
        ))}
        <h3 className="mt-6 text-sm text-[var(--brass)]">{t("ledgerTitle")}</h3>
        {ledger.map((item) => (
          <div key={item.seq} className="text-xs text-[var(--muted)]">
            #{item.seq} {item.action} · {item.reason}
          </div>
        ))}
      </main>
      {selected ? (
        <aside className="w-[380px] shrink-0 overflow-auto border-l border-[var(--line)] p-4">
          <div className="mb-3 flex justify-between">
            <div className="serif text-lg">{selected.title}</div>
            <button onClick={() => setSelected(null)}>{t("close")}</button>
          </div>
          <div className="mb-2 text-xs text-[var(--brass)]">
            {t(selected.category)} ｜ {selected.sourceLevel}
          </div>
          <p className="mb-3 text-sm">{selected.summary}</p>
          <pre className="whitespace-pre-wrap text-xs text-[var(--muted)]">{selected.body}</pre>
          {selected.sourceUrl ? (
            <div className="mt-3 text-xs">{t("sourceUrl")}: {selected.sourceUrl}</div>
          ) : null}
          <div className="mt-3 text-xs text-[var(--muted)]">
            {t("tier")} T{selected.authorityTier ?? "?"} | {t("flag")} {selected.flag ?? "none"} | {selected.speciality ?? "general"} | {selected.scope || "—"}
          </div>
          <h3 className="mt-4 text-sm text-[var(--brass)]">{t("history")}</h3>
          {history.map((item) => (
            <details key={item.revisionNo} className="mt-2 rounded border border-[var(--line)] p-2 text-xs">
              <summary>
                r{item.revisionNo} · {item.actorType} · {item.reason}
              </summary>
              <pre className="mt-2 whitespace-pre-wrap text-[var(--muted)]">{item.diffPatch}</pre>
            </details>
          ))}
          <div className="mt-4 flex gap-2">
            <button
              className="rounded border border-[var(--brass)] px-3 py-1 text-sm"
              onClick={() => setEditing(selected)}
            >
              {t("edit")}
            </button>
            <button
              className="rounded border border-[var(--fail)] px-3 py-1 text-sm text-[var(--fail)]"
              onClick={async () => {
                await api.deleteLibrary(selected.id);
                setSelected(null);
                await refresh();
              }}
            >
              {t("delete")}
            </button>
          </div>
        </aside>
      ) : null}
      {editing ? (
        <div className="fixed inset-0 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-xl rounded border border-[var(--line)] bg-[var(--panel)] p-4">
            <div className="serif mb-3 text-lg">{editing.id ? t("editEntry") : t("newEntry")}</div>
            <input
              className="mb-2 w-full rounded bg-[var(--panel-2)] px-2 py-1"
              placeholder={t("title")}
              value={editing.title ?? ""}
              onChange={(e) => setEditing({ ...editing, title: e.target.value })}
            />
            <select
              className="mb-2 w-full rounded bg-[var(--panel-2)] px-2 py-1"
              value={editing.category ?? "economics"}
              onChange={(e) =>
                setEditing({ ...editing, category: e.target.value as NobelCategory })
              }
            >
              {NOBEL_IDS.map((id) => {
          const item = { id, label: t(id) };
          return (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              );
              })}
            </select>
            <textarea
              className="mb-2 h-20 w-full rounded bg-[var(--panel-2)] px-2 py-1"
              placeholder={t("summary")}
              value={editing.summary ?? ""}
              onChange={(e) => setEditing({ ...editing, summary: e.target.value })}
            />
            <textarea
              className="mb-2 h-32 w-full rounded bg-[var(--panel-2)] px-2 py-1"
              placeholder={t("body")}
              value={editing.body ?? ""}
              onChange={(e) => setEditing({ ...editing, body: e.target.value })}
            />
            <div className="flex gap-2">
              <button
                className="rounded bg-[var(--brass)] px-3 py-1 text-sm text-[var(--ink)]"
                onClick={async () => {
                  if (editing.id) await api.updateLibrary(editing.id, editing);
                  else await api.createLibrary(editing);
                  setEditing(null);
                  await refresh();
                }}
              >
                {t("save")}
              </button>
              <button className="rounded border border-[var(--line)] px-3 py-1 text-sm" onClick={() => setEditing(null)}>
                {t("cancel")}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function ConfigPage({ locale }: { locale: Locale }) {
  const t = (key: string) => translate(locale, key);
  const [models, setModels] = useState<RoleModel[]>([]);
  const [acls, setAcls] = useState<RoleAcl[]>([]);
  const [settings, setSettings] = useState<Record<string, string | boolean>>({});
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
      <h2 className="serif mb-4 text-2xl">{t("configTitle")}</h2>
      <p className="mb-6 max-w-3xl text-sm text-[var(--muted)]">
        {t("configHelp")}
      </p>

      <div className="mb-8 grid gap-3">
        {models.map((model, index) => (
          <div
            key={model.role}
            className="grid grid-cols-5 gap-2 rounded border border-[var(--line)] p-3 text-sm"
          >
            <div className="serif">{t(model.role)}</div>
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
              {t("nativeSearchToggle")}
            </label>
            <div className="text-xs text-[var(--muted)]">
              ACL：{acls.find((item) => item.role === model.role)?.readableArtifacts.join("、")}
            </div>
          </div>
        ))}
      </div>

      <h3 className="serif mb-3 text-lg">{t("libraryPerms")}</h3>
      <div className="mb-8 grid gap-3">
        {acls.map((acl, index) => (
          <div key={acl.role} className="rounded border border-[var(--line)] p-3 text-sm">
            <div className="mb-2 flex items-center gap-3">
              <span className="serif">{t(acl.role)}</span>
              <select
                className="bg-[var(--panel-2)] px-2 py-1"
                value={acl.libraryPermission ?? "none"}
                onChange={(e) => {
                  const next = [...acls];
                  next[index] = {
                    ...acl,
                    libraryPermission: e.target.value as RoleAcl["libraryPermission"],
                  };
                  setAcls(next);
                }}
              >
                <option value="none">{t("permNone")}</option>
                <option value="read">{t("permRead")}</option>
                <option value="write">{t("permWrite")}</option>
              </select>
            </div>
            <div className="flex flex-wrap gap-3 text-xs">
              {NOBEL_IDS.map((id) => {
              const category = { id, label: t(id) };
              return (
                <label key={category.id} className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={(acl.libraryCategories ?? []).includes(category.id)}
                    onChange={(e) => {
                      const current = new Set(acl.libraryCategories ?? []);
                      if (e.target.checked) current.add(category.id);
                      else current.delete(category.id);
                      const next = [...acls];
                      next[index] = { ...acl, libraryCategories: [...current] };
                      setAcls(next);
                    }}
                  />
                  {category.label}
                </label>
              );
              })}
            </div>
          </div>
        ))}
      </div>

      <h3 className="serif mb-3 text-lg">{t("providerKeys")}</h3>
      <div className="mb-6 grid max-w-3xl grid-cols-2 gap-3 text-sm">
        {[
          ["openaiApiKey", "OpenAI API Key"],
          ["anthropicApiKey", "Anthropic API Key"],
          ["googleApiKey", "Google API Key"],
          ["openrouterApiKey", "OpenRouter API Key"],
          ["openrouterBaseUrl", "OpenRouter Base URL"],
          ["litellmApiKey", "LiteLLM API Key"],
          ["litellmBaseUrl", "LiteLLM Base URL"],
          ["compatibleApiKey", t("compatibleKey")],
          ["compatibleBaseUrl", t("compatibleUrl")],
        ].map(([key, label]) => (
          <label key={key} className="block">
            <div className="mb-1 text-xs text-[var(--muted)]">{label}</div>
            <input
              type={key.toLowerCase().includes("key") ? "password" : "text"}
              className="w-full rounded bg-[var(--panel-2)] px-2 py-1"
              value={String(settings[key] ?? "")}
              onChange={(e) => setSettings({ ...settings, [key]: e.target.value })}
            />
          </label>
        ))}
      </div>

      <button
        className="rounded bg-[var(--brass)] px-4 py-2 text-sm text-[var(--ink)]"
        onClick={async () => {
          await api.saveConfig({ models, acls, settings });
          setMessage(t("configSaved"));
        }}
      >
        {t("saveConfig")}
      </button>
      {message ? <span className="ml-3 text-sm text-[var(--pass)]">{message}</span> : null}
    </div>
  );
}
