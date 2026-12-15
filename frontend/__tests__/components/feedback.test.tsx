import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import HelpfulPrompt from "@/components/HelpfulPrompt";
import RateApp from "@/components/RateApp";
import { setLoginToken } from "@/lib/api";

const fetchMock = vi.fn();

function reply(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function sent(): { url: string; body: Record<string, unknown>; headers: Record<string, string> } {
  const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  return {
    url,
    body: JSON.parse(init.body as string) as Record<string, unknown>,
    headers: init.headers as Record<string, string>,
  };
}

async function click(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal("fetch", fetchMock);
  setLoginToken(null);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("HelpfulPrompt", () => {
  it("sends only the tool and the thumb, then thanks the person", async () => {
    fetchMock.mockResolvedValue(reply(201, { saved: true }));
    render(<HelpfulPrompt tool="analysis" />);

    await click("Yes, this was helpful");

    expect(sent().url).toMatch(/\/feedback\/helpful$/);
    expect(sent().body).toEqual({ tool: "analysis", helpful: true, platform: "web" });
    expect(screen.getByRole("status")).toHaveTextContent("Thanks for the feedback!");
  });

  it("sends the login token when logged in", async () => {
    fetchMock.mockResolvedValue(reply(201, { saved: true }));
    setLoginToken("login-token");
    render(<HelpfulPrompt tool="roadmap" />);

    await click("No, this was not helpful");
    expect(sent().headers.Authorization).toBe("Bearer login-token");
    expect(sent().body.helpful).toBe(false);
  });

  it("shows the server's message and asks again when the vote fails", async () => {
    fetchMock.mockResolvedValue(reply(429, { detail: "Too many votes today." }));
    render(<HelpfulPrompt tool="interview" />);

    await click("Yes, this was helpful");
    expect(screen.getByRole("alert")).toHaveTextContent("Too many votes today.");
    expect(screen.getByText("Was this helpful?")).toBeInTheDocument();
  });
});

describe("RateApp", () => {
  it("keeps Submit off until a star is chosen", () => {
    render(<RateApp />);
    expect(screen.getByRole("button", { name: "Submit" })).toBeDisabled();
  });

  it("sends the stars and the trimmed comment, then says thank you", async () => {
    fetchMock.mockResolvedValue(reply(201, { saved: true }));
    render(<RateApp />);

    fireEvent.click(screen.getByRole("radio", { name: "4 stars, Good" }));
    expect(screen.getByRole("radio", { name: "4 stars, Good" })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    fireEvent.change(screen.getByLabelText(/Comment/), { target: { value: "  Very useful  " } });
    await click("Submit");

    expect(sent().url).toMatch(/\/feedback\/rating$/);
    expect(sent().body).toEqual({ rating: 4, comment: "Very useful", platform: "web" });
    expect(screen.getByRole("status")).toHaveTextContent("Thank you for rating the app!");
  });

  it("sends no comment when it is blank", async () => {
    fetchMock.mockResolvedValue(reply(201, { saved: true }));
    render(<RateApp />);

    fireEvent.click(screen.getByRole("radio", { name: "5 stars, Excellent" }));
    await click("Submit");
    expect(sent().body.comment).toBeNull();
  });

  it("shows the message when today's rating is already in", async () => {
    fetchMock.mockResolvedValue(
      reply(409, { detail: "You've already rated the app today. Thank you!" }),
    );
    render(<RateApp />);

    fireEvent.click(screen.getByRole("radio", { name: "1 star, Very bad" }));
    await click("Submit");
    expect(screen.getByRole("alert")).toHaveTextContent(/already rated the app today/);
  });
});
