import { IncidentSeverity, TriageOutput } from "./types";

const SEVERITY_RANK: Record<IncidentSeverity, number> = {
  P4_low: 1,
  P3_medium: 2,
  P2_high: 3,
  P1_critical: 4,
};

const CRITICAL_SAFETY_KEYWORDS = [
  "stampede",
  "crush",
  "trampled",
  "fainting",
  "unconscious",
  "heat exhaustion",
  "heat stroke",
  "fire",
  "smoke",
  "blocked exit",
  "emergency",
  "تدافع",
  "إغماء",
  "فاقد للوعي",
  "إجهاد حراري",
  "ضربة شمس",
  "حريق",
  "دخان",
  "مخرج مغلق",
  "طوارئ",
];

const DEFAULT_SLA_BY_SEVERITY: Record<
  IncidentSeverity,
  { response: number; resolution: number }
> = {
  P1_critical: { response: 5, resolution: 30 },
  P2_high: { response: 10, resolution: 60 },
  P3_medium: { response: 20, resolution: 120 },
  P4_low: { response: 30, resolution: 240 },
};

export interface GuardrailResult {
  triage: TriageOutput;
  adjustmentsApplied: string[];
}

export function applyTriageGuardrails(
  rawReport: string,
  triage: TriageOutput
): GuardrailResult {
  const adjustments: string[] = [];
  const normalizedReport = rawReport.toLowerCase();

  let updated: TriageOutput = {
    ...triage,
    immediate_actions: [...triage.immediate_actions],
    matched_sop_ids: [...triage.matched_sop_ids],
    draft_report: { ...triage.draft_report },
  };

  // 1. Check for critical life-safety / crowd hazard signals
  const hitSafetyKeyword = CRITICAL_SAFETY_KEYWORDS.some((kw) =>
    normalizedReport.includes(kw.toLowerCase())
  );

  if (
    hitSafetyKeyword &&
    SEVERITY_RANK[updated.severity] < SEVERITY_RANK.P1_critical
  ) {
    updated.severity = "P1_critical";
    updated.needs_human_review = true;
    updated.review_reason =
      updated.review_reason ??
      "Critical safety or crowd hazard keyword detected; escalated to P1_critical and flagged for immediate human review.";
    adjustments.push(
      "Upgraded severity to P1_critical due to critical safety keyword match."
    );
  }

  // 2. Ensure response/resolution SLAs aren't slower than severity baseline
  const baselineSla = DEFAULT_SLA_BY_SEVERITY[updated.severity];
  if (updated.sla_response_minutes > baselineSla.response) {
    updated.sla_response_minutes = baselineSla.response;
    adjustments.push(
      `Tightened response SLA to ${baselineSla.response}m to match ${updated.severity}.`
    );
  }
  if (updated.sla_resolution_minutes > baselineSla.resolution) {
    updated.sla_resolution_minutes = baselineSla.resolution;
    adjustments.push(
      `Tightened resolution SLA to ${baselineSla.resolution}m to match ${updated.severity}.`
    );
  }

  // 3. Require human review for P1/P2, low SOP grounding, or very short/ambiguous reports
  const isShortOrAmbiguous = rawReport.trim().split(/\s+/).length < 5;
  const lacksSopMatch = updated.matched_sop_ids.length === 0;
  const isHighOrCritical =
    updated.severity === "P1_critical" || updated.severity === "P2_high";

  if ((isHighOrCritical || lacksSopMatch || isShortOrAmbiguous) && !updated.needs_human_review) {
    updated.needs_human_review = true;
    if (!updated.review_reason) {
      if (lacksSopMatch) {
        updated.review_reason =
          "No matching SOP rule was linked; supervisor verification recommended.";
      } else if (isShortOrAmbiguous) {
        updated.review_reason =
          "Field report is brief or lacks full context; supervisor verification recommended.";
      } else {
        updated.review_reason =
          "High/critical severity incident requires supervisor confirmation.";
      }
    }
    adjustments.push("Enabled needs_human_review flag for safety/grounding check.");
  }

  return {
    triage: updated,
    adjustmentsApplied: adjustments,
  };
}