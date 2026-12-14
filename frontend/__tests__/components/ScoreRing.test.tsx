import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import ScoreRing from "@/components/ScoreRing";

/** The colored arc: the second circle (the first is the grey track). */
function arcColor(container: HTMLElement): string | null {
  return container.querySelectorAll("circle")[1].getAttribute("stroke");
}

describe("ScoreRing", () => {
  it("shows the score out of 100 for screen readers too", () => {
    render(<ScoreRing score={82} />);

    expect(screen.getByRole("img", { name: "ATS score 82 out of 100" })).toBeInTheDocument();
    expect(screen.getByText("82")).toBeInTheDocument();
  });

  it("keeps the score between 0 and 100", () => {
    const { rerender } = render(<ScoreRing score={140} />);
    expect(screen.getByText("100")).toBeInTheDocument();

    rerender(<ScoreRing score={-5} />);
    expect(screen.getByText("0")).toBeInTheDocument();
  });

  it.each([
    [75, "var(--green)"],
    [74, "var(--amber)"],
    [50, "var(--amber)"],
    [49, "var(--red)"],
  ])("colors a score of %i with %s", (score, color) => {
    const { container } = render(<ScoreRing score={score} />);
    expect(arcColor(container)).toBe(color);
  });

  it("fills the ring in proportion to the score", () => {
    const { container, rerender } = render(<ScoreRing score={100} />);
    const arc = () => container.querySelectorAll("circle")[1];
    expect(Number(arc().getAttribute("stroke-dashoffset"))).toBeCloseTo(0);

    rerender(<ScoreRing score={0} />);
    expect(arc().getAttribute("stroke-dashoffset")).toBe(arc().getAttribute("stroke-dasharray"));
  });
});
