import { restBefore } from "../src/utils/rest";

describe("restBefore", () => {
  it("cuenta los segundos desde la última serie", () => {
    expect(restBefore(10_000, 110_400)).toBe(100);
  });

  it("sin serie anterior no hay dato", () => {
    expect(restBefore(null, 110_000)).toBeNull();
  });

  it("descarta huecos de más de una hora", () => {
    expect(restBefore(0, 3_601_000)).toBeNull();
  });
});
