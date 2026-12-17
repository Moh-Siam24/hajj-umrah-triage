import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSupabaseClient } from "@/lib/supabase";
import { IncidentRecord, IncidentStatusSchema } from "@/lib/types";

const UpdateStatusSchema = z.object({
  id: z.string().uuid("Valid incident ID is required."),
  status: IncidentStatusSchema,
});

export async function GET() {
  try {
    const supabase = getSupabaseClient();
    const { data, error } = await supabase
      .from("incidents")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      return NextResponse.json(
        { error: "Failed to fetch incidents from Supabase.", details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      incidents: (data ?? []) as IncidentRecord[],
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected error fetching incidents.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = UpdateStatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid status update payload.",
          details: parsed.error.flatten(),
        },
        { status: 400 }
      );
    }

    const { id, status } = parsed.data;
    const supabase = getSupabaseClient();

    const { data, error } = await supabase
      .from("incidents")
      .update({ status })
      .eq("id", id)
      .select()
      .single();

    if (error) {
      return NextResponse.json(
        { error: "Failed to update incident status.", details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({
      incident: data as IncidentRecord,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected error updating incident.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}