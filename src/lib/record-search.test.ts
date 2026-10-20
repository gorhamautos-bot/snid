import { describe, expect, it } from "vitest";
import { searchCriminalRecords, searchVehicles } from "./record-search";

const records = [
  { id: "r1", offense: "Burglary", case_number: "2026-03-0006", jurisdiction: "Banadir" },
  { id: "r2", offense: "Theft", case_number: "2015-10-0003", jurisdiction: "Karaan" },
  { id: "r3", offense: "Fraud", case_number: null, jurisdiction: null },
];

describe("criminal record search", () => {
  it("returns all records when nothing is entered", () => {
    expect(searchCriminalRecords(records, "", " ")).toEqual(records);
  });
  it("filters by court name alone", () => {
    expect(searchCriminalRecords(records, "Banadir", "").map((r) => r.id)).toEqual(["r1"]);
  });
  it("does not broaden an unknown court to all records", () => {
    expect(searchCriminalRecords(records, "Unknown court", "Ahmed")).toEqual([]);
  });
  it("matches case numbers without selecting a court", () => {
    expect(searchCriminalRecords(records, "", "0003").map((r) => r.id)).toEqual(["r2"]);
  });
  it("never matches person names — these pages search one person's cases only", () => {
    expect(searchCriminalRecords(records, "", "ahmed")).toEqual([]);
  });
  it("matches offense text", () => {
    expect(searchCriminalRecords(records, "", "fraud").map((r) => r.id)).toEqual(["r3"]);
  });
  it("combines court and term, and ignores surrounding spaces", () => {
    expect(searchCriminalRecords(records, " Karaan ", " theft ").map((r) => r.id)).toEqual(["r2"]);
    expect(searchCriminalRecords(records, "Karaan", "Burglary")).toEqual([]);
  });
  it("keeps records without a court when no court is selected", () => {
    expect(searchCriminalRecords(records, "", "fraud").map((r) => r.id)).toEqual(["r3"]);
  });
});

describe("profile criminal-record status search", () => {
  const statusRecords = [
    { id: "open", offense: "Theft", case_number: "2026-10-0101", jurisdiction: "Banadir", status: "OPEN" },
    { id: "investigation", offense: "Fraud", case_number: "2026-10-0102", jurisdiction: "Banadir", status: "UNDER_INVESTIGATION" },
    { id: "pending", offense: "Assault", case_number: "2026-10-0103", jurisdiction: "Karaan", status: "PENDING" },
    { id: "closed", offense: "Open container", case_number: "2026-10-0104", jurisdiction: "Karaan", status: "CLOSED" },
    { id: "unknown", offense: "Theft", case_number: null, jurisdiction: null, status: null },
  ];
  it("matches open cases by status rather than offense text", () => {
    expect(searchCriminalRecords(statusRecords, "", "Open cases").map((r) => r.id)).toEqual(["open"]);
    expect(searchCriminalRecords(statusRecords, "", "open").map((r) => r.id)).toEqual(["open"]);
  });
  it("matches under investigation cases with spaces or stored separators", () => {
    expect(searchCriminalRecords(statusRecords, "", " Under investigation cases ").map((r) => r.id)).toEqual(["investigation"]);
    const spaced = [{ id: "spaced", offense: "Fraud", case_number: null, jurisdiction: null, status: "Under investigation" }];
    expect(searchCriminalRecords(spaced, "", "under investigation").map((r) => r.id)).toEqual(["spaced"]);
  });
  it("matches pending cases", () => {
    expect(searchCriminalRecords(statusRecords, "", "pending cases").map((r) => r.id)).toEqual(["pending"]);
  });
  it("matches closed cases", () => {
    expect(searchCriminalRecords(statusRecords, "", "CLOSED CASES").map((r) => r.id)).toEqual(["closed"]);
  });
  it("keeps status results within the supplied profile and court", () => {
    expect(searchCriminalRecords(statusRecords.filter((r) => r.id !== "open"), "", "open cases")).toEqual([]);
    expect(searchCriminalRecords(statusRecords, "Karaan", "open cases")).toEqual([]);
  });
  it("retains case-number and offense matching with statuses present", () => {
    expect(searchCriminalRecords(statusRecords, "", "0102").map((r) => r.id)).toEqual(["investigation"]);
    expect(searchCriminalRecords(statusRecords, "", "theft").map((r) => r.id)).toEqual(["open", "unknown"]);
  });
});

const vehicles = [
  { id: "v1", jurisdiction: "Banadir", case_number: "2026-03-0006", plate_number: "SN-101", make: "Toyota", model: "Hilux" },
  { id: "v2", jurisdiction: "Karaan", case_number: "2015-10-0003", plate_number: "SN-202", make: "Ford", model: "Ranger" },
  { id: "v3", jurisdiction: null, case_number: null, plate_number: "SN-303", make: "Nissan", model: "Patrol", deleted: true },
];

describe("vehicle ownership filter (Current / Previous Vehicle)", () => {
  it("Current Vehicle keeps only vehicles the person still has", () => {
    expect(searchVehicles(vehicles, "", "", "current").map((v) => v.id)).toEqual(["v1", "v2"]);
  });
  it("Previous Vehicle keeps only deleted vehicles reconstructed from history", () => {
    expect(searchVehicles(vehicles, "", "", "previous").map((v) => v.id)).toEqual(["v3"]);
  });
  it("ownership combines with court and search term", () => {
    expect(searchVehicles(vehicles, "Karaan", "", "current").map((v) => v.id)).toEqual(["v2"]);
    expect(searchVehicles(vehicles, "", "hilux", "previous")).toEqual([]);
  });
  it("ownership alone is enough to search", () => {
    expect(searchVehicles(vehicles, "", " ", "previous")).toHaveLength(1);
  });
});

describe("vehicle search", () => {
  const previousVehicles = [
    { id: "v3", jurisdiction: null, case_number: null, plate_number: "SN-303", make: "Nissan", model: "Patrol", deleted: true, color: "Silver", year: "2018" },
    { id: "v2", jurisdiction: "Karaan", case_number: "2015-10-0003", plate_number: "SN-202", make: "Ford", model: "Ranger", deleted: true, color: "Red", year: "2020" },
  ];
  it.each([
    ["plate / registration", "sn-303"],
    ["color", " SILVER "],
    ["make", "nissan"],
    ["model", "patrol"],
    ["year", "2018"],
  ])("finds an old vehicle by %s", (_field, query) => {
    expect(searchVehicles(previousVehicles, "", query).map((v) => v.id)).toEqual(["v3"]);
  });
  it("keeps old-vehicle results profile-scoped and respects ownership and court", () => {
    expect(searchVehicles(previousVehicles.filter((v) => v.id === "v3"), "", "2020")).toEqual([]);
    expect(searchVehicles(previousVehicles, "", "silver", "current")).toEqual([]);
    expect(searchVehicles(previousVehicles, "Karaan", "silver", "previous")).toEqual([]);
  });
  it("returns all vehicles when nothing is entered", () => {
    expect(searchVehicles(vehicles, "", " ")).toEqual(vehicles);
  });
  it("filters by court name alone", () => {
    expect(searchVehicles(vehicles, "Banadir", "").map((v) => v.id)).toEqual(["v1"]);
  });
  it("does not broaden an unknown court to all vehicles", () => {
    expect(searchVehicles(vehicles, "Unknown court", "Toyota")).toEqual([]);
  });
  it("matches case numbers without selecting a court", () => {
    expect(searchVehicles(vehicles, "", "0003").map((v) => v.id)).toEqual(["v2"]);
  });
  it("matches plate numbers", () => {
    expect(searchVehicles(vehicles, "", "sn-202").map((v) => v.id)).toEqual(["v2"]);
  });
  it("matches make and model", () => {
    expect(searchVehicles(vehicles, "", "hilux").map((v) => v.id)).toEqual(["v1"]);
    expect(searchVehicles(vehicles, "", "nissan").map((v) => v.id)).toEqual(["v3"]);
  });
  it("never matches person names — these pages list one person's vehicles only", () => {
    expect(searchVehicles(vehicles, "", "ahmed")).toEqual([]);
  });
  it("combines court and term, and ignores surrounding spaces", () => {
    expect(searchVehicles(vehicles, " Karaan ", " ford ").map((v) => v.id)).toEqual(["v2"]);
    expect(searchVehicles(vehicles, "Karaan", "Hilux")).toEqual([]);
  });
  it("keeps vehicles without a court when no court is selected", () => {
    expect(searchVehicles(vehicles, "", "patrol").map((v) => v.id)).toEqual(["v3"]);
  });
});
