import { z } from "zod";

export const IncidentCategorySchema = z.enum([
  "crowding_bottleneck",
  "facility_maintenance",
  "service_quality_breach",
  "partner_escalation",
]);

export const IncidentSeveritySchema = z.enum([
  "P1_critical",
  "P2_high",
  "P3_medium",
  "P4_low",
]);

export const IncidentStatusSchema = z.enum([
  "open",
  "escalated",
  "resolved",
]);

export const TriageOutputSchema = z.object({
  language_detected: z.enum(["ar", "en", "mixed"]),
  category: IncidentCategorySchema,
  severity: IncidentSeveritySchema,
  sla_response_minutes: z.number().int().positive(),
  sla_resolution_minutes: z.number().int().positive(),
  escalation_owner: z.string().min(1),
  needs_human_review: z.boolean(),
  review_reason: z.string().nullable(),
  matched_sop_ids: z.array(z.string()),
  immediate_actions: z.array(z.string()),
  draft_report: z.object({
    title: z.string().min(1),
    summary: z.string().min(1),
    impact_assessment: z.string().min(1),
    next_steps: z.string().min(1),
  }),
});

export type IncidentCategory = z.infer<typeof IncidentCategorySchema>;
export type IncidentSeverity = z.infer<typeof IncidentSeveritySchema>;
export type IncidentStatus = z.infer<typeof IncidentStatusSchema>;
export type TriageOutput = z.infer<typeof TriageOutputSchema>;

export interface SopRule {
  id: string;
  category: IncidentCategory;
  title: string;
  default_severity: IncidentSeverity;
  sla_response_minutes: number;
  sla_resolution_minutes: number;
  escalation_owner: string;
  trigger_signals: string[];
  immediate_actions: string[];
  content: string;
}

export interface IncidentRecord {
  id: string;
  created_at: string;
  raw_report: string;
  zone: string | null;
  reported_by: string | null;
  status: IncidentStatus;
  triage: TriageOutput;
}