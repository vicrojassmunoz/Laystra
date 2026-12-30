import { draftDay, parseDraft } from "../src/session/SessionContext";

jest.mock("../src/motion/motion", () => ({ haptic: {} }));
jest.mock("expo-notifications", () => ({ setNotificationHandler: jest.fn() }));
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock")
);

const draft = (extra: object = {}) =>
  JSON.stringify({ savedAt: Date.now(), formRows: [], savedSummaries: [], ...extra });

describe("session draft restore", () => {
  it("reads a minimal draft with safe defaults", () => {
    expect(parseDraft(draft())).toMatchObject({ startedAt: null, restEndAt: null, notes: "" });
  });

  it("keeps the gym; an older draft has none", () => {
    expect(parseDraft(draft({ gymId: 2 }))!.gymId).toBe(2);
    expect(parseDraft(draft())!.gymId).toBeNull();
  });

  it("ignores broken, malformed or stale drafts", () => {
    expect(parseDraft(null)).toBeNull();
    expect(parseDraft("{nope")).toBeNull();
    expect(parseDraft(draft({ formRows: "x" }))).toBeNull();
    expect(parseDraft(draft({ savedAt: Date.now() - 19 * 60 * 60 * 1000 }))).toBeNull();
  });

  it("takes the day from the draft key", () => {
    const parsed = parseDraft(draft({ draftKey: "2026-12-18|3|1:4:null" }));
    expect(draftDay(parsed!)).toBe("2026-12-18");
  });
});
