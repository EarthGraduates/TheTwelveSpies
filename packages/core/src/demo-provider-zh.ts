import type {
  CouncilResponse,
  DeliveryEvidence,
  InquiryReport,
  IssueCard,
  MajorityReport,
  ResearchDraft,
  Resolution,
  RoleId,
  TenthManReport,
  TokenUsage,
} from "./types";
import { usageFromTokens } from "./pricing";

export type DemoFault =
  | "none"
  | "initiation"
  | "evidence"
  | "tenth_man"
  | "resolution"
  | "inquiry";

export interface DemoGeneration {
  artifacts: Record<string, unknown>;
  usage: TokenUsage;
  model: string;
}

const DEMO_MODEL = "demo-council";

function usage(input: number, output: number): TokenUsage {
  return usageFromTokens(DEMO_MODEL, "demo", input, output);
}

export function buildDemoIssueCardZh(rawDemand: string, fault: DemoFault): IssueCard {
  if (fault === "initiation") {
    return {
      title: "未收束的紧急上线请求",
      goal: "尽快上线",
      scopeBoundary: "",
      outOfScope: [],
      enterpriseAlignment: "短期收入",
      hypotheses: [
        {
          id: "H1",
          statement: "现在上线不会出事",
          falsifyIf: "",
        },
      ],
      rawDemand,
    };
  }

  return {
    title: "核心结算链路是否迁到事件驱动架构",
    goal: "在不牺牲对账正确性的前提下，评估结算链路事件驱动改造是否应在本季度立项。",
    scopeBoundary:
      "仅覆盖境内人民币结算主链路（下单成功 → 清算 → 对账 → 入账），不含跨境、营销补贴与历史数据迁移。",
    outOfScope: ["跨境结算", "营销补贴清算", "五年以上历史库迁移"],
    enterpriseAlignment:
      "对齐“结算正确性优先于吞吐”与“可审计变更”两项企业目标；若改造削弱对账闭环则判定为不对齐。",
    hypotheses: [
      {
        id: "H1",
        statement: "事件驱动改造后，日终对账差异率不会高于现行基线 0.02%。",
        falsifyIf: "灰度两周日终对账差异率 > 0.02%。",
      },
      {
        id: "H2",
        statement: "峰值清算延迟可控制在 3 秒内，且无需扩大核心账务库规格。",
        falsifyIf: "峰值 P99 清算延迟 > 3 秒，或必须升配账务库。",
      },
      {
        id: "H3",
        statement: "监管要求的审计轨迹可在事件日志中完整还原单笔资金路径。",
        falsifyIf: "抽检 100 笔中有任一笔无法还原完整资金路径。",
      },
      {
        id: "H4",
        statement: "改造可在一个季度内完成双轨对账，不必一次性切流。",
        falsifyIf: "双轨对账无法在 90 天内稳定运行。",
      },
    ],
    rawDemand,
  };
}

export function buildDemoResearchZh(fault: DemoFault): {
  draft: ResearchDraft;
  report: MajorityReport;
} {
  const draft: ResearchDraft = {
    internalNotes:
      "INTERNAL_DRAFT_SECRET_调研官草稿：曾考虑直接引用微博爆料称对账系统已崩溃，后因无法核实而丢弃。第十人绝不能看到这段文字。",
    workingHypotheses: ["先做双轨对账再切流", "保留原清算作业作为回滚面"],
    rawSearchLog: [
      "INTERNAL_SEARCH_LOG 查询 site:gov 支付清算审计",
      "INTERNAL_SEARCH_LOG 丢弃 L4 社群传闻",
    ],
    discardedLeads: ["INTERNAL_DISCARDED 匿名论坛称监管即将叫停事件驱动"],
  };

  if (fault === "evidence") {
    return {
      draft,
      report: {
        summary: "多数派倾向立即全面切流。",
        keyFacts: [
          {
            id: "F1",
            statement: "社群普遍认为现有对账已经不可用。",
            sourceIds: ["S-L4"],
            independentPublishers: ["匿名社群"],
            status: "verified",
          },
        ],
        keyConclusions: [
          {
            id: "C1",
            statement: "应当本周全面切到事件驱动。",
            sourceIds: ["S-L4"],
            highestSourceLevel: "L4",
            pendingVerification: false,
          },
        ],
        sources: [
          {
            id: "S-L4",
            title: "某群聊爆料",
            level: "L4",
            publisher: "匿名社群",
            excerpt: "听说对账已经崩了",
          },
        ],
        unverifiedBoundaries: [],
        majorityOpinion: "立即全面切流。",
        acceptedItems: ["全面切流"],
        vetoItems: ["继续双轨"],
      },
    };
  }

  return {
    draft,
    report: {
      summary:
        "合规与工程先例支持“先双轨、后切流”的事件驱动改造，但必须把对账差异率和审计还原作为硬门槛。",
      keyFacts: [
        {
          id: "F1",
          statement: "支付清算类系统变更需保留可还原的审计轨迹。",
          sourceIds: ["S1", "S2"],
          independentPublishers: ["中国人民银行", "示例清算标准委员会"],
          status: "verified",
        },
        {
          id: "F2",
          statement: "同类机构采用双轨对账过渡，灰度期差异率可回到基线附近。",
          sourceIds: ["S3", "S4"],
          independentPublishers: ["金融时报", "一线工程实测"],
          status: "verified",
        },
      ],
      keyConclusions: [
        {
          id: "C1",
          statement: "本季度可立项事件驱动改造，但不得跳过双轨对账。",
          sourceIds: ["S1", "S3"],
          highestSourceLevel: "L1",
          pendingVerification: false,
        },
        {
          id: "C2",
          statement: "全面一次性切流风险高于可接受阈值，应予否决。",
          sourceIds: ["S2", "S4"],
          highestSourceLevel: "L2",
          pendingVerification: false,
        },
      ],
      sources: [
        {
          id: "S1",
          title: "支付清算业务审计要求（演示 L1）",
          url: "https://www.pbc.gov.example/audit",
          level: "L1",
          publisher: "中国人民银行",
          excerpt: "关键资金路径应可追溯、可还原。",
        },
        {
          id: "S2",
          title: "清算系统变更控制标准（演示 L1）",
          url: "https://standards.example/clearing",
          level: "L1",
          publisher: "示例清算标准委员会",
          excerpt: "重大变更应具备回滚面与对账口径。",
        },
        {
          id: "S3",
          title: "机构双轨清算过渡观察（演示 L2）",
          url: "https://www.ft.example/dual-run",
          level: "L2",
          publisher: "金融时报",
          excerpt: "双轨运行是常见过渡策略。",
        },
        {
          id: "S4",
          title: "结算峰值延迟实测（演示 L3）",
          url: "https://eng.example/latency",
          level: "L3",
          publisher: "一线工程实测",
          excerpt: "削峰后 P99 可压回 3 秒内。",
        },
        {
          id: "S5",
          title: "社群传闻：监管叫停（演示 L4，仅线索）",
          level: "L4",
          publisher: "匿名社群",
          excerpt: "未核实传闻，不进入结论。",
        },
      ],
      unverifiedBoundaries: [
        "跨境清算通道是否复用同一事件总线尚未查实",
        "峰值日促销叠加时的账务库锁竞争缺少生产数据",
      ],
      majorityOpinion:
        "同意立项，但必须双轨对账、保留回滚面，并否决一次性全面切流。",
      acceptedItems: ["本季度立项", "双轨对账不少于两周", "保留原清算作业回滚面"],
      vetoItems: ["本周一次性全面切流", "取消日终对账"],
    },
  };
}

export function buildDemoTenthManZh(fault: DemoFault): TenthManReport | null {
  if (fault === "tenth_man") return null;
  return {
    challengesToConsensus: [
      {
        id: "TM-C1",
        target: "双轨对账不少于两周即可切流",
        argument:
          "两周窗口可能覆盖不到月末结息与大促峰值，一致认可的“两周”可能系统性低估尾部风险。",
        severity: "fatal",
      },
      {
        id: "TM-C2",
        target: "不必扩大核心账务库规格",
        argument:
          "事件重放会放大读修复流量，多数派未给出账务库在重放风暴下的容量账。",
        severity: "major",
      },
    ],
    challengesToVetoes: [
      {
        id: "TM-V1",
        vetoItem: "本周一次性全面切流",
        missedCompromise:
          "可对低风险内部调账科目做影子切流，而不必把“全面切流”整项打死，从而提前暴露幂等缺陷。",
      },
    ],
    overallDissent:
      "多数派方向大体成立，但把过渡窗口和容量账算得过满；否决项里也存在可回收的折中路径。",
  };
}

export function buildDemoCouncilResponsesZh(): CouncilResponse[] {
  return [
    {
      challengeId: "TM-C1",
      decision: "adopt",
      reason: "采纳。双轨窗口延长到覆盖一个完整月末，并加入大促演练。",
    },
    {
      challengeId: "TM-C2",
      decision: "adopt",
      reason: "采纳。决议增加重放风暴容量验收，未达标不得切流。",
    },
    {
      challengeId: "TM-V1",
      decision: "adopt",
      reason: "部分回收否决：允许内部调账科目影子切流，仍禁止对客全面切流。",
    },
  ];
}

export function buildDemoResolutionZh(fault: DemoFault): Resolution {
  if (fault === "resolution") {
    return {
      conclusion: "同意改造。",
      doList: ["开始改造"],
      dontList: [],
      unverifiedBoundaries: [],
      acceptanceCriteria: [],
      assignees: [],
      quantitativeNotes: "尚未算账。",
    };
  }
  return {
    conclusion:
      "批准本季度立项事件驱动改造：先双轨、后切流；允许内部调账科目影子切流；禁止对客全面切流。",
    doList: [
      "搭建结算事件总线与幂等消费",
      "双轨对账覆盖一个完整月末并完成大促演练",
      "对内部调账科目做影子切流",
    ],
    dontList: [
      "不对客全面切流",
      "不取消日终对账",
      "不在本季度做跨境与历史库迁移",
    ],
    unverifiedBoundaries: [
      "跨境清算通道是否复用同一事件总线尚未查实",
      "峰值日促销叠加时的账务库锁竞争缺少生产数据",
    ],
    acceptanceCriteria: [
      {
        id: "A1",
        metric: "日终对账差异率",
        threshold: "连续覆盖一个完整月末 ≤ 0.02%",
      },
      {
        id: "A2",
        metric: "清算 P99 延迟",
        threshold: "峰值 ≤ 3 秒",
      },
      {
        id: "A3",
        metric: "审计还原成功率",
        threshold: "抽检 100 笔资金路径还原成功率 = 100%",
      },
      {
        id: "A4",
        metric: "重放风暴容量",
        threshold: "3 倍重放流量下账务库 CPU < 70% 且无锁等待超时",
      },
    ],
    assignees: [
      { owner: "结算工程负责人", task: "交付双轨对账与回滚面" },
      { owner: "账务平台负责人", task: "完成重放风暴容量验证" },
      { owner: "合规审计", task: "抽检资金路径还原" },
    ],
    quantitativeNotes:
      "按演示账：双轨两周人力约 6 人周；若跳过双轨，一次对账事故期望损失高于过渡成本一个数量级。月末窗口把尾部样本覆盖率从约 60% 提升到 95%。",
  };
}

export function buildDemoDeliveryZh(issueId: string): DeliveryEvidence {
  return {
    summary: "双轨对账、影子切流与审计抽检已按决议完成演示交付。",
    evidencePaths: [
      `data/issues/${issueId}/evidence/recon-month-end.md`,
      `data/issues/${issueId}/evidence/latency-p99.json`,
      `data/issues/${issueId}/evidence/audit-replay.md`,
    ],
    deliveredAt: new Date().toISOString(),
  };
}

export function buildDemoInquiryZh(
  issueId: string,
  fault: DemoFault,
): InquiryReport {
  if (fault === "inquiry") {
    return {
      evidencePaths: [],
      criteriaChecks: [],
      tenthManRiskChecks: [],
      verdict: "fail",
      notes: "没有提交真实证据路径。",
    };
  }
  return {
    evidencePaths: [
      `data/issues/${issueId}/evidence/recon-month-end.md`,
      `data/issues/${issueId}/evidence/latency-p99.json`,
      `data/issues/${issueId}/evidence/audit-replay.md`,
    ],
    criteriaChecks: [
      {
        id: "A1",
        target: "日终对账差异率",
        passed: true,
        evidencePath: `data/issues/${issueId}/evidence/recon-month-end.md`,
        notes: "完整月末差异率 0.011%。",
      },
      {
        id: "A2",
        target: "清算 P99 延迟",
        passed: true,
        evidencePath: `data/issues/${issueId}/evidence/latency-p99.json`,
        notes: "峰值 P99 为 2.4 秒。",
      },
      {
        id: "A3",
        target: "审计还原成功率",
        passed: true,
        evidencePath: `data/issues/${issueId}/evidence/audit-replay.md`,
        notes: "抽检 100 笔全部还原。",
      },
      {
        id: "A4",
        target: "重放风暴容量",
        passed: true,
        evidencePath: `data/issues/${issueId}/evidence/latency-p99.json`,
        notes: "3 倍重放流量下账务库 CPU 61%。",
      },
    ],
    tenthManRiskChecks: [
      {
        challengeId: "TM-C1",
        response: "已覆盖完整月末与大促演练，尾部窗口风险关闭。",
        stillPresent: false,
      },
      {
        challengeId: "TM-C2",
        response: "重放风暴容量验收通过，账务库无需升配。",
        stillPresent: false,
      },
      {
        challengeId: "TM-V1",
        response: "内部调账科目影子切流已完成，未对客全面切流。",
        stillPresent: false,
      },
    ],
    verdict: "pass",
    notes: "决议口径、验收证据与第十人风险项均已闭合，建议结案。",
  };
}

export function generateDemoRoleOutputZh(
  role: RoleId,
  rawDemand: string,
  issueId: string,
  fault: DemoFault = "none",
): DemoGeneration {
  if (role === "proposal") {
    return {
      artifacts: { issue_card: buildDemoIssueCardZh(rawDemand, fault) },
      usage: usage(820, 640),
      model: DEMO_MODEL,
    };
  }
  if (role === "research") {
    const { draft, report } = buildDemoResearchZh(fault);
    return {
      artifacts: { research_draft: draft, majority_report: report },
      usage: usage(1460, 1180),
      model: DEMO_MODEL,
    };
  }
  if (role === "tenth_man") {
    return {
      artifacts: { tenth_man_report: buildDemoTenthManZh(fault) },
      usage: usage(980, 760),
      model: DEMO_MODEL,
    };
  }
  if (role === "prototype") {
    return {
      artifacts: { resolution: buildDemoResolutionZh(fault) },
      usage: usage(1320, 1100),
      model: DEMO_MODEL,
    };
  }
  return {
    artifacts: { inquiry_report: buildDemoInquiryZh(issueId, fault) },
    usage: usage(1100, 840),
    model: DEMO_MODEL,
  };
}
