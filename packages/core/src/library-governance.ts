import type {
  LibraryEntry,
  NobelCategory,
  Resolution,
  SourceLevel,
} from "./types";

export type AuthorityTier = 0 | 1 | 2 | 3 | 4;
export type Speciality = "general" | "special";
export type WorkStatus =
  | "active"
  | "superseded"
  | "overridden_by_higher"
  | "retracted";
export type SignalFlag = "none" | "disputed" | "negative" | "risk" | "proposed";
export type RevisionRank = "preferred" | "normal" | "deprecated" | "superseded";
export type RevisionState = "accepted" | "proposed" | "rejected";
export type ActorType = "human" | "agent" | "system";
export type ConflictType =
  | "hierarchy"
  | "temporal"
  | "speciality"
  | "peer_sources"
  | "human_vs_agent";
export type ConflictRule =
  | "lex_superior"
  | "lex_posterior"
  | "lex_specialis"
  | "none";
export type ConflictStatus = "open" | "resolved" | "dismissed";
export type LedgerAction =
  | "create"
  | "revise"
  | "propose"
  | "accept_proposal"
  | "reject_proposal"
  | "supersede"
  | "retract"
  | "flag"
  | "resolve_conflict"
  | "tier_change"
  | "markdown_sync";
export type TaskChangeKind =
  | "created"
  | "updated"
  | "proposed"
  | "conflict_opened"
  | "hit"
  | "retracted";

export interface LibraryWork {
  workId: string;
  title: string;
  category: NobelCategory;
  authorityTier: AuthorityTier;
  tierConfirmedBy?: string;
  issuer?: string;
  scope: string;
  speciality: Speciality;
  sourceLevel: SourceLevel;
  sourceUrl?: string;
  currentRevisionId: string;
  status: WorkStatus;
  flag: SignalFlag;
  humanLocked: boolean;
  claimKey?: string;
  tags: string[];
  createdAt: string;
}

export interface LibraryRevision {
  revisionId: string;
  workId: string;
  revisionNo: number;
  parentRevisionId?: string;
  title: string;
  summary: string;
  body: string;
  tags: string[];
  contentHash: string;
  rank: RevisionRank;
  revisionState: RevisionState;
  actorType: ActorType;
  actorId: string;
  issueId?: string;
  nodeId?: string;
  runId?: string;
  reason: string;
  validFrom?: string;
  validTo?: string;
  recordedAt: string;
  supersededAt?: string;
  diffPatch: string;
}

export interface ChangeLedgerEntry {
  seq: number;
  at: string;
  action: LedgerAction;
  workId?: string;
  revisionId?: string;
  conflictId?: string;
  actorType: ActorType;
  actorId: string;
  issueId?: string;
  nodeId?: string;
  reason: string;
  beforeHash?: string;
  afterHash?: string;
  prevEntryHash: string;
  entryHash: string;
}

export interface TaskLibraryChange {
  issueId: string;
  runId: string;
  nodeId: string;
  workId: string;
  revisionId?: string;
  changeKind: TaskChangeKind;
  conflictId?: string;
  at: string;
}

export interface LibraryRelation {
  fromWorkId: string;
  toWorkId: string;
  relation: "cites" | "supports" | "updates" | "supersedes" | "contradicts" | "depends_on";
  createdByIssue?: string;
  at: string;
}

export interface LibraryConflict {
  conflictId: string;
  workA: string;
  revisionA: string;
  workB: string;
  revisionB: string;
  conflictType: ConflictType;
  ruleApplied: ConflictRule;
  detectedBy: string;
  detectedIssueId?: string;
  detectedAt: string;
  status: ConflictStatus;
  resolution?: string;
  resolvedBy?: string;
  resolvedReason?: string;
  resolvedAt?: string;
  tenthManSuggestion?: string;
  evidence: string;
}

export interface GovernanceSnapshot {
  works: LibraryWork[];
  revisions: LibraryRevision[];
  ledger: ChangeLedgerEntry[];
  taskChanges: TaskLibraryChange[];
  relations: LibraryRelation[];
  conflicts: LibraryConflict[];
}

export interface WriteActor {
  actorType: ActorType;
  actorId: string;
  issueId?: string;
  nodeId?: string;
  runId?: string;
  reason: string;
}

export interface WriteInput extends WriteActor {
  workId?: string;
  title: string;
  category: NobelCategory;
  tags?: string[];
  summary: string;
  body: string;
  sourceLevel?: SourceLevel;
  sourceUrl?: string;
  authorityTier?: AuthorityTier;
  tierConfirmedBy?: string;
  issuer?: string;
  scope?: string;
  speciality?: Speciality;
  claimKey?: string;
  validFrom?: string;
  validTo?: string;
  revisionId?: string;
}

export interface WriteResult {
  work: LibraryWork;
  revision: LibraryRevision;
  created: boolean;
  proposed: boolean;
  conflicts: LibraryConflict[];
}

export function contentHash(title: string, summary: string, body: string, tags: string[]): string {
  const payload = `${title}\n${summary}\n${body}\n${tags.join(",")}`;
  return new Bun.CryptoHasher("sha256").update(payload).digest("hex");
}

function ledgerHash(prev: string, entry: Omit<ChangeLedgerEntry, "prevEntryHash" | "entryHash" | "seq">): string {
  return new Bun.CryptoHasher("sha256")
    .update(`${prev}|${JSON.stringify(entry)}`)
    .digest("hex");
}

export function diffPatch(before: LibraryRevision | undefined, after: { title: string; summary: string; body: string }): string {
  if (!before) return `+ ${after.title}`;
  const lines: string[] = [];
  if (before.title !== after.title) lines.push(`- title: ${before.title}\n+ title: ${after.title}`);
  if (before.summary !== after.summary) lines.push(`- summary: ${before.summary}\n+ summary: ${after.summary}`);
  if (before.body !== after.body) lines.push(`- body: ${before.body}\n+ body: ${after.body}`);
  return lines.join("\n") || "(no textual change)";
}

export function defaultTierForLevel(level: SourceLevel): AuthorityTier {
  if (level === "L1") return 2;
  if (level === "L2") return 2;
  if (level === "L3") return 3;
  return 4;
}

export function projectEntry(work: LibraryWork, revision: LibraryRevision): LibraryEntry {
  return {
    id: work.workId,
    title: revision.title,
    category: work.category,
    tags: revision.tags,
    summary: revision.summary,
    body: revision.body,
    sourceLevel: work.sourceLevel,
    sourceUrl: work.sourceUrl,
    verificationStatus: "cross_checked",
    sourceIssueId: revision.issueId,
    sourceNode: revision.nodeId ?? (revision.actorType === "human" ? "manual" : revision.actorId),
    createdAt: work.createdAt,
    updatedAt: revision.recordedAt,
    authorityTier: work.authorityTier,
    scope: work.scope,
    speciality: work.speciality,
    issuer: work.issuer,
    status: work.status,
    flag: work.flag,
    rank: revision.rank,
    currentRevisionId: work.currentRevisionId,
    humanLocked: work.humanLocked,
    claimKey: work.claimKey,
  };
}

export class LibraryCatalog {
  works = new Map<string, LibraryWork>();
  revisions = new Map<string, LibraryRevision>();
  ledger: ChangeLedgerEntry[] = [];
  taskChanges: TaskLibraryChange[] = [];
  relations: LibraryRelation[] = [];
  conflicts: LibraryConflict[] = [];

  snapshot(): GovernanceSnapshot {
    return {
      works: [...this.works.values()],
      revisions: [...this.revisions.values()],
      ledger: [...this.ledger],
      taskChanges: [...this.taskChanges],
      relations: [...this.relations],
      conflicts: [...this.conflicts],
    };
  }

  load(snapshot: GovernanceSnapshot) {
    this.works = new Map(snapshot.works.map((item) => [item.workId, item]));
    this.revisions = new Map(snapshot.revisions.map((item) => [item.revisionId, item]));
    this.ledger = [...snapshot.ledger];
    this.taskChanges = [...snapshot.taskChanges];
    this.relations = [...snapshot.relations];
    this.conflicts = [...snapshot.conflicts];
  }

  currentRevision(workId: string): LibraryRevision | undefined {
    const work = this.works.get(workId);
    return work ? this.revisions.get(work.currentRevisionId) : undefined;
  }

  listCurrent(filter?: { category?: NobelCategory; q?: string; includeRetracted?: boolean }): LibraryEntry[] {
    let entries = [...this.works.values()]
      .filter((work) => filter?.includeRetracted || work.status !== "retracted")
      .map((work) => {
        const revision = this.revisions.get(work.currentRevisionId);
        return revision ? projectEntry(work, revision) : null;
      })
      .filter((item): item is LibraryEntry => Boolean(item));
    if (filter?.category) entries = entries.filter((item) => item.category === filter.category);
    if (filter?.q) {
      const q = filter.q.toLowerCase();
      entries = entries.filter((item) =>
        `${item.title} ${item.summary} ${item.body} ${item.tags.join(" ")}`.toLowerCase().includes(q),
      );
    }
    return entries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  history(workId: string): LibraryRevision[] {
    return [...this.revisions.values()]
      .filter((item) => item.workId === workId)
      .sort((a, b) => a.revisionNo - b.revisionNo);
  }

  write(input: WriteInput): WriteResult {
    const now = new Date().toISOString();
    const tags = input.tags ?? [input.category];
    const hash = contentHash(input.title, input.summary, input.body, tags);
    const existing = this.findWork(input);
    if (!existing) {
      return this.createWork(input, tags, hash, now);
    }

    const current = this.revisions.get(existing.currentRevisionId);
    if (current && current.contentHash === hash) {
      this.recordTask(input, existing.workId, current.revisionId, "hit");
      return { work: existing, revision: current, created: false, proposed: false, conflicts: [] };
    }

    const humanLocked = existing.humanLocked || current?.actorType === "human";
    if (input.actorType === "agent" && humanLocked) {
      const proposed = this.appendRevision(existing, input, tags, hash, now, "proposed", current);
      existing.flag = "proposed";
      this.works.set(existing.workId, existing);
      const conflict = this.openConflict({
        workA: existing.workId,
        revisionA: current?.revisionId ?? proposed.revisionId,
        workB: existing.workId,
        revisionB: proposed.revisionId,
        conflictType: "human_vs_agent",
        ruleApplied: "none",
        detectedBy: input.actorId,
        detectedIssueId: input.issueId,
        evidence: `Human revision ${current?.revisionId} locked; agent proposal ${proposed.revisionId} was not applied.`,
      });
      this.appendLedger({
        action: "propose",
        workId: existing.workId,
        revisionId: proposed.revisionId,
        conflictId: conflict.conflictId,
        actorType: input.actorType,
        actorId: input.actorId,
        issueId: input.issueId,
        nodeId: input.nodeId,
        reason: input.reason,
        beforeHash: current?.contentHash,
        afterHash: hash,
      });
      this.recordTask(input, existing.workId, proposed.revisionId, "proposed", conflict.conflictId);
      this.recordTask(input, existing.workId, proposed.revisionId, "conflict_opened", conflict.conflictId);
      return { work: existing, revision: proposed, created: false, proposed: true, conflicts: [conflict] };
    }

    const next = this.appendRevision(existing, input, tags, hash, now, "accepted", current);
    if (current) {
      current.supersededAt = now;
      current.rank = "superseded";
      this.revisions.set(current.revisionId, current);
    }
    existing.title = input.title;
    existing.currentRevisionId = next.revisionId;
    existing.humanLocked = input.actorType === "human" ? true : existing.humanLocked;
    existing.sourceLevel = input.sourceLevel ?? existing.sourceLevel;
    existing.sourceUrl = input.sourceUrl ?? existing.sourceUrl;
    existing.tags = tags;
    if (input.authorityTier !== undefined) existing.authorityTier = input.authorityTier;
    if (input.scope !== undefined) existing.scope = input.scope;
    if (input.speciality !== undefined) existing.speciality = input.speciality;
    if (input.issuer !== undefined) existing.issuer = input.issuer;
    if (input.claimKey !== undefined) existing.claimKey = input.claimKey;
    this.works.set(existing.workId, existing);
    this.appendLedger({
      action: input.reason === "markdown_sync" ? "markdown_sync" : "revise",
      workId: existing.workId,
      revisionId: next.revisionId,
      actorType: input.actorType,
      actorId: input.actorId,
      issueId: input.issueId,
      nodeId: input.nodeId,
      reason: input.reason,
      beforeHash: current?.contentHash,
      afterHash: hash,
    });
    this.recordTask(input, existing.workId, next.revisionId, "updated");
    const conflicts = this.detectConflicts(existing, next, input);
    this.refreshFlags();
    return {
      work: this.works.get(existing.workId)!,
      revision: next,
      created: false,
      proposed: false,
      conflicts,
    };
  }

  retract(workId: string, actor: WriteActor): LibraryWork {
    const work = this.works.get(workId);
    if (!work) throw new Error(`Library work not found: ${workId}`);
    work.status = "retracted";
    work.flag = "negative";
    const current = this.revisions.get(work.currentRevisionId);
    if (current) {
      current.validTo = new Date().toISOString();
      current.rank = "deprecated";
      this.revisions.set(current.revisionId, current);
    }
    this.works.set(workId, work);
    this.appendLedger({
      action: "retract",
      workId,
      revisionId: work.currentRevisionId,
      actorType: actor.actorType,
      actorId: actor.actorId,
      issueId: actor.issueId,
      nodeId: actor.nodeId,
      reason: actor.reason,
      beforeHash: current?.contentHash,
      afterHash: current?.contentHash,
    });
    this.recordTask(actor, workId, work.currentRevisionId, "retracted");
    this.refreshFlags();
    return work;
  }

  suggestConflict(conflictId: string, suggestion: string, actorId = "tenth_man") {
    const conflict = this.conflicts.find((item) => item.conflictId === conflictId);
    if (!conflict) throw new Error(`Conflict not found: ${conflictId}`);
    conflict.tenthManSuggestion = suggestion;
    this.appendLedger({
      action: "flag",
      conflictId,
      workId: conflict.workA,
      actorType: "agent",
      actorId,
      reason: suggestion,
    });
    return conflict;
  }

  resolveConflict(
    conflictId: string,
    input: {
      resolution: string;
      resolvedBy: string;
      reason: string;
      acceptProposal?: boolean;
    },
  ) {
    const conflict = this.conflicts.find((item) => item.conflictId === conflictId);
    if (!conflict) throw new Error(`Conflict not found: ${conflictId}`);
    conflict.status = "resolved";
    conflict.resolution = input.resolution;
    conflict.resolvedBy = input.resolvedBy;
    conflict.resolvedReason = input.reason;
    conflict.resolvedAt = new Date().toISOString();

    if (conflict.conflictType === "human_vs_agent") {
      const proposal = this.revisions.get(conflict.revisionB);
      const work = this.works.get(conflict.workA);
      if (proposal && work) {
        if (input.acceptProposal) {
          const previous = this.revisions.get(work.currentRevisionId);
          if (previous) {
            previous.supersededAt = conflict.resolvedAt;
            previous.rank = "superseded";
          }
          proposal.revisionState = "accepted";
          proposal.rank = "preferred";
          work.currentRevisionId = proposal.revisionId;
          work.title = proposal.title;
          work.humanLocked = true;
          work.flag = "none";
          this.revisions.set(proposal.revisionId, proposal);
          this.works.set(work.workId, work);
          this.appendLedger({
            action: "accept_proposal",
            workId: work.workId,
            revisionId: proposal.revisionId,
            conflictId,
            actorType: "human",
            actorId: input.resolvedBy,
            reason: input.reason,
          });
        } else {
          proposal.revisionState = "rejected";
          this.revisions.set(proposal.revisionId, proposal);
          this.appendLedger({
            action: "reject_proposal",
            workId: work.workId,
            revisionId: proposal.revisionId,
            conflictId,
            actorType: "human",
            actorId: input.resolvedBy,
            reason: input.reason,
          });
        }
      }
    }

    this.appendLedger({
      action: "resolve_conflict",
      conflictId,
      workId: conflict.workA,
      actorType: "human",
      actorId: input.resolvedBy,
      reason: input.reason,
    });
    this.refreshFlags();
    return conflict;
  }

  addRelation(relation: LibraryRelation) {
    this.relations.push(relation);
    this.refreshFlags();
  }

  citedWorkIds(resolution: Resolution, entries: LibraryEntry[]): string[] {
    const blob = [
      resolution.conclusion,
      ...resolution.doList,
      ...resolution.dontList,
      resolution.quantitativeNotes,
      ...(resolution.citedLibraryIds ?? []),
    ].join("\n");
    const ids = new Set(resolution.citedLibraryIds ?? []);
    for (const entry of entries) {
      if (blob.includes(entry.id) || blob.includes(entry.title)) ids.add(entry.id);
    }
    return [...ids];
  }

  resolutionFlagViolations(resolution: Resolution): string[] {
    const entries = this.listCurrent({ includeRetracted: true });
    const cited = this.citedWorkIds(resolution, entries);
    const reasons: string[] = [];
    for (const id of cited) {
      const work = this.works.get(id);
      if (!work) continue;
      if (work.flag === "negative" || work.status !== "active") {
        reasons.push(`Resolution cites red-flagged library work ${id}`);
      }
      if (work.flag === "disputed") {
        reasons.push(`Resolution cites unresolved yellow-flag library work ${id}`);
      }
    }
    return reasons;
  }

  taskManifest(issueId: string): TaskLibraryChange[] {
    return this.taskChanges.filter((item) => item.issueId === issueId);
  }

  private findWork(input: WriteInput): LibraryWork | undefined {
    if (input.workId && this.works.has(input.workId)) return this.works.get(input.workId);
    return [...this.works.values()].find((work) => {
      if (work.status === "retracted") return false;
      if (work.category !== input.category) return false;
      if (input.sourceUrl && work.sourceUrl && work.sourceUrl === input.sourceUrl) return true;
      return work.title.trim().toLowerCase() === input.title.trim().toLowerCase();
    });
  }

  private createWork(input: WriteInput, tags: string[], hash: string, now: string): WriteResult {
    const workId = input.workId || crypto.randomUUID();
    const revisionId = input.revisionId || crypto.randomUUID();
    const revision: LibraryRevision = {
      revisionId,
      workId,
      revisionNo: 1,
      title: input.title,
      summary: input.summary,
      body: input.body,
      tags,
      contentHash: hash,
      rank: "normal",
      revisionState: "accepted",
      actorType: input.actorType,
      actorId: input.actorId,
      issueId: input.issueId,
      nodeId: input.nodeId,
      runId: input.runId,
      reason: input.reason,
      validFrom: input.validFrom ?? now,
      validTo: input.validTo,
      recordedAt: now,
      diffPatch: diffPatch(undefined, input),
    };
    const work: LibraryWork = {
      workId,
      title: input.title,
      category: input.category,
      authorityTier: input.authorityTier ?? defaultTierForLevel(input.sourceLevel ?? "L3"),
      tierConfirmedBy: input.tierConfirmedBy,
      issuer: input.issuer,
      scope: input.scope ?? "",
      speciality: input.speciality ?? "general",
      sourceLevel: input.sourceLevel ?? "L3",
      sourceUrl: input.sourceUrl,
      currentRevisionId: revisionId,
      status: "active",
      flag: "none",
      humanLocked: input.actorType === "human",
      claimKey: input.claimKey,
      tags,
      createdAt: now,
    };
    this.works.set(workId, work);
    this.revisions.set(revisionId, revision);
    this.appendLedger({
      action: "create",
      workId,
      revisionId,
      actorType: input.actorType,
      actorId: input.actorId,
      issueId: input.issueId,
      nodeId: input.nodeId,
      reason: input.reason,
      afterHash: hash,
    });
    this.recordTask(input, workId, revisionId, "created");
    const conflicts = this.detectConflicts(work, revision, input);
    this.refreshFlags();
    return { work: this.works.get(workId)!, revision, created: true, proposed: false, conflicts };
  }

  private appendRevision(
    work: LibraryWork,
    input: WriteInput,
    tags: string[],
    hash: string,
    now: string,
    state: RevisionState,
    parent?: LibraryRevision,
  ): LibraryRevision {
    const revisionNo =
      Math.max(0, ...this.history(work.workId).map((item) => item.revisionNo)) + 1;
    const revision: LibraryRevision = {
      revisionId: crypto.randomUUID(),
      workId: work.workId,
      revisionNo,
      parentRevisionId: parent?.revisionId,
      title: input.title,
      summary: input.summary,
      body: input.body,
      tags,
      contentHash: hash,
      rank: state === "proposed" ? "normal" : "preferred",
      revisionState: state,
      actorType: input.actorType,
      actorId: input.actorId,
      issueId: input.issueId,
      nodeId: input.nodeId,
      runId: input.runId,
      reason: input.reason,
      validFrom: input.validFrom ?? now,
      validTo: input.validTo,
      recordedAt: now,
      diffPatch: diffPatch(parent, input),
    };
    this.revisions.set(revision.revisionId, revision);
    return revision;
  }

  private detectConflicts(work: LibraryWork, revision: LibraryRevision, input: WriteInput): LibraryConflict[] {
    const opened: LibraryConflict[] = [];
    if (!work.claimKey) return opened;
    for (const other of this.works.values()) {
      if (other.workId === work.workId || other.status === "retracted") continue;
      if (other.claimKey !== work.claimKey) continue;
      const otherRev = this.revisions.get(other.currentRevisionId);
      if (!otherRev || otherRev.contentHash === revision.contentHash) continue;

      if (work.authorityTier !== other.authorityTier) {
        const higher = work.authorityTier < other.authorityTier ? work : other;
        const lower = higher.workId === work.workId ? other : work;
        lower.status = "overridden_by_higher";
        lower.flag = "negative";
        this.works.set(lower.workId, lower);
        opened.push(
          this.openConflict({
            workA: higher.workId,
            revisionA: higher.currentRevisionId,
            workB: lower.workId,
            revisionB: lower.currentRevisionId,
            conflictType: "hierarchy",
            ruleApplied: "lex_superior",
            detectedBy: input.actorId,
            detectedIssueId: input.issueId,
            evidence: `${higher.workId} T${higher.authorityTier} overrides ${lower.workId} T${lower.authorityTier}`,
          }),
        );
        continue;
      }

      const sameIssuer = Boolean(work.issuer && other.issuer && work.issuer === other.issuer);
      if (sameIssuer && work.speciality !== other.speciality) {
        const newer = work.createdAt >= other.createdAt ? work : other;
        const older = newer.workId === work.workId ? other : work;
        if (newer.speciality === "general" && older.speciality === "special") {
          opened.push(
            this.openConflict({
              workA: newer.workId,
              revisionA: newer.currentRevisionId,
              workB: older.workId,
              revisionB: older.currentRevisionId,
              conflictType: "speciality",
              ruleApplied: "none",
              detectedBy: input.actorId,
              detectedIssueId: input.issueId,
              evidence: "New general rule conflicts with older special rule; human adjudication required.",
            }),
          );
        } else {
          opened.push(
            this.openConflict({
              workA: work.speciality === "special" ? work.workId : other.workId,
              revisionA: work.speciality === "special" ? work.currentRevisionId : other.currentRevisionId,
              workB: work.speciality === "special" ? other.workId : work.workId,
              revisionB: work.speciality === "special" ? other.currentRevisionId : work.currentRevisionId,
              conflictType: "speciality",
              ruleApplied: "lex_specialis",
              detectedBy: input.actorId,
              detectedIssueId: input.issueId,
              evidence: "Special rule preferred within its scope.",
            }),
          );
        }
        continue;
      }

      if (sameIssuer && work.scope === other.scope) {
        const newer = work.createdAt >= other.createdAt ? work : other;
        const older = newer.workId === work.workId ? other : work;
        older.status = "superseded";
        older.flag = "negative";
        this.works.set(older.workId, older);
        this.addRelation({
          fromWorkId: newer.workId,
          toWorkId: older.workId,
          relation: "supersedes",
          createdByIssue: input.issueId,
          at: new Date().toISOString(),
        });
        opened.push(
          this.openConflict({
            workA: newer.workId,
            revisionA: newer.currentRevisionId,
            workB: older.workId,
            revisionB: older.currentRevisionId,
            conflictType: "temporal",
            ruleApplied: "lex_posterior",
            detectedBy: input.actorId,
            detectedIssueId: input.issueId,
            evidence: `${newer.workId} is newer than ${older.workId} for the same issuer and scope.`,
          }),
        );
        continue;
      }

      work.flag = "disputed";
      other.flag = "disputed";
      this.works.set(work.workId, work);
      this.works.set(other.workId, other);
      opened.push(
        this.openConflict({
          workA: work.workId,
          revisionA: revision.revisionId,
          workB: other.workId,
          revisionB: other.currentRevisionId,
          conflictType: "peer_sources",
          ruleApplied: "none",
          detectedBy: input.actorId,
          detectedIssueId: input.issueId,
          evidence: `Peer sources disagree on claim ${work.claimKey}.`,
        }),
      );
    }
    for (const conflict of opened) {
      this.recordTask(input, work.workId, revision.revisionId, "conflict_opened", conflict.conflictId);
    }
    return opened;
  }

  private openConflict(
    input: Omit<LibraryConflict, "conflictId" | "detectedAt" | "status">,
  ): LibraryConflict {
    const conflict: LibraryConflict = {
      ...input,
      conflictId: crypto.randomUUID(),
      detectedAt: new Date().toISOString(),
      status: "open",
    };
    this.conflicts.push(conflict);
    this.appendLedger({
      action: "flag",
      conflictId: conflict.conflictId,
      workId: conflict.workA,
      actorType: "system",
      actorId: "library-governance",
      issueId: conflict.detectedIssueId,
      reason: `${conflict.conflictType} conflict opened`,
    });
    return conflict;
  }

  refreshFlags() {
    for (const work of this.works.values()) {
      if (work.status === "retracted" || work.status === "superseded" || work.status === "overridden_by_higher") {
        work.flag = "negative";
        continue;
      }
      const open = this.conflicts.some(
        (conflict) =>
          conflict.status === "open" &&
          (conflict.workA === work.workId || conflict.workB === work.workId),
      );
      const proposed = [...this.revisions.values()].some(
        (revision) => revision.workId === work.workId && revision.revisionState === "proposed",
      );
      const dependsOnBroken = this.relations.some((relation) => {
        if (relation.fromWorkId !== work.workId || relation.relation !== "depends_on") return false;
        const target = this.works.get(relation.toWorkId);
        return Boolean(target && (target.flag === "negative" || target.status !== "active"));
      });
      if (proposed) work.flag = "proposed";
      else if (open) work.flag = "disputed";
      else if (dependsOnBroken) work.flag = "risk";
      else work.flag = "none";
      this.works.set(work.workId, work);
    }
  }

  private recordTask(
    actor: WriteActor,
    workId: string,
    revisionId: string | undefined,
    changeKind: TaskChangeKind,
    conflictId?: string,
  ) {
    if (!actor.issueId) return;
    this.taskChanges.push({
      issueId: actor.issueId,
      runId: actor.runId ?? actor.issueId,
      nodeId: actor.nodeId ?? "manual",
      workId,
      revisionId,
      changeKind,
      conflictId,
      at: new Date().toISOString(),
    });
  }

  private appendLedger(
    entry: Omit<ChangeLedgerEntry, "seq" | "at" | "prevEntryHash" | "entryHash">,
  ) {
    const at = new Date().toISOString();
    const prev = this.ledger.at(-1)?.entryHash ?? "genesis";
    const payload = { ...entry, at };
    const hash = ledgerHash(prev, payload);
    this.ledger.push({
      ...payload,
      seq: this.ledger.length + 1,
      prevEntryHash: prev,
      entryHash: hash,
    });
  }
}

export function parseLibraryMarkdown(markdown: string): {
  workId?: string;
  title: string;
  summary: string;
  body: string;
} {
  const workId = markdown.match(/^workId:\s*(.+)$/m)?.[1]?.trim();
  const title = markdown.match(/^#\s+(.+)$/m)?.[1]?.trim() ?? "Untitled";
  const summary = markdown.match(/## Summary\n([\s\S]*?)(?:\n## |\n*$)/)?.[1]?.trim() ?? "";
  const body = markdown.match(/## Body\n([\s\S]*)$/)?.[1]?.trim() ?? markdown;
  return { workId, title, summary, body };
}

export function renderWorkMarkdown(work: LibraryWork, revision: LibraryRevision): string {
  return [
    "---",
    `workId: ${work.workId}`,
    `revisionId: ${revision.revisionId}`,
    `revisionNo: ${revision.revisionNo}`,
    `category: ${work.category}`,
    `authorityTier: T${work.authorityTier}`,
    `sourceLevel: ${work.sourceLevel}`,
    `status: ${work.status}`,
    `flag: ${work.flag}`,
    `rank: ${revision.rank}`,
    `scope: ${work.scope}`,
    `speciality: ${work.speciality}`,
    "---",
    "",
    `# ${revision.title}`,
    "",
    "## Summary",
    revision.summary,
    "",
    "## Body",
    revision.body,
    "",
  ].join("\n");
}
