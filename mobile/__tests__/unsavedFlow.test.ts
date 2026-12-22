import { Alert, AlertButton } from "react-native";

import { createWorkout } from "../src/api/workouts";
import { askAboutUnsaved, keepUnsaved } from "../src/session/unsaved";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);
jest.mock("../src/api/bodyMetrics", () => ({ fetchBodyMetrics: () => Promise.resolve([]) }));
jest.mock("../src/api/workouts", () => ({
  createWorkout: jest.fn(),
  newClientId: () => "id-generado",
}));

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

test("el entreno sigue apartado hasta que se guarda de verdad", async () => {
  const alerts: { title: string; buttons?: AlertButton[] }[] = [];
  jest.spyOn(Alert, "alert").mockImplementation((title, _message, buttons) => {
    alerts.push({ title: title ?? "", buttons });
  });
  const create = createWorkout as jest.Mock;
  create.mockRejectedValueOnce(new Error("500")).mockResolvedValueOnce({ id: 1 });
  const save = () => alerts[alerts.length - 1].buttons![1].onPress!();

  await keepUnsaved({
    day: "2026-12-21",
    formTarget: null,
    formRows: [
      {
        exercise: {
          exercise_id: 1,
          exercise_name: "x",
          unit: "kg",
          target_sets: 1,
          order: 0,
          superset_group: null,
        },
        sets: [{ id: 1, weight: "40", reps: "8" }],
      },
    ],
    notes: "",
    clientId: null,
    segmentStart: null,
    lastSetAt: null,
  });

  await askAboutUnsaved();
  save();
  await flush();
  expect(alerts[alerts.length - 1].title).toBe("No se pudo guardar");

  await askAboutUnsaved();
  save();
  await flush();
  expect(create).toHaveBeenCalledTimes(2);
  expect(create.mock.calls[1][0]).toMatchObject({ client_id: "id-generado", date: "2026-12-21" });

  const shown = alerts.length;
  await askAboutUnsaved();
  expect(alerts.length).toBe(shown);
});
