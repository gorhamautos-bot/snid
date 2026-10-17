import { useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from "@/components/ui/command";

type Props = {
  courts: string[];
  court: string;
  onCourtChange: (court: string) => void;
  query: string;
  onQueryChange: (query: string) => void;
  onSubmit: () => void;
};

/** Court-name picker plus person-name / case-number search, matching the Courts dashboard. */
export function RecordSearchControls({ courts, court, onCourtChange, query, onQueryChange, onSubmit }: Props) {
  const [selectorOpen, setSelectorOpen] = useState(false);
  return (
    <div className="mt-4 grid max-w-3xl gap-4 sm:grid-cols-2">
      <div className="min-w-0 space-y-2">
        <Label htmlFor="record-court-selector">Court Names</Label>
        <Popover open={selectorOpen} onOpenChange={setSelectorOpen}>
          <PopoverTrigger asChild>
            <Button
              id="record-court-selector"
              variant="outline"
              role="combobox"
              aria-expanded={selectorOpen}
              aria-label="Court Names"
              className="w-full justify-between"
            >
              <span className="truncate">{court || "All courts"}</span>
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
                    onSelect={() => {
                      onCourtChange("");
                      setSelectorOpen(false);
                    }}
                  >
                    <Check className={!court ? "size-4" : "size-4 invisible"} />
                    All courts
                  </CommandItem>
                  {courts.map((name) => (
                    <CommandItem
                      key={name}
                      value={name}
                      onSelect={() => {
                        onCourtChange(name);
                        setSelectorOpen(false);
                      }}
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
      </div>
      <div className="min-w-0 space-y-2">
        <Label htmlFor="record-case-search">Person name or case number</Label>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
        >
          <Input
            id="record-case-search"
            type="search"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            placeholder="Search person name or case number…"
          />
          <Button type="submit" disabled={!court && !query.trim()}>
            Search
          </Button>
        </form>
      </div>
    </div>
  );
}
