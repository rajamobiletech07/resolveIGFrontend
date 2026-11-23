import { describe, expect, it } from "vitest";
import { cell, humanize, num, pct, routeLabel, routeTone } from "./format";

describe("format", () => {
  it("labels routes and picks status tones", () => {
    expect(routeLabel("l2_escalation")).toBe("L2 escalation");
    expect(routeTone("l2_escalation")).toBe("warn");
    expect(routeTone("l1_guided")).toBe("ok");
    expect(routeLabel(null)).toBe("—");
    expect(routeLabel("something_new")).toBe("something_new");
  });
  it("formats numbers and cells", () => {
    expect(num(0.8234)).toBe("0.82");
    expect(num(null)).toBe("—");
    expect(pct(90.9, 1)).toBe("90.9%");
    expect(cell(true)).toBe("yes");
    expect(cell({ a: 1 })).toBe('{"a":1}');
    expect(cell("")).toBe("—");
    expect(humanize("route_correct")).toBe("Route correct");
  });
});
