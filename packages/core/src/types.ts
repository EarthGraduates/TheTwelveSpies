export const ROLE_IDS = [
  "proposal",
  "research",
  "tenth_man",
  "prototype",
  "inquiry",
] as const;

export type RoleId = (typeof ROLE_IDS)[number];

export const ARTIFACT_KINDS = [
  "raw_demand",
  "issue_card",
  "research_draft",
  "majority_report",
  "tenth_man_report",
  "council_responses",
  "resolution",
  "delivery_evidence",
  "inquiry_report",
] as const;

export type ArtifactKind = (typeof ARTIFACT_KINDS)[number];

export const TOOL_IDS = [
  "web_search",
  "native_search",
  "calculator",
  "read_evidence",
] as const;

export type ToolId = (typeof TOOL_IDS)[number];

export type SourceLevel = "L1" | "L2" | "L3" | "L4";

export const NOBEL_CATEGORIES = [
  "physics",
  "chemistry",
  "physiology_medicine",
  "literature",
  "peace",
  "economics",
] as const;

export type NobelCategory = (typeof NOBEL_CATEGORIES)[number];

export type LibraryPermission = "none" | "read" | "write";

export type LibraryVerificationStatus =
  | "verified"
  | "cross_checked"
  | "pending";

export const NOBEL_CATEGORY_LABELS: Record<NobelCategory, string> = {
  physics: "Physics",
  chemistry: "Chemistry",
  physiology_medicine: "Physiology or Medicine",
  literature: "Literature",
  peace: "Peace",
  economics: "Economics",
};

export const NOBEL_CATEGORY_LABELS_ZH: Record<NobelCategory, string> = {
  physics: "物理学",
  chemistry: "化学",
  physiology_medicine: "生理学或医学",
  literature: "文学",
  peace: "和平",
  economics: "经济学",
};

export type ProviderKind =
  | "demo"
  | "openai"
  | "anthropic"
  | "google"
  | "openrouter"
  | "litellm"
  | "openai_compatible";

export type IssueStatus =
  | "draft"
  | "running"
  | "blocked"
  | "awaiting_council"
  | "awaiting_delivery"
  | "closed";

export type NodeRunStatus =
  | "idle"
  | "running"
  | "passed"
  | "rejected"
  | "blocked";

export type GateId =
  | "initiation"
  | "evidence"
  | "grounds"
  | "tenth_man"
  | "resolution"
  | "inquiry";

export type GateVerdict = "pass" | "fail" | "pending";

export interface SourceRef {
  id: string;
  title: string;
  url?: string;
  level: SourceLevel;
  publisher: string;
  excerpt?: string;
}

export interface Hypothesis {
  id: string;
  statement: string;
  falsifyIf: string;
}

export type GroundKind = "library" | "source" | "artifact";

export interface Ground {
  id: string;
  kind: GroundKind;
  workId?: string;
  revisionId?: string;
  url?: string;
  sourceLevel?: SourceLevel;
  artifactPath?: string;
  note: string;
}

export interface IssueCard {
  title: string;
  goal: string;
  scopeBoundary: string;
  outOfScope: string[];
  enterpriseAlignment: string;
  hypotheses: Hypothesis[];
  rawDemand: string;
  grounds?: Ground[];
}

export interface ResearchDraft {
  internalNotes: string;
  workingHypotheses: string[];
  rawSearchLog: string[];
  discardedLeads: string[];
}

export interface KeyFact {
  id: string;
  statement: string;
  sourceIds: string[];
  independentPublishers: string[];
  status: "verified" | "pending_verification";
}

export interface KeyConclusion {
  id: string;
  statement: string;
  sourceIds: string[];
  highestSourceLevel: SourceLevel;
  pendingVerification: boolean;
}

export interface LibraryHitRef {
  id: string;
  title: string;
  category: NobelCategory;
  sourceLevel: SourceLevel;
  sourceUrl?: string;
}

export interface LibrarySavedRef {
  id: string;
  title: string;
  category: NobelCategory;
  action: "created" | "updated" | "proposed";
}

export interface MajorityReport {
  summary: string;
  keyFacts: KeyFact[];
  keyConclusions: KeyConclusion[];
  sources: SourceRef[];
  unverifiedBoundaries: string[];
  majorityOpinion: string;
  acceptedItems: string[];
  vetoItems: string[];
  libraryHits?: LibraryHitRef[];
  librarySaved?: LibrarySavedRef[];
  grounds?: Ground[];
}

export interface LibraryEntry {
  id: string;
  title: string;
  category: NobelCategory;
  tags: string[];
  summary: string;
  body: string;
  sourceLevel: SourceLevel;
  sourceUrl?: string;
  verificationStatus: LibraryVerificationStatus;
  sourceIssueId?: string;
  sourceNode?: string;
  createdAt: string;
  updatedAt: string;
  authorityTier?: 0 | 1 | 2 | 3 | 4;
  scope?: string;
  speciality?: "general" | "special";
  issuer?: string;
  status?: "active" | "superseded" | "overridden_by_higher" | "retracted";
  flag?: "none" | "disputed" | "negative" | "risk" | "proposed";
  rank?: "preferred" | "normal" | "deprecated" | "superseded";
  currentRevisionId?: string;
  humanLocked?: boolean;
  claimKey?: string;
}

export interface LibraryAccess {
  permission: LibraryPermission;
  categories: NobelCategory[];
}

export interface TenthManChallenge {
  id: string;
  target: string;
  argument: string;
  severity: "fatal" | "major" | "minor";
}

export interface TenthManVetoChallenge {
  id: string;
  vetoItem: string;
  missedCompromise: string;
}

export interface TenthManReport {
  challengesToConsensus: TenthManChallenge[];
  challengesToVetoes: TenthManVetoChallenge[];
  overallDissent: string;
  grounds?: Ground[];
}

export interface CouncilResponse {
  challengeId: string;
  decision: "adopt" | "reject";
  reason: string;
}

export interface AcceptanceCriterion {
  id: string;
  metric: string;
  threshold: string;
}

export interface Assignee {
  owner: string;
  task: string;
}

export interface Resolution {
  conclusion: string;
  doList: string[];
  dontList: string[];
  unverifiedBoundaries: string[];
  acceptanceCriteria: AcceptanceCriterion[];
  assignees: Assignee[];
  quantitativeNotes: string;
  citedLibraryIds?: string[];
  grounds?: Ground[];
}

export interface DeliveryEvidence {
  summary: string;
  evidencePaths: string[];
  deliveredAt: string;
}

export interface InquiryCheck {
  id: string;
  target: string;
  passed: boolean;
  evidencePath: string;
  notes: string;
}

export interface TenthManRiskCheck {
  challengeId: string;
  response: string;
  stillPresent: boolean;
}

export interface InquiryReport {
  evidencePaths: string[];
  criteriaChecks: InquiryCheck[];
  tenthManRiskChecks: TenthManRiskCheck[];
  verdict: "pass" | "fail";
  notes: string;
  grounds?: Ground[];
}

export interface RoleAcl {
  role: RoleId;
  readableArtifacts: ArtifactKind[];
  allowedTools: ToolId[];
  libraryPermission: LibraryPermission;
  libraryCategories: NobelCategory[];
}

export interface RoleModelConfig {
  role: RoleId;
  provider: ProviderKind;
  model: string;
  enableNativeSearch: boolean;
}

export interface ProviderSettings {
  openaiApiKey?: string;
  anthropicApiKey?: string;
  googleApiKey?: string;
  openrouterApiKey?: string;
  openrouterBaseUrl?: string;
  litellmApiKey?: string;
  litellmBaseUrl?: string;
  compatibleApiKey?: string;
  compatibleBaseUrl?: string;
  defaultProvider: ProviderKind;
  locale?: "en" | "zh-CN";
  autoTriggerCouncilOnMarkdownEdit?: boolean;
}

export interface TokenUsage {
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
}

export interface GateResult {
  gate: GateId;
  verdict: GateVerdict;
  reasons: string[];
  details?: Record<string, unknown>;
}

export interface SearchHit {
  title: string;
  url: string;
  snippet: string;
  publisher?: string;
}

export interface SearchProvider {
  id: string;
  search(query: string, opts?: { maxResults?: number }): Promise<SearchHit[]>;
}

export const ROLE_LABELS: Record<RoleId, string> = {
  proposal: "Proposal Officer",
  research: "Research Officer",
  tenth_man: "Tenth Man",
  prototype: "Prototype Officer",
  inquiry: "Inquiry Officer",
};

export const ROLE_SUBTITLES: Record<RoleId, string> = {
  proposal: "Overall design · issue card",
  research: "Evidence · L1–L4 sources",
  tenth_man: "Independent reverse verification",
  prototype: "Qualitative to quantitative · resolution",
  inquiry: "Negative feedback · close",
};

export const ROLE_LABELS_ZH: Record<RoleId, string> = {
  proposal: "提案官",
  research: "调研官",
  tenth_man: "第十人",
  prototype: "推演验证官",
  inquiry: "议会问询官",
};

export const ROLE_SUBTITLES_ZH: Record<RoleId, string> = {
  proposal: "总体设计 · 议题卡",
  research: "取证 · L1–L4 信源",
  tenth_man: "独立反向验证",
  prototype: "定性到定量 · 决议",
  inquiry: "负反馈闭环 · 结案",
};

export const GATE_BY_ROLE: Record<RoleId, GateId> = {
  proposal: "initiation",
  research: "evidence",
  tenth_man: "tenth_man",
  prototype: "resolution",
  inquiry: "inquiry",
};

export const GATE_LABELS: Record<GateId, string> = {
  initiation: "Initiation gate",
  evidence: "Evidence gate",
  tenth_man: "Tenth Man gate",
  resolution: "Resolution gate",
  inquiry: "Inquiry gate",
  grounds: "Grounds gate",
};

export const GATE_LABELS_ZH: Record<GateId, string> = {
  initiation: "立项门",
  evidence: "证据门",
  tenth_man: "第十人门",
  resolution: "决议门",
  inquiry: "问询门",
  grounds: "依据门",
};
