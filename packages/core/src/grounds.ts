import { normalizeLocale, type Locale } from "./locale";
import type { GateResult, Ground, LibraryEntry } from "./types";
import type { LibraryCatalog } from "./library-governance";

const PLACEHOLDERS = new Set([
  "",
  "tbd",
  "todo",
  "n/a",
  "na",
  "none",
  "placeholder",
  "unknown",
  "待补充",
  "无",
]);

export interface GroundsLibraryView {
  works: Array<Pick<LibraryEntry, "id" | "status" | "flag" | "currentRevisionId">>;
  revisionIds: Set<string>;
}

export function libraryViewFromCatalog(catalog: LibraryCatalog): GroundsLibraryView {
  return {
    works: catalog.listCurrent({ includeRetracted: true }).map((item) => ({
      id: item.id,
      status: item.status,
      flag: item.flag,
      currentRevisionId: item.currentRevisionId,
    })),
    revisionIds: new Set(catalog.revisions.keys()),
  };
}

function isPlaceholder(value: string | undefined): boolean {
  return PLACEHOLDERS.has((value ?? "").trim().toLowerCase());
}

export function validateGround(
  ground: Ground,
  library: GroundsLibraryView,
  locale: Locale | string = "en",
): string[] {
  const zh = normalizeLocale(locale) === "zh-CN";
  const reasons: string[] = [];
  if (!ground?.id || isPlaceholder(ground.note)) {
    reasons.push(
      zh
        ? `依据 ${ground?.id || "未编号"} 缺少有效说明`
        : `Ground ${ground?.id || "unnumbered"} is missing a concrete note`,
    );
  }
  if (ground.kind === "library") {
    if (!ground.workId) {
      reasons.push(zh ? `依据 ${ground.id} 缺少资料库 workId` : `Ground ${ground.id} is missing a library workId`);
    } else if (!library.works.some((item) => item.id === ground.workId)) {
      reasons.push(
        zh
          ? `依据 ${ground.id} 引用了不存在的资料库条目 ${ground.workId}`
          : `Ground ${ground.id} references a non-existent library work ${ground.workId}`,
      );
    }
    if (ground.revisionId && !library.revisionIds.has(ground.revisionId)) {
      reasons.push(
        zh
          ? `依据 ${ground.id} 引用了不存在的版本 ${ground.revisionId}`
          : `Ground ${ground.id} references a non-existent revision ${ground.revisionId}`,
      );
    }
  } else if (ground.kind === "source") {
    if (!ground.url || isPlaceholder(ground.url) || !/^https?:\/\//.test(ground.url)) {
      reasons.push(zh ? `依据 ${ground.id} 缺少可核验出处 URL` : `Ground ${ground.id} is missing a verifiable source URL`);
    }
    if (!ground.sourceLevel || !["L1", "L2", "L3", "L4"].includes(ground.sourceLevel)) {
      reasons.push(zh ? `依据 ${ground.id} 缺少 L1–L4 信源等级` : `Ground ${ground.id} is missing an L1–L4 source level`);
    }
  } else if (ground.kind === "artifact") {
    if (!ground.artifactPath || isPlaceholder(ground.artifactPath) || ground.artifactPath.trim().length < 3) {
      reasons.push(
        zh
          ? `依据 ${ground.id} 缺少具体核验产物路径`
          : `Ground ${ground.id} is missing a concrete verification artifact path`,
      );
    }
  } else {
    reasons.push(zh ? `依据 ${ground?.id || "未编号"} 类型无效` : `Ground ${ground?.id || "unnumbered"} has an invalid kind`);
  }
  return reasons;
}

export function evaluateGroundsGate(
  grounds: Ground[] | undefined,
  library: GroundsLibraryView,
  locale: Locale | string = "en",
  stage = "output",
): GateResult {
  const zh = normalizeLocale(locale) === "zh-CN";
  if (!grounds || grounds.length === 0) {
    return {
      gate: "grounds",
      verdict: "fail",
      reasons: [
        zh
          ? `${stage} 缺少可核验依据，不准通过`
          : `${stage} has no verifiable grounds and cannot pass`,
      ],
    };
  }
  const reasons = grounds.flatMap((ground) => validateGround(ground, library, locale));
  const validCount = grounds.filter((ground) => validateGround(ground, library, locale).length === 0).length;
  if (validCount === 0) {
    reasons.unshift(
      zh ? `${stage} 没有任何有效依据` : `${stage} has no valid supporting ground`,
    );
  }
  return reasons.length
    ? { gate: "grounds", verdict: "fail", reasons }
    : { gate: "grounds", verdict: "pass", reasons: [] };
}
