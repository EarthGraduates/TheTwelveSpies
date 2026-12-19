import type { GateId, IssueStatus, NodeRunStatus, RoleId } from "./types";
import { ROLE_IDS } from "./types";

export interface WorkflowSnapshot {
  status: IssueStatus;
  currentNode: RoleId;
  nodeStatuses: Record<RoleId, NodeRunStatus>;
}

export function initialNodeStatuses(): Record<RoleId, NodeRunStatus> {
  return {
    proposal: "idle",
    research: "idle",
    tenth_man: "idle",
    prototype: "idle",
    inquiry: "idle",
  };
}

export function createInitialSnapshot(): WorkflowSnapshot {
  return {
    status: "draft",
    currentNode: "proposal",
    nodeStatuses: initialNodeStatuses(),
  };
}

const NEXT_NODE: Record<RoleId, RoleId | "awaiting_delivery" | "closed"> = {
  proposal: "research",
  research: "tenth_man",
  tenth_man: "prototype",
  prototype: "awaiting_delivery",
  inquiry: "closed",
};

const REJECT_TARGET: Record<RoleId, RoleId> = {
  proposal: "proposal",
  research: "proposal",
  tenth_man: "research",
  prototype: "tenth_man",
  inquiry: "prototype",
};

export function canRunNode(snapshot: WorkflowSnapshot, node: RoleId): boolean {
  if (snapshot.status === "closed") return false;
  if (snapshot.status === "running") return false;
  if (node !== snapshot.currentNode) return false;
  if (snapshot.status === "awaiting_council" && node === "tenth_man") return false;
  if (snapshot.status === "awaiting_delivery" && node !== "inquiry") return false;
  return true;
}

export function applyNodeStart(
  snapshot: WorkflowSnapshot,
  node: RoleId,
): WorkflowSnapshot {
  if (!canRunNode(snapshot, node) && snapshot.currentNode === node) {
    // allow rerun from blocked
  }
  if (snapshot.status === "closed") {
    throw new Error("议题已结案，不能再运行节点");
  }
  if (node !== snapshot.currentNode) {
    throw new Error(`当前应运行 ${snapshot.currentNode}，不能跳到 ${node}`);
  }
  return {
    ...snapshot,
    status: "running",
    nodeStatuses: { ...snapshot.nodeStatuses, [node]: "running" },
  };
}

export function applyGateOutcome(
  snapshot: WorkflowSnapshot,
  node: RoleId,
  verdict: "pass" | "fail" | "pending",
): WorkflowSnapshot {
  const nodeStatuses = { ...snapshot.nodeStatuses };

  if (verdict !== "pass") {
    nodeStatuses[node] = "blocked";
    return {
      status: "blocked",
      currentNode: node,
      nodeStatuses,
    };
  }

  nodeStatuses[node] = "passed";

  if (node === "research") {
    return {
      status: "draft",
      currentNode: "tenth_man",
      nodeStatuses,
    };
  }

  if (node === "tenth_man") {
    return {
      status: "awaiting_council",
      currentNode: "tenth_man",
      nodeStatuses,
    };
  }

  if (node === "prototype") {
    return {
      status: "awaiting_delivery",
      currentNode: "inquiry",
      nodeStatuses,
    };
  }

  if (node === "inquiry") {
    return {
      status: "closed",
      currentNode: "inquiry",
      nodeStatuses,
    };
  }

  const next = NEXT_NODE[node];
  if (next === "awaiting_delivery" || next === "closed") {
    throw new Error("非法流转");
  }
  return {
    status: "draft",
    currentNode: next,
    nodeStatuses,
  };
}

export function applyCouncilAccepted(snapshot: WorkflowSnapshot): WorkflowSnapshot {
  if (snapshot.status !== "awaiting_council") {
    throw new Error("当前不在议会回应阶段");
  }
  return {
    status: "draft",
    currentNode: "prototype",
    nodeStatuses: { ...snapshot.nodeStatuses, tenth_man: "passed" },
  };
}

export function applyDeliverySubmitted(snapshot: WorkflowSnapshot): WorkflowSnapshot {
  if (snapshot.status !== "awaiting_delivery") {
    throw new Error("决议尚未通过，不能提交交付证据");
  }
  return {
    status: "draft",
    currentNode: "inquiry",
    nodeStatuses: snapshot.nodeStatuses,
  };
}

export function applyReject(
  snapshot: WorkflowSnapshot,
  node: RoleId,
): WorkflowSnapshot {
  if (snapshot.status === "closed") {
    throw new Error("已结案议题不能驳回");
  }
  const target = REJECT_TARGET[node];
  const nodeStatuses = { ...snapshot.nodeStatuses };
  const start = ROLE_IDS.indexOf(target);
  for (const role of ROLE_IDS.slice(start)) {
    nodeStatuses[role] = role === target ? "rejected" : "idle";
  }
  return {
    status: "blocked",
    currentNode: target,
    nodeStatuses,
  };
}

export function gateForNode(node: RoleId): GateId {
  const map: Record<RoleId, GateId> = {
    proposal: "initiation",
    research: "evidence",
    tenth_man: "tenth_man",
    prototype: "resolution",
    inquiry: "inquiry",
  };
  return map[node];
}
