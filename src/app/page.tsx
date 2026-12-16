"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileText,
  Loader2,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from "lucide-react";
import {
  IncidentCategory,
  IncidentRecord,
  IncidentSeverity,
  IncidentStatus,
} from "@/lib/types";

interface RetrievedSopMeta {
  id: string;
  title: string;
  score: number;
  matched_signals: string[];
}

const SAMPLE_REPORTS = [
  {
    label: "EN: Gate Crowding Bottleneck",
    zone: "Gate 79 — North Plaza",
    reported_by: "Field Lead Tariq",
    raw_report:
      "Heavy pedestrian crowding building up outside Gate 79 after prayer. Flow has stalled near the ramp and elderly pilgrims are struggling to exit safely.",
  },
  {
    label: "AR: عطل تكييف ودورات مياه",
    zone: "مجمع الخدمات B - المنطقة المركزية",
    reported_by: "المشرف أحمد",
    raw_report:
      "المكيف عطلان بالكامل في منطقة انتظار الحجاج مع انقطاع المياه في دورات المياه رقم 4 والازدحام بدأ يزيد.",
  },
  {
    label: "Mixed: Shuttle & Vendor Delay",
    zone: "Shuttle Bay 3 — Kudai Hub",
    reported_by: "Ops Coordinator Sara",
    raw_report:
      "Transport vendor failed to send scheduled backup buses. Bus queue is spilling onto the main walkway and contractor supervisor is unresponsive.",
  },
];

const SEVERITY_STYLES: Record<
  IncidentSeverity,
  { label: string; badgeClass: string }
> = {
  P1_critical: {
    label: "P1 • Critical",
    badgeClass: "bg-red-100 text-red-800 border-red-300",
  },
  P2_high: {
    label: "P2 • High",
    badgeClass: "bg-orange-100 text-orange-800 border-orange-300",
  },
  P3_medium: {
    label: "P3 • Medium",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-300",
  },
  P4_low: {
    label: "P4 • Low",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-300",
  },
};

const CATEGORY_LABELS: Record<IncidentCategory, string> = {
  crowding_bottleneck: "Crowding & Bottleneck",
  facility_maintenance: "Facility Maintenance",
  service_quality_breach: "Service Quality Breach",
  partner_escalation: "Partner / Vendor Escalation",
};

const STATUS_STYLES: Record<IncidentStatus, string> = {
  open: "bg-blue-50 text-blue-700 border-blue-200",
  escalated: "bg-purple-50 text-purple-700 border-purple-200",
  resolved: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

export default function TriageDashboardPage() {
  const [rawReport, setRawReport] = useState("");
  const [zone, setZone] = useState("");
  const [reportedBy, setReportedBy] = useState("");

  const [incidents, setIncidents] = useState<IncidentRecord[]>([]);
  const [selectedIncidentId, setSelectedIncidentId] = useState<string | null>(
    null
  );
  const [statusFilter, setStatusFilter] = useState<"all" | IncidentStatus>(
    "all"
  );

  const [isLoadingList, setIsLoadingList] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastGuardrailNotes, setLastGuardrailNotes] = useState<string[]>([]);
  const [lastRetrievedSops, setLastRetrievedSops] = useState<
    RetrievedSopMeta[]
  >([]);

  async function fetchIncidents() {
    setIsLoadingList(true);
    try {
      const res = await fetch("/api/incidents");
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to load incidents.");
      }
      const list: IncidentRecord[] = data.incidents || [];
      setIncidents(list);
      if (list.length > 0 && !selectedIncidentId) {
        setSelectedIncidentId(list[0].id);
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Could not load incidents."
      );
    } finally {
      setIsLoadingList(false);
    }
  }

  useEffect(() => {
    fetchIncidents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!rawReport.trim()) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    setLastGuardrailNotes([]);
    setLastRetrievedSops([]);

    try {
      const res = await fetch("/api/triage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          raw_report: rawReport,
          zone: zone.trim() || null,
          reported_by: reportedBy.trim() || null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Triage request failed.");
      }

      const created: IncidentRecord = data.incident;
      setIncidents((prev) => [created, ...prev]);
      setSelectedIncidentId(created.id);
      setLastGuardrailNotes(data.guardrail_adjustments || []);
      setLastRetrievedSops(data.retrieved_sops || []);
      setRawReport("");
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Unexpected triage error."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleStatusChange(id: string, nextStatus: IncidentStatus) {
    setUpdatingId(id);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/incidents", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update status.");
      }
      const updated: IncidentRecord = data.incident;
      setIncidents((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Status update failed."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  function applySample(sample: (typeof SAMPLE_REPORTS)[number]) {
    setRawReport(sample.raw_report);
    setZone(sample.zone);
    setReportedBy(sample.reported_by);
    setErrorMessage(null);
  }

  const filteredIncidents =
    statusFilter === "all"
      ? incidents
      : incidents.filter((item) => item.status === statusFilter);

  const selectedIncident =
    incidents.find((item) => item.id === selectedIncidentId) ||
    filteredIncidents[0] ||
    null;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Header */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-6 w-6 text-emerald-700" />
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                Hajj &amp; Umrah Field Quality &amp; Incident Triage Copilot
              </h1>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              Bilingual (AR/EN) field report intake grounded in operational SOPs,
              SLA targets, and deterministic safety guardrails.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchIncidents}
            className="inline-flex items-center gap-1.5 self-start rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 sm:self-auto"
          >
            <RefreshCw className="h-4 w-4" />
            Refresh Queue
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
        {errorMessage && (
          <div className="mb-6 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <div>
              <p className="font-semibold">Action could not be completed</p>
              <p className="mt-0.5">{errorMessage}</p>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Column: Intake Form + Queue */}
          <div className="space-y-6 lg:col-span-5">
            {/* Field Report Form */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-slate-900">
                  Submit Field Report
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                  <Sparkles className="h-3 w-3" />
                  SOP-Grounded AI
                </span>
              </div>

              {/* Quick Sample Buttons */}
              <div className="mt-3">
                <p className="text-xs font-medium text-slate-500">
                  Quick-fill sample reports:
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {SAMPLE_REPORTS.map((sample) => (
                    <button
                      key={sample.label}
                      type="button"
                      onClick={() => applySample(sample)}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-800"
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Field Observation (Arabic or English) *
                  </label>
                  <textarea
                    rows={4}
                    required
                    dir="auto"
                    value={rawReport}
                    onChange={(e) => setRawReport(e.target.value)}
                    placeholder="Describe crowding, HVAC/water outages, service quality gaps, or vendor delays..."
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Zone / Gate
                    </label>
                    <input
                      type="text"
                      dir="auto"
                      value={zone}
                      onChange={(e) => setZone(e.target.value)}
                      placeholder="e.g. Gate 79 / North Plaza"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Reported By
                    </label>
                    <input
                      type="text"
                      dir="auto"
                      value={reportedBy}
                      onChange={(e) => setReportedBy(e.target.value)}
                      placeholder="e.g. Supervisor Tariq"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || !rawReport.trim()}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Triaging &amp; Grounding in SOPs...
                    </>
                  ) : (
                    <>
                      <Send className="h-4 w-4" />
                      Run Incident Triage
                    </>
                  )}
                </button>
              </form>
            </section>

            {/* Incident Queue */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  Incident Queue ({incidents.length})
                </h2>
                <div className="flex gap-1 rounded-lg bg-slate-100 p-1 text-xs">
                  {(["all", "open", "escalated", "resolved"] as const).map(
                    (tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setStatusFilter(tab)}
                        className={`rounded-md px-2.5 py-1 font-medium capitalize transition ${
                          statusFilter === tab
                            ? "bg-white text-slate-900 shadow-xs"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {tab}
                      </button>
                    )
                  )}
                </div>
              </div>

              {isLoadingList ? (
                <div className="flex items-center justify-center py-10 text-sm text-slate-500">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Loading incident queue...
                </div>
              ) : filteredIncidents.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-500">
                  No incidents in this view yet. Submit a field report above to
                  generate your first triaged incident.
                </div>
              ) : (
                <ul className="mt-4 space-y-2.5">
                  {filteredIncidents.map((item) => {
                    const sev = SEVERITY_STYLES[item.triage.severity];
                    const isSelected = selectedIncident?.id === item.id;
                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedIncidentId(item.id)}
                          className={`w-full rounded-lg border p-3.5 text-left transition ${
                            isSelected
                              ? "border-emerald-600 bg-emerald-50/40 ring-1 ring-emerald-600"
                              : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${sev.badgeClass}`}
                            >
                              {sev.label}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium capitalize ${
                                STATUS_STYLES[item.status]
                              }`}
                            >
                              {item.status}
                            </span>
                          </div>
                          <p className="mt-2 line-clamp-1 text-sm font-semibold text-slate-900">
                            {item.triage.draft_report.title}
                          </p>
                          <p
                            dir="auto"
                            className="mt-1 line-clamp-2 text-xs text-slate-600"
                          >
                            {item.raw_report}
                          </p>
                          <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                            <span>{item.zone || "Unspecified Zone"}</span>
                            <span>
                              SLA: {item.triage.sla_response_minutes}m resp /{" "}
                              {item.triage.sla_resolution_minutes}m res
                            </span>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          {/* Right Column: Selected Incident Triage Details */}
          <div className="lg:col-span-7">
            {!selectedIncident ? (
              <div className="flex h-full min-h-[420px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
                <FileText className="h-10 w-10 text-slate-400" />
                <h3 className="mt-3 text-base font-semibold text-slate-800">
                  No Incident Selected
                </h3>
                <p className="mt-1 max-w-md text-sm text-slate-500">
                  Submit a field observation on the left or pick an existing
                  incident from the queue to inspect its SOP grounding, SLAs,
                  immediate actions, and supervisor draft report.
                </p>
              </div>
            ) : (
              <section className="space-y-5 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                {/* Latest Guardrail & Retrieval Telemetry (shown right after new triage) */}
                {(lastGuardrailNotes.length > 0 ||
                  lastRetrievedSops.length > 0) &&
                  incidents[0]?.id === selectedIncident.id && (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950">
                      <p className="font-semibold text-emerald-900">
                        Triage Pipeline Execution Notes
                      </p>
                      {lastRetrievedSops.length > 0 && (
                        <p className="mt-1">
                          <span className="font-medium">Retrieved SOPs:</span>{" "}
                          {lastRetrievedSops
                            .map((s) => `${s.id} (score ${s.score})`)
                            .join(", ")}
                        </p>
                      )}
                      {lastGuardrailNotes.length > 0 && (
                        <ul className="mt-1 list-inside list-disc space-y-0.5 text-amber-900">
                          {lastGuardrailNotes.map((note) => (
                            <li key={note}>{note}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                {/* Header & Status Controls */}
                <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-start">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold ${
                          SEVERITY_STYLES[selectedIncident.triage.severity]
                            .badgeClass
                        }`}
                      >
                        {
                          SEVERITY_STYLES[selectedIncident.triage.severity]
                            .label
                        }
                      </span>
                      <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {CATEGORY_LABELS[selectedIncident.triage.category]}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs uppercase text-slate-600">
                        Lang: {selectedIncident.triage.language_detected}
                      </span>
                    </div>
                    <h2 className="mt-2 text-lg font-bold text-slate-900">
                      {selectedIncident.triage.draft_report.title}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Zone: {selectedIncident.zone || "Unspecified"} • Reported
                      by: {selectedIncident.reported_by || "Field Staff"} •{" "}
                      {new Date(selectedIncident.created_at).toLocaleString()}
                    </p>
                  </div>

                  {/* Workflow Status Actions */}
                  <div className="flex flex-wrap gap-1.5">
                    {(["open", "escalated", "resolved"] as const).map(
                      (statusOption) => (
                        <button
                          key={statusOption}
                          type="button"
                          disabled={
                            updatingId === selectedIncident.id ||
                            selectedIncident.status === statusOption
                          }
                          onClick={() =>
                            handleStatusChange(
                              selectedIncident.id,
                              statusOption
                            )
                          }
                          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold capitalize transition ${
                            selectedIncident.status === statusOption
                              ? "border-slate-900 bg-slate-900 text-white"
                              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                          }`}
                        >
                          {statusOption}
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Human Review Alert */}
                {selectedIncident.triage.needs_human_review && (
                  <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                    <div>
                      <p className="font-semibold">
                        Supervisor Verification Flagged
                      </p>
                      <p className="mt-0.5">
                        {selectedIncident.triage.review_reason ||
                          "Requires human review prior to external dispatch."}
                      </p>
                    </div>
                  </div>
                )}

                {/* SLA & Ownership Cards */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                      <Clock className="h-3.5 w-3.5 text-emerald-700" />
                      Response SLA
                    </div>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {selectedIncident.triage.sla_response_minutes} mins
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                      Resolution Target
                    </div>
                    <p className="mt-1 text-lg font-bold text-slate-900">
                      {selectedIncident.triage.sla_resolution_minutes} mins
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                      <UserCheck className="h-3.5 w-3.5 text-emerald-700" />
                      Escalation Owner
                    </div>
                    <p className="mt-1 text-sm font-bold text-slate-900">
                      {selectedIncident.triage.escalation_owner}
                    </p>
                  </div>
                </div>

                {/* Matched SOP IDs */}
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Grounded SOP References
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {selectedIncident.triage.matched_sop_ids.length > 0 ? (
                      selectedIncident.triage.matched_sop_ids.map((sopId) => (
                        <span
                          key={sopId}
                          className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-800"
                        >
                          {sopId}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-slate-500">
                        No direct SOP ID matched
                      </span>
                    )}
                  </div>
                </div>

                {/* Immediate Actions */}
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Immediate Field Actions
                  </h3>
                  <ul className="mt-2 space-y-2">
                    {selectedIncident.triage.immediate_actions.map(
                      (action, idx) => (
                        <li
                          key={idx}
                          className="flex items-start gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5 text-sm text-slate-800"
                        >
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-700 text-xs font-bold text-white">
                            {idx + 1}
                          </span>
                          <span>{action}</span>
                        </li>
                      )
                    )}
                  </ul>
                </div>

                {/* Structured Draft Report */}
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Supervisor Draft Report
                  </h3>
                  <div>
                    <p className="text-xs font-semibold text-slate-500">
                      Summary
                    </p>
                    <p className="mt-0.5 text-sm text-slate-800">
                      {selectedIncident.triage.draft_report.summary}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-500">
                      Operational Impact Assessment
                    </p>
                    <p className="mt-0.5 text-sm text-slate-800">
                      {selectedIncident.triage.draft_report.impact_assessment}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-500">
                      Recommended Next Steps
                    </p>
                    <p className="mt-0.5 text-sm text-slate-800">
                      {selectedIncident.triage.draft_report.next_steps}
                    </p>
                  </div>
                </div>

                {/* Original Raw Report */}
                <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Original Field Observation
                  </p>
                  <p
                    dir="auto"
                    className="mt-1.5 whitespace-pre-wrap text-sm text-slate-700"
                  >
                    {selectedIncident.raw_report}
                  </p>
                </div>
              </section>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}