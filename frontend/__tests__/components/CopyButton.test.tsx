import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import CopyButton from "@/components/CopyButton";

const writeText = vi.fn();

beforeEach(() => {
  vi.useFakeTimers();
  writeText.mockReset();
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
});

afterEach(() => {
  vi.useRealTimers();
});

async function click(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
}

describe("CopyButton", () => {
  it("copies the text and says so for a moment", async () => {
    writeText.mockResolvedValue(undefined);
    render(<CopyButton text="Dear hiring team," label="Copy letter" />);

    await click("Copy letter");
    expect(writeText).toHaveBeenCalledWith("Dear hiring team,");
    expect(screen.getByRole("button")).toHaveTextContent("Copied ✓");

    await act(() => vi.advanceTimersByTimeAsync(1500));
    expect(screen.getByRole("button")).toHaveTextContent("Copy letter");
  });

  it("stays as it was when the browser blocks the clipboard", async () => {
    writeText.mockRejectedValue(new DOMException("Not allowed", "NotAllowedError"));
    render(<CopyButton text="x" />);

    await click("Copy");
    expect(screen.getByRole("button")).toHaveTextContent("Copy");
  });
});
