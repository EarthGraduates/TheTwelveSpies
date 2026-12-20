import { filterLibraryByAcl, libraryContextPayload } from "./library";
import type {
  ArtifactKind,
  IssueCard,
  LibraryEntry,
  MajorityReport,
  NobelCategory,
  ResearchDraft,
  RoleAcl,
  RoleId,
  ToolId,
} from "./types";
import { NOBEL_CATEGORIES } from "./types";

const ALL_CATEGORIES = [...NOBEL_CATEGORIES];

export const DEFAULT_ROLE_ACLS: Record<RoleId, RoleAcl> = {
  proposal: {
    role: "proposal",
    readableArtifacts: ["raw_demand"],
    allowedTools: [],
    libraryPermission: "none",
    libraryCategories: [],
  },
  research: {
    role: "research",
    readableArtifacts: ["raw_demand", "issue_card"],
    allowedTools: ["web_search", "native_search"],
    libraryPermission: "write",
    libraryCategories: ALL_CATEGORIES,
  },
  tenth_man: {
    role: "tenth_man",
    readableArtifacts: ["issue_card", "majority_report"],
    allowedTools: ["web_search", "native_search"],
    libraryPermission: "read",
    libraryCategories: ALL_CATEGORIES,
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
    libraryPermission: "read",
    libraryCategories: ALL_CATEGORIES,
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
    libraryPermission: "read",
    libraryCategories: ALL_CATEGORIES,
  },
};

export function normalizeAcl(acl: Partial<RoleAcl> & { role: RoleId }): RoleAcl {
  const fallback = DEFAULT_ROLE_ACLS[acl.role];
  return {
    ...fallback,
    ...acl,
    readableArtifacts: acl.readableArtifacts ?? fallback.readableArtifacts,
    allowedTools: acl.allowedTools ?? fallback.allowedTools,
    libraryPermission: acl.libraryPermission ?? fallback.libraryPermission,
    libraryCategories: (acl.libraryCategories ?? fallback.libraryCategories) as NobelCategory[],
  };
}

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
  libraryEntries: LibraryEntry[];
  serialized: string;
}

export function assembleContext(
  role: RoleId,
  bag: ArtifactBag,
  acl: RoleAcl = DEFAULT_ROLE_ACLS[role],
  libraryEntries: LibraryEntry[] = [],
): AssembledContext {
  const normalized = normalizeAcl(acl);
  if (normalized.role !== role) {
    throw new Error(`ACL 角色不匹配：期望 ${role}，实际 ${normalized.role}`);
  }

  const artifacts: Partial<ArtifactBag> = {};
  for (const kind of normalized.readableArtifacts) {
    const value = bag[kind];
    if (value !== undefined) {
      (artifacts as Record<string, unknown>)[kind] = value;
    }
  }

  const visibleLibrary = filterLibraryByAcl(libraryEntries, normalized);

  const leaked = (Object.keys(bag) as ArtifactKind[]).filter(
    (kind) => bag[kind] !== undefined && !normalized.readableArtifacts.includes(kind),
  );

  const serialized = JSON.stringify(
    {
      role,
      allowedArtifacts: normalized.readableArtifacts,
      allowedTools: normalized.allowedTools,
      libraryPermission: normalized.libraryPermission,
      libraryCategories: normalized.libraryCategories,
      library:
        visibleLibrary.length > 0
          ? {
              priority: role === "research",
              notice:
                role === "research"
                  ? "调研优先命中资料库。下列条目来自资料库，保留原 L1–L4 等级与出处。"
                  : "以下资料库条目按本节点分类权限注入。",
              entries: libraryContextPayload(visibleLibrary),
            }
          : {
              permission: normalized.libraryPermission,
              entries: [],
            },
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
    allowedArtifacts: [...normalized.readableArtifacts],
    allowedTools: [...normalized.allowedTools],
    artifacts,
    libraryEntries: visibleLibrary,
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
  ].filter((item) => item && item.trim().length >= 8);

  for (const needle of needles) {
    if (serializedContext.includes(needle)) {
      throw new Error("Tenth Man context leaked the research internal draft");
    }
  }

  if (serializedContext.includes("research_draft")) {
    throw new Error("Tenth Man context contains the forbidden research_draft field");
  }
}

export function canUseTool(acl: RoleAcl, tool: ToolId): boolean {
  return acl.allowedTools.includes(tool);
}
