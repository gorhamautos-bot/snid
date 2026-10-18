import { describe, expect, it } from "vitest";
import { searchIdentificationDocuments } from "./identification-search";

const profile = { id: "p1", national_id: "NIRA-12345", driver_license_number: "DL-67890" };
const files = [
  { id: "nira-old", person_id: "p1", document_type: "National ID card", replaced_at: "2026-10-18", file_name: "driver license.png" },
  { id: "license-old", person_id: "p1", document_type: "Driver's license", replaced_at: "2026-10-18", file_name: "NIRA.png" },
  { id: "nira-current", person_id: "p1", document_type: "National ID card", replaced_at: null, file_name: "current.png" },
  { id: "other-person", person_id: "p2", document_type: "National ID card", replaced_at: "2026-10-18", file_name: "other.png" },
  { id: "document", person_id: "p1", document_type: "Other", replaced_at: null, file_name: "paper.pdf" },
];
const history = (query: string, documentType?: string) => searchIdentificationDocuments(files, query, profile, { historyOnly: true, documentType }).map((f) => f.id);

describe("profile identification history search", () => {
  it("hides all old images until a nonblank search", () => {
    expect(history("")).toEqual([]);
    expect(history("   ")).toEqual([]);
    expect(searchIdentificationDocuments(files, "", profile).map((f) => f.id)).toEqual(["nira-current", "document"]);
  });
  it("shows only license images for Driver License even with misleading filenames", () => {
    expect(history("Driver License")).toEqual(["license-old"]);
    expect(history("Driver's license")).toEqual(["license-old"]);
  });
  it("shows only NIRA images for ID Number (NIRA)", () => {
    expect(history("ID Number (NIRA)")).toEqual(["nira-old"]);
    expect(history("NIRA")).toEqual(["nira-old"]);
  });
  it("finds NIRA history by the profile's NIRA number", () => {
    expect(history("NIRA-12345")).toEqual(["nira-old"]);
  });
  it("finds license history by the profile's license number", () => {
    expect(history("DL-67890")).toEqual(["license-old"]);
  });
  it("never returns another profile's images", () => {
    expect(history("other.png")).toEqual([]);
    expect(history("ID Number (NIRA)")).not.toContain("other-person");
  });
  it("keeps the selected history type separate", () => {
    expect(history("Driver License", "National ID card")).toEqual([]);
    expect(history("NIRA", "Driver's license")).toEqual([]);
  });
  it("matches old filenames and dates within the profile", () => {
    expect(history("2026-10-18", "National ID card")).toEqual(["nira-old"]);
    expect(history("unknown")).toEqual([]);
  });
});