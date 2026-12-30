import { computePrFlags } from "../src/utils/pr";
import { equalizeSupersetRounds, groupBySuperset, inRounds, linkSuperset, validSupersetGroups } from "../src/utils/superset";
import { countdownLabel, daysLabel, daysUntil } from "../src/utils/events";
import { formatDuration } from "../src/utils/duration";

const row = (sets: [string, string][], unit = "kg") => ({
  exerciseId: 1,
  unit,
  sets: sets.map(([weight, reps], i) => ({ id: i + 1, weight, reps })),
});

describe("computePrFlags", () => {
  const best = new Map([["1|", { weight: 45, unit: "kg", volumeKg: 400 }]]);

  it("marks only the best set of the session", () => {
    const flags = computePrFlags([row([["49", "5"], ["50", "5"]])], best, null);
    expect(flags.get(1)).toEqual({ weight: false, volume: false });
    expect(flags.get(2)).toEqual({ weight: true, volume: false });
  });

  it("accepts a decimal comma and flags volume", () => {
    const flags = computePrFlags([row([["42,5", "10"]])], best, null);
    expect(flags.get(1)).toEqual({ weight: false, volume: true });
  });

  it("flags nothing without history", () => {
    const flags = computePrFlags([row([["100", "5"]])], new Map(), null);
    expect(flags.get(1)).toEqual({ weight: false, volume: false });
  });
});

describe("superset", () => {
  type Row = { id: number; group: number | null; sets: number[] };
  const rows: Row[] = [
    { id: 1, group: 7, sets: [0, 0, 0] },
    { id: 2, group: 7, sets: [0] },
    { id: 3, group: null, sets: [0] },
  ];

  it("groups contiguous members and leaves singles alone", () => {
    expect(groupBySuperset(rows, (r) => r.group).map((g) => g.type)).toEqual(["group", "single"]);
  });

  it("equalizes rounds inside a block", () => {
    const result = equalizeSupersetRounds(
      rows,
      (r) => r.group,
      (r) => r.sets,
      (r, sets) => ({ ...r, sets }),
      () => 0
    );
    expect(result.map((r) => r.sets.length)).toEqual([3, 3, 1]);
  });

  it("links loose exercises: contiguous, new group, same rounds", () => {
    const link = (indices: number[]) =>
      linkSuperset([...rows, { id: 4, group: null, sets: [1] }, { id: 5, group: null, sets: [1, 1] }], indices,
        (r) => r.group, (r, group) => ({ ...r, group }), (r) => r.sets, (r, sets) => ({ ...r, sets }), () => 0);
    expect(link([4, 2]).map((r) => [r.id, r.group, r.sets])).toEqual([
      [1, 7, [0, 0, 0]], [2, 7, [0, 0, 0]], [3, 8, [0, 0]], [5, 8, [1, 1]], [4, null, [1]],
    ]);
    expect(link([4])[4].group).toBeNull();
  });

  it("reads a superset round by round, drops with their set", () => {
    const set = (id: string, group: number | null, drop = false) => ({ id, ex: id.charCodeAt(0), group, drop });
    const sets = [set("a1", 1), set("a1b", 1, true), set("a2", 1), set("b1", 1), set("c1", null)];
    const read = inRounds(sets, (s) => s.group, (s) => s.ex, (s) => s.drop);
    expect(read.map((r) => r.set.id)).toEqual(["a1", "a1b", "b1", "a2", "c1"]);
    expect(read.map((r) => r.partner)).toEqual([null, null, 97, null, null]);
  });

  it("drops groups left with a single exercise", () => {
    const valid = validSupersetGroups([
      { exerciseId: 1, group: 7, hasSets: true },
      { exerciseId: 2, group: 7, hasSets: false },
    ]);
    expect(valid.size).toBe(0);
  });
});

describe("dates and durations", () => {
  it("counts days across a month boundary", () => {
    expect(daysUntil("2027-01-02", "2026-12-30")).toBe(3);
    expect(countdownLabel(1)).toBe("falta 1 día");
    expect([12, 1, 0, -1, -3].map(daysLabel)).toEqual(["12 días", "Mañana", "Hoy", "Ayer", "Hace 3 días"]);
  });

  it("formats durations", () => {
    expect(formatDuration(null)).toBeNull();
    expect(formatDuration(3900)).toBe("1 h 05 min");
  });
});
