import { z } from "zod";

export const sourceLevelSchema = z.enum(["L1", "L2", "L3", "L4"]);

export const groundSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["library", "source", "artifact"]),
  workId: z.string().optional(),
  revisionId: z.string().optional(),
  url: z.string().optional(),
  sourceLevel: sourceLevelSchema.optional(),
  artifactPath: z.string().optional(),
  note: z.string(),
});

export const groundsSchema = z.array(groundSchema).min(1);

export const sourceRefSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  url: z.string().optional(),
  level: sourceLevelSchema,
  publisher: z.string().min(1),
  excerpt: z.string().optional(),
});

export const hypothesisSchema = z.object({
  id: z.string().min(1),
  statement: z.string().min(1),
  falsifyIf: z.string().min(1),
});

export const issueCardSchema = z.object({
  title: z.string().min(1),
  goal: z.string().min(1),
  scopeBoundary: z.string(),
  outOfScope: z.array(z.string()),
  enterpriseAlignment: z.string(),
  hypotheses: z.array(hypothesisSchema),
  rawDemand: z.string(),
  grounds: z.array(groundSchema).min(1),
});

export const researchDraftSchema = z.object({
  internalNotes: z.string(),
  workingHypotheses: z.array(z.string()),
  rawSearchLog: z.array(z.string()),
  discardedLeads: z.array(z.string()),
});

export const keyFactSchema = z.object({
  id: z.string().min(1),
  statement: z.string().min(1),
  sourceIds: z.array(z.string()),
  independentPublishers: z.array(z.string()),
  status: z.enum(["verified", "pending_verification"]),
});

export const keyConclusionSchema = z.object({
  id: z.string().min(1),
  statement: z.string().min(1),
  sourceIds: z.array(z.string()),
  highestSourceLevel: sourceLevelSchema,
  pendingVerification: z.boolean(),
});

export const majorityReportSchema = z.object({
  summary: z.string().min(1),
  keyFacts: z.array(keyFactSchema),
  keyConclusions: z.array(keyConclusionSchema),
  sources: z.array(sourceRefSchema),
  unverifiedBoundaries: z.array(z.string()),
  majorityOpinion: z.string().min(1),
  acceptedItems: z.array(z.string()),
  vetoItems: z.array(z.string()),
  libraryHits: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        category: z.enum([
          "physics",
          "chemistry",
          "physiology_medicine",
          "literature",
          "peace",
          "economics",
        ]),
        sourceLevel: sourceLevelSchema,
        sourceUrl: z.string().optional(),
      }),
    )
    .optional(),
  librarySaved: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        category: z.enum([
          "physics",
          "chemistry",
          "physiology_medicine",
          "literature",
          "peace",
          "economics",
        ]),
        action: z.enum(["created", "updated", "proposed"]),
      }),
    )
    .optional(),
  grounds: z.array(groundSchema).min(1),
});

export const tenthManReportSchema = z.object({
  challengesToConsensus: z.array(
    z.object({
      id: z.string().min(1),
      target: z.string().min(1),
      argument: z.string().min(1),
      severity: z.enum(["fatal", "major", "minor"]),
    }),
  ),
  challengesToVetoes: z.array(
    z.object({
      id: z.string().min(1),
      vetoItem: z.string().min(1),
      missedCompromise: z.string().min(1),
    }),
  ),
  overallDissent: z.string().min(1),
  grounds: z.array(groundSchema).min(1),
});

export const councilResponsesSchema = z.array(
  z.object({
    challengeId: z.string().min(1),
    decision: z.enum(["adopt", "reject"]),
    reason: z.string(),
  }),
);

export const resolutionSchema = z.object({
  conclusion: z.string(),
  doList: z.array(z.string()),
  dontList: z.array(z.string()),
  unverifiedBoundaries: z.array(z.string()),
  acceptanceCriteria: z.array(
    z.object({
      id: z.string().min(1),
      metric: z.string(),
      threshold: z.string(),
    }),
  ),
  assignees: z.array(
    z.object({
      owner: z.string(),
      task: z.string(),
    }),
  ),
  quantitativeNotes: z.string(),
  citedLibraryIds: z.array(z.string()).optional(),
  grounds: z.array(groundSchema).min(1),
});

export const deliveryEvidenceSchema = z.object({
  summary: z.string(),
  evidencePaths: z.array(z.string()),
  deliveredAt: z.string(),
});

export const inquiryReportSchema = z.object({
  evidencePaths: z.array(z.string()),
  criteriaChecks: z.array(
    z.object({
      id: z.string().min(1),
      target: z.string(),
      passed: z.boolean(),
      evidencePath: z.string(),
      notes: z.string(),
    }),
  ),
  tenthManRiskChecks: z.array(
    z.object({
      challengeId: z.string().min(1),
      response: z.string(),
      stillPresent: z.boolean(),
    }),
  ),
  verdict: z.enum(["pass", "fail"]),
  notes: z.string(),
  grounds: z.array(groundSchema).min(1),
});

export const roleAclSchema = z.object({
  role: z.enum(["proposal", "research", "tenth_man", "prototype", "inquiry"]),
  readableArtifacts: z.array(
    z.enum([
      "raw_demand",
      "issue_card",
      "research_draft",
      "majority_report",
      "tenth_man_report",
      "council_responses",
      "resolution",
      "delivery_evidence",
      "inquiry_report",
    ]),
  ),
  allowedTools: z.array(
    z.enum(["web_search", "native_search", "calculator", "read_evidence"]),
  ),
  libraryPermission: z.enum(["none", "read", "write"]).optional(),
  libraryCategories: z
    .array(
      z.enum([
        "physics",
        "chemistry",
        "physiology_medicine",
        "literature",
        "peace",
        "economics",
      ]),
    )
    .optional(),
});
