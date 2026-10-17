import { describe, expect, it } from "vitest";
import { searchVehicles } from "./record-search";

const vehicles = [
  { id: "v1", jurisdiction: "Banadir", case_number: "2026-03-0006", plate_number: "SN-101", make: "Toyota", model: "Hilux" },
  { id: "v2", jurisdiction: "Karaan", case_number: "2015-10-0003", plate_number: "SN-202", make: "Ford", model: "Ranger" },
  { id: "v3", jurisdiction: null, case_number: null, plate_number: "SN-303", make: "Nissan", model: "Patrol" },
];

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
