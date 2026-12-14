import { describe, expect, it } from "vitest";
import { formatDistance } from "./attendance";

describe("formatDistance", () => {
  it.each([
    [0, "0 m"],
    [204.6, "205 m"],
    [999.4, "999 m"],
    [1000, "1 km"],
    [1500, "1,5 km"],
    [12345, "12,3 km"],
  ])("%s m → %s", (meters, label) => expect(formatDistance(meters)).toBe(label));
});
