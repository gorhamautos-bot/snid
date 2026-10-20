import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from "@/components/ui/command";
import type { VehicleOwnership } from "@/lib/record-search";

const ownershipLabels: Record<Exclude<VehicleOwnership, "">, string> = {
  current: "Current Vehicle",
  previous: "Previous Vehicle",
};

type Props = {
  courts: string[];
  court: string;
  /** Optional only when showCourtSelector is false (e.g. profile sections). */
  onCourtChange?: (court: string) => void;
  query: string;
  onQueryChange: (query: string) => void;
  onSubmit: () => void;
  /** Overrides for reuse on other sections (e.g. vehicles). */
  queryLabel?: string;
  queryPlaceholder?: string;
  idPrefix?: string;
  showCourtSelector?: boolean;
  /** When set, adds Current/Previous Vehicle choices to the court dropdown. */
  ownership?: VehicleOwnership;
  onOwnershipChange?: (ownership: VehicleOwnership) => void;
};

/** Court-name picker plus person-name / case-number search, matching the Courts dashboard. */
export function RecordSearchControls({ courts, court, onCourtChange, query, onQueryChange, onSubmit, queryLabel = "Case number or offense", queryPlaceholder = "Search case number or offense…", idPrefix = "record", showCourtSelector = true, ownership = "", onOwnershipChange }: Props) {
  const [selectorOpen, setSelectorOpen] = useState(false);
  const pickCourt = (name: string) => {
    onOwnershipChange?.("");
    onCourtChange?.(name);
    setSelectorOpen(false);
  };
  const pickOwnership = (value: Exclude<VehicleOwnership, "">) => {
    onCourtChange?.("");
    onOwnershipChange?.(value);
    setSelectorOpen(false);
  };
  return (
    <div className={`mt-4 grid max-w-3xl gap-4 ${showCourtSelector ? "sm:grid-cols-2" : ""}`}>
      {showCourtSelector && <div className="min-w-0 space-y-2">
        <Label htmlFor="record-court-selector">Court Names</Label>
        <Popover open={selectorOpen} onOpenChange={setSelectorOpen}>
          <PopoverTrigger asChild>
            <Button
              id={`${idPrefix}-court-selector`}
              variant="outline"
              role="combobox"
              aria-expanded={selectorOpen}
              aria-label="Court Names"
              className="w-full justify-between"
            >
              <span className="truncate">{court || (ownership ? ownershipLabels[ownership] : "") || "All courts"}</span>
              <ChevronsUpDown className="ml-2 size-4 shrink-0 text-muted-foreground" />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-[var(--radix-popover-trigger-width)] p-0">
            <Command>
              <CommandInput placeholder="Search court names…" aria-label="Search court names" />
              <CommandList>
                <CommandEmpty>No courts found.</CommandEmpty>
                <CommandGroup>
                  <CommandItem
                    value="All courts"
                    onSelect={() => pickCourt("")}
                  >
                    <Check className={!court && !ownership ? "size-4" : "size-4 invisible"} />
                    All courts
                  </CommandItem>
                  {onOwnershipChange && (["current", "previous"] as const).map((value) => (
                    <CommandItem
                      key={value}
                      value={ownershipLabels[value]}
                      onSelect={() => pickOwnership(value)}
                    >
                      <Check className={ownership === value ? "size-4" : "size-4 invisible"} />
                      {ownershipLabels[value]}
                    </CommandItem>
                  ))}
                  {courts.map((name) => (
                    <CommandItem
                      key={name}
                      value={name}
                      onSelect={() => pickCourt(name)}
                    >
                      <Check className={court === name ? "size-4" : "size-4 invisible"} />
                      {name}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
      </div>}
      <div className="min-w-0 space-y-2">
        <Label htmlFor={`${idPrefix}-case-search`}>{queryLabel}</Label>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          <Input
            id={`${idPrefix}-case-search`}
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder={queryPlaceholder}
          />
          <Button type="submit" disabled={!court && !ownership && !query.trim()}>
            Search
          </Button>
        </form>
      </div>
    </div>
  );
}
