import { readCache, saveInCache } from "../src/offline/net";
import AsyncStorage from "@react-native-async-storage/async-storage";

jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

test("la copia local cambia o añade el elemento guardado", async () => {
  await saveInCache("exercises", { id: 1 });
  expect(await readCache("exercises")).toBeNull();
  await AsyncStorage.setItem("laystra.cache.v1.exercises", JSON.stringify([{ id: 1 }, { id: 2 }]));
  await saveInCache("exercises", { id: 1, equipment: "dumbbells" });
  await saveInCache("exercises", { id: 3 });
  expect(await readCache("exercises")).toEqual([{ id: 1, equipment: "dumbbells" }, { id: 2 }, { id: 3 }]);
});
