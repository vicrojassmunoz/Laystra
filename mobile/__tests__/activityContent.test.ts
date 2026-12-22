import { buildActivityContent, findNextSet } from "../src/liveActivity/content";
import type { ExerciseDraft } from "../src/session/SessionContext";

function row(name: string, reps: string[], group: number | null = null): ExerciseDraft {
  return {
    exercise: { exercise_name: name, superset_group: group } as ExerciseDraft["exercise"],
    sets: reps.map((r, i) => ({ id: i, weight: "", reps: r })),
  };
}

const base = {
  startedAt: 1_000,
  paused: false,
  restEndAt: null,
  lastSetAt: null,
  restSeconds: 90,
  rows: [row("Sentadilla", ["8", "8", "", ""])],
  saved: false,
  now: 10_000,
};

describe("findNextSet", () => {
  it("devuelve la primera serie sin reps", () => {
    expect(findNextSet([row("A", ["8"]), row("B", ["8", ""])])).toMatchObject({ setNumber: 2 });
  });

  it("en una super-serie alterna entre ejercicios", () => {
    const next = findNextSet([row("A", ["8", ""], 1), row("B", ["", ""], 1)]);
    expect(next?.row.exercise.exercise_name).toBe("B");
    expect(next?.setNumber).toBe(1);
  });

  it("es null cuando está todo rellenado", () => {
    expect(findNextSet([row("A", ["8"])])).toBeNull();
  });
});

describe("buildActivityContent", () => {
  it("sin cronómetro no hay actividad", () => {
    expect(buildActivityContent({ ...base, startedAt: null })).toBeNull();
  });

  it("descansando: cuenta desde la última serie", () => {
    expect(buildActivityContent({ ...base, lastSetAt: 5_000, restEndAt: 95_000 })).toMatchObject({
      phase: "rest",
      title: "Sentadilla",
      detail: "Serie 3 de 4",
      restStartAt: 5_000,
      restEndAt: 95_000,
      restTotal: "1:30",
      restOver: false,
    });
  });

  it("descanso cumplido", () => {
    expect(buildActivityContent({ ...base, restEndAt: 9_000 })).toMatchObject({ phase: "ready", restOver: true });
  });

  it("en pausa no hay cuenta atrás", () => {
    expect(buildActivityContent({ ...base, paused: true, restEndAt: 95_000 })).toMatchObject({
      phase: "paused",
      restEndAt: 0,
    });
  });

  it("guardado", () => {
    expect(buildActivityContent({ ...base, saved: true })).toMatchObject({ title: "Entreno guardado", detail: "" });
  });
});
