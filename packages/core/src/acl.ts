import type {
  ArtifactKind,
  IssueCard,
  MajorityReport,
  ResearchDraft,
  RoleAcl,
  RoleId,
  ToolId,
} from "./types";

export const DEFAULT_ROLE_ACLS: Record<RoleId, RoleAcl> = {
  proposal: {
    role: "proposal",
    readableArtifacts: ["raw_demand"],
    allowedTools: [],
  },
  research: {
    role: "research",
    readableArtifacts: ["raw_demand", "issue_card"],
    allowedTools: ["web_search", "native_search"],
  },
  tenth_man: {
    role: "tenth_man",
    readableArtifacts: ["issue_card", "majority_report"],
    allowedTools: ["web_search", "native_search"],
  },
  prototype: {
    role: "prototype",
    readableArtifacts: [
      "issue_card",
      "majority_report",
      "tenth_man_report",
      "council_responses",
    ],
    allowedTools: ["calculator"],
  },
  inquiry: {
    role: "inquiry",
    readableArtifacts: [
      "issue_card",
      "resolution",
      "tenth_man_report",
      "delivery_evidence",
    ],
    allowedTools: ["read_evidence"],
  },
};

export interface ArtifactBag {
  raw_demand?: string;
  issue_card?: IssueCard;
  research_draft?: ResearchDraft;
  majority_report?: MajorityReport;
  tenth_man_report?: unknown;
  council_responses?: unknown;
  resolution?: unknown;
  delivery_evidence?: unknown;
  inquiry_report?: unknown;
}

export interface AssembledContext {
  role: RoleId;
  allowedArtifacts: ArtifactKind[];
  allowedTools: ToolId[];
  artifacts: Partial<ArtifactBag>;
  serialized: string;
}

export function assembleContext(
  role: RoleId,
  bag: ArtifactBag,
  acl: RoleAcl = DEFAULT_ROLE_ACLS[role],
): AssembledContext {
  if (acl.role !== role) {
    throw new Error(`ACL 角色不匹配：期望 ${role}，实际 ${acl.role}`);
  }

  const artifacts: Partial<ArtifactBag> = {};
  for (const kind of acl.readableArtifacts) {
    const value = bag[kind];
    if (value !== undefined) {
      (artifacts as Record<string, unknown>)[kind] = value;
    }
  }

  const leaked = (Object.keys(bag) as ArtifactKind[]).filter(
    (kind) => bag[kind] !== undefined && !acl.readableArtifacts.includes(kind),
  );

  const serialized = JSON.stringify(
    {
      role,
      allowedArtifacts: acl.readableArtifacts,
      allowedTools: acl.allowedTools,
      artifacts,
      isolationNotice:
        role === "tenth_man"
          ? "第十人上下文硬隔离：仅议题卡与多数派报告。调研内部草稿不可见。"
          : undefined,
    },
    null,
    2,
  );

  if (role === "tenth_man") {
    assertTenthManIsolation(serialized, bag.research_draft);
  }

  void leaked;

  return {
    role,
    allowedArtifacts: [...acl.readableArtifacts],
    allowedTools: [...acl.allowedTools],
    artifacts,
    serialized,
  };
}

export function assertTenthManIsolation(
  serializedContext: string,
  draft?: ResearchDraft,
): void {
  if (!draft) return;
  const needles = [
    draft.internalNotes,
    ...draft.rawSearchLog,
    ...draft.discardedLeads,
    ...draft.workingHypotheses,
  ].filter((item) => item && item.trim().length >= 8);

  for (const needle of needles) {
    if (serializedContext.includes(needle)) {
      throw new Error("第十人上下文泄漏了调研官内部草稿");
    }
  }

  if (serializedContext.includes("research_draft")) {
    throw new Error("第十人上下文包含被禁止的 research_draft 字段");
  }
}

export function canUseTool(acl: RoleAcl, tool: ToolId): boolean {
  return acl.allowedTools.includes(tool);
}
