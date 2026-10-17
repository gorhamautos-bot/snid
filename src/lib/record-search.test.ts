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
