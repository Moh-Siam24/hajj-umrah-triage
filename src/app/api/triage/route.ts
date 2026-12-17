import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { z } from "zod";
import { applyTriageGuardrails } from "@/lib/guardrails";
import { retrieveRelevantSops } from "@/lib/retrieval";
import { getSupabaseClient } from "@/lib/supabase";
import { IncidentRecord, TriageOutputSchema } from "@/lib/types";

const TriageRequestSchema = z.object({
  raw_report: z.string().trim().min(2, "Field report text is required."),
  zone: z.string().trim().optional().nullable(),
  reported_by: z.string().trim().optional().nullable(),
});

function extractJsonObject(rawText: string): unknown {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const firstBrace = cleaned.indexOf("{");
    const lastBrace = cleaned.lastIndexOf("}");
    if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
      return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
    throw new Error("Model response did not contain valid JSON.");
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsedInput = TriageRequestSchema.safeParse(body);

    if (!parsedInput.success) {
      return NextResponse.json(
        {
          error: "Invalid triage request payload.",
          details: parsedInput.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { raw_report, zone, reported_by } = parsedInput.data;

    const apiKey = process.env.LLM_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Missing LLM_API_KEY in .env.local." },
        { status: 500 }
      );
    }

    const baseURL =
      process.env.LLM_BASE_URL ||
      "https://generativelanguage.googleapis.com/v1beta/openai/";
    const model = process.env.LLM_MODEL || "gemini-2.5-flash";

    const openai = new OpenAI({
      apiKey,
      baseURL,
    });

    const matchedSops = retrieveRelevantSops(raw_report, zone, 3);
    const sopContext = matchedSops.map(({ sop, matchedSignals, score }) => ({
      id: sop.id,
      category: sop.category,
      title: sop.title,
      default_severity: sop.default_severity,
      sla_response_minutes: sop.sla_response_minutes,
      sla_resolution_minutes: sop.sla_resolution_minutes,
      escalation_owner: sop.escalation_owner,
      immediate_actions: sop.immediate_actions,
      policy_summary: sop.content,
      retrieval_score: score,
      matched_signals: matchedSignals,
    }));

    const systemPrompt = [
      "You are an operations field quality and incident triage copilot for Hajj & Umrah field teams.",
      "Analyze incoming field reports (which may be in English, Arabic, or mixed) and ground your decision in the provided SOP rules.",
      "Return ONLY a single valid JSON object (no markdown commentary) with these exact keys:",
      "- language_detected: 'ar' | 'en' | 'mixed'",
      "- category: 'crowding_bottleneck' | 'facility_maintenance' | 'service_quality_breach' | 'partner_escalation'",
      "- severity: 'P1_critical' | 'P2_high' | 'P3_medium' | 'P4_low'",
      "- sla_response_minutes: positive integer",
      "- sla_resolution_minutes: positive integer",
      "- escalation_owner: string",
      "- needs_human_review: boolean",
      "- review_reason: string or null",
      "- matched_sop_ids: array of strings (use IDs from the provided SOPs when applicable)",
      "- immediate_actions: array of concise action strings",
      "- draft_report: { title: string, summary: string, impact_assessment: string, next_steps: string }",
      "Write draft_report fields clearly in English (or match operational clarity while preserving key Arabic/English terms).",
    ].join("\n");

    const userPrompt = JSON.stringify(
      {
        field_report: raw_report,
        zone: zone || null,
        reported_by: reported_by || null,
        candidate_sops: sopContext,
      },
      null,
      2
    );

    const completion = await openai.chat.completions.create({
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });

    const content = completion.choices[0]?.message?.content;
    if (!content) {
      return NextResponse.json(
        { error: "Empty response received from LLM provider." },
        { status: 502 }
      );
    }

    const parsedJson = extractJsonObject(content);
    const validatedTriage = TriageOutputSchema.safeParse(parsedJson);

    if (!validatedTriage.success) {
      return NextResponse.json(
        {
          error: "LLM output failed schema validation.",
          details: validatedTriage.error.flatten(),
        },
        { status: 502 }
      );
    }

    const { triage: guardedTriage, adjustmentsApplied } = applyTriageGuardrails(
      raw_report,
      validatedTriage.data
    );

    const supabase = getSupabaseClient();
    const { data: inserted, error: dbError } = await supabase
      .from("incidents")
      .insert({
        raw_report,
        zone: zone || null,
        reported_by: reported_by || null,
        status: "open",
        triage: guardedTriage,
      })
      .select()
      .single();

    if (dbError) {
  return NextResponse.json(
    {
      error: `Failed to save incident to Supabase: ${dbError.message}`,
      code: dbError.code,
      details: dbError.details,
    },
    { status: 500 }
  );
}

    const record = inserted as IncidentRecord;

    return NextResponse.json(
      {
        incident: record,
        guardrail_adjustments: adjustmentsApplied,
        retrieved_sops: matchedSops.map((m) => ({
          id: m.sop.id,
          title: m.sop.title,
          score: m.score,
          matched_signals: m.matchedSignals,
        })),
      },
      { status: 201 }
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected error during triage.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}