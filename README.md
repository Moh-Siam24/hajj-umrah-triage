# Hajj & Umrah Field Quality & Incident Triage Copilot

An AI-assisted field quality and incident triage web application built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **Supabase**. Field supervisors and coordinators can submit raw operational reports in **English, Arabic, or mixed** text, retrieve relevant Standard Operating Procedures (SOPs), apply deterministic safety guardrails, validate structured LLM outputs with **Zod**, and persist triaged incidents in PostgreSQL via Supabase.

## Key Features

- **Bilingual Field Intake (`AR` / `EN` / `Mixed`):** Handles operational reports written in Arabic, English, or code-switched field notes.
- **SOP Retrieval Grounding:** Scores and retrieves relevant operational SOP rules, SLA targets, escalation owners, and immediate actions before LLM synthesis.
- **Schema-Validated Structured Triage:** Uses the OpenAI-compatible SDK against Google Gemini (`gemini-3.5-flash-lite`) with `response_format: { type: "json_object" }` and strict **Zod** schema validation (`TriageOutputSchema`).
- **Deterministic Safety Guardrails:** Post-processes LLM output (`applyTriageGuardrails`) to catch high-risk safety, medical, or severe crowding signals, enforce appropriate severity/escalation rules, and flag items for human review (`needs_human_review`).
- **Persistent Incident Queue & Status Workflow:** Stores incidents and structured triage payloads in Supabase (`public.incidents`), supports live status updates (`PATCH /api/incidents`), and reloads state from the database (`GET /api/incidents`).

## Tech Stack

- **Framework:** Next.js (App Router), React, TypeScript
- **Styling & Icons:** Tailwind CSS, `lucide-react`
- **Validation:** `zod`
- **LLM Layer:** `openai` SDK configured with Gemini OpenAI-compatibility endpoint (`gemini-3.5-flash-lite`)
- **Database & Backend Persistence:** Supabase (`@supabase/supabase-js`)

## Project Structure

```text
src/
├── app/
│   ├── api/
│   │   ├── incidents/
│   │   │   └── route.ts        # GET incidents list & PATCH incident status
│   │   └── triage/
│   │       └── route.ts        # POST raw report -> SOP retrieval -> LLM -> Guardrails -> Supabase insert
│   ├── layout.tsx
│   └── page.tsx                # Field triage dashboard & incident queue UI
└── lib/
    ├── guardrails.ts           # Deterministic safety & escalation guardrails
    ├── retrieval.ts            # SOP retrieval & signal matching
    ├── sops.ts                 # Operational SOP definitions, SLAs & escalation owners
    ├── supabase.ts             # Supabase client initialization
    └── types.ts                # Shared TypeScript types & Zod schemas
