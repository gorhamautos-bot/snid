// Server-only module: holds the Lovable AI Gateway call for profile summaries.
// Never import this from client components — it reads server secrets.
import { createOpenAI } from "@ai-sdk/openai";
import { streamText } from "ai";
import { createLovableAiGatewayRunIdFetch } from "./run-id";
import type { CriminalRecordRow, PersonRow, VehicleRow } from "@/lib/people.functions";

const MODEL = "openai/gpt-6-astra";

const INSTRUCTIONS = `You are a records analyst writing a profile summary for an internal people registry.

Rules:
- Be strictly factual and source-grounded: use ONLY the data provided in the user message. Never invent, assume, or extrapolate any fact.
- When citing information, reference the source record (case number, offense date, plate number, or field name) so the reader can verify it.
- If a category has no data or was not selected, say so plainly instead of filling gaps.
- Do not speculate about guilt, character, or anything beyond what the records state. A criminal record entry reflects what the registry contains, not a verdict you add to.
- Write in clear, professional English. Keep it under 300 words. Use short labeled sections (Overview, Criminal records, Vehicles) only when that section has content.`;

export async function generateProfileSummaryText(input: {
  person: PersonRow;
  records: CriminalRecordRow[];
  vehicles: VehicleRow[];
}): Promise<string> {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("AI is not configured (missing LOVABLE_API_KEY)");

  const runIdFetch = createLovableAiGatewayRunIdFetch(undefined);
  const provider = createOpenAI({
    baseURL: "https://ai.gateway.lovable.dev/v1",
    apiKey,
    headers: { "Lovable-API-Key": apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIdFetch.fetch,
  });

  const source = {
    person: {
      full_name: input.person.full_name,
      first_name: input.person.first_name,
      middle_name: input.person.middle_name,
      last_name: input.person.last_name,
      gender: input.person.gender,
      date_of_birth: input.person.date_of_birth,
      date_of_death: input.person.date_of_death,
      nationality: input.person.nationality,
      national_id: input.person.national_id,
      phone: input.person.phone,
      email: input.person.email,
      address: [
        input.person.house_number,
        input.person.apartment_number,
        input.person.address,
        input.person.city,
        input.person.state,
        input.person.zip_code,
        input.person.country,
      ]
        .filter(Boolean)
        .join(", "),
      notes: input.person.notes,
    },
    selected_criminal_records: input.records,
    selected_vehicles: input.vehicles,
  };

  const result = streamText({
    model: provider.responses(MODEL),
    instructions: INSTRUCTIONS,
    messages: [
      {
        role: "user",
        content:
          "Generate the profile summary from this registry data (the only permitted source of facts):\n\n" +
          JSON.stringify(source, null, 2),
      },
    ],
    providerOptions: {
      openai: {
        store: false,
        forceReasoning: true,
        reasoningEffort: "low",
        reasoningSummary: "auto",
        include: ["reasoning.encrypted_content"],
      },
    },
  });

  const text = await result.text;
  if (!text.trim()) throw new Error("The AI returned an empty summary. Please try again.");
  return text.trim();
}
