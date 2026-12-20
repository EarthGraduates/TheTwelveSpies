import { describe, expect, test } from "bun:test";
import {
  applyCouncilAccepted,
  applyDeliverySubmitted,
  applyGateOutcome,
  applyNodeStart,
  applyReject,
  createInitialSnapshot,
} from "../src/state-machine";

describe("状态机流转与驳回环路", () => {
  test("提案通过后进入调研", () => {
    let snap = createInitialSnapshot();
    snap = applyNodeStart(snap, "proposal");
    snap = applyGateOutcome(snap, "proposal", "pass");
    expect(snap.currentNode).toBe("research");
    expect(snap.nodeStatuses.proposal).toBe("passed");
  });

  test("立项门失败停留在提案节点", () => {
    let snap = createInitialSnapshot();
    snap = applyNodeStart(snap, "proposal");
    snap = applyGateOutcome(snap, "proposal", "fail");
    expect(snap.status).toBe("blocked");
    expect(snap.currentNode).toBe("proposal");
    expect(snap.nodeStatuses.proposal).toBe("blocked");
  });

  test("调研通过后进入第十人，第十人完成后等待议会回应", () => {
    let snap = createInitialSnapshot();
    snap = applyGateOutcome(applyNodeStart(snap, "proposal"), "proposal", "pass");
    snap = applyGateOutcome(applyNodeStart(snap, "research"), "research", "pass");
    expect(snap.currentNode).toBe("tenth_man");
    snap = applyGateOutcome(applyNodeStart(snap, "tenth_man"), "tenth_man", "pass");
    expect(snap.status).toBe("awaiting_council");
    snap = applyCouncilAccepted(snap);
    expect(snap.currentNode).toBe("prototype");
  });

  test("决议通过后等待交付，提交证据后进入问询并结案", () => {
    let snap = createInitialSnapshot();
    snap = applyGateOutcome(applyNodeStart(snap, "proposal"), "proposal", "pass");
    snap = applyGateOutcome(applyNodeStart(snap, "research"), "research", "pass");
    snap = applyGateOutcome(applyNodeStart(snap, "tenth_man"), "tenth_man", "pass");
    snap = applyCouncilAccepted(snap);
    snap = applyGateOutcome(applyNodeStart(snap, "prototype"), "prototype", "pass");
    expect(snap.status).toBe("awaiting_delivery");
    snap = applyDeliverySubmitted(snap);
    expect(snap.currentNode).toBe("inquiry");
    snap = applyGateOutcome(applyNodeStart(snap, "inquiry"), "inquiry", "pass");
    expect(snap.status).toBe("closed");
  });

  test("驳回调研回到提案，驳回推演回到第十人", () => {
    let snap = createInitialSnapshot();
    snap = applyGateOutcome(applyNodeStart(snap, "proposal"), "proposal", "pass");
    snap = applyReject(snap, "research");
    expect(snap.currentNode).toBe("proposal");
    expect(snap.nodeStatuses.proposal).toBe("rejected");
    expect(snap.nodeStatuses.research).toBe("idle");

    snap = createInitialSnapshot();
    snap = applyGateOutcome(applyNodeStart(snap, "proposal"), "proposal", "pass");
    snap = applyGateOutcome(applyNodeStart(snap, "research"), "research", "pass");
    snap = applyGateOutcome(applyNodeStart(snap, "tenth_man"), "tenth_man", "pass");
    snap = applyCouncilAccepted(snap);
    snap = applyReject(snap, "prototype");
    expect(snap.currentNode).toBe("tenth_man");
    expect(snap.nodeStatuses.tenth_man).toBe("rejected");
  });
});
