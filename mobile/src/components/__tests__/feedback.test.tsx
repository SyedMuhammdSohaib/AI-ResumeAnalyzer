import { fireEvent, render, screen } from "@testing-library/react-native";

import HelpfulPrompt from "@/components/HelpfulPrompt";
import RateApp from "@/components/RateApp";
import { sendHelpful, sendRating } from "@/lib/feedback";

// The login token comes from Supabase: a guest here, so no Authorization header.
jest.mock("@/lib/supabase", () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: null } }) } },
}));

// lucide-react-native ships only ES modules, which Jest here does not load. Icons don't matter.
jest.mock("lucide-react-native", () => ({
  Star: () => null,
  ThumbsDown: () => null,
  ThumbsUp: () => null,
}));

const fetchMock = jest.fn();

function reply(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

beforeEach(() => {
  fetchMock.mockReset();
  globalThis.fetch = fetchMock as unknown as typeof fetch;
});

function sentBody(): Record<string, unknown> {
  const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
  return JSON.parse(init.body as string) as Record<string, unknown>;
}

describe("feedback API", () => {
  it("sends a rating with a trimmed comment", async () => {
    fetchMock.mockResolvedValue(reply(201, { saved: true }));
    await sendRating(4, "  Great app  ");

    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/feedback\/rating$/);
    expect(sentBody()).toEqual({ rating: 4, comment: "Great app", platform: "android" });
  });

  it("sends no comment when it is blank", async () => {
    fetchMock.mockResolvedValue(reply(201, { saved: true }));
    await sendRating(5, "   ");
    expect(sentBody().comment).toBeNull();
  });

  it("sends only the tool name and the thumb for a vote", async () => {
    fetchMock.mockResolvedValue(reply(201, { saved: true }));
    await sendHelpful("cover_letter", false);

    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/feedback\/helpful$/);
    expect(sentBody()).toEqual({
      tool: "cover_letter",
      helpful: false,
      platform: "android",
    });
  });
});

describe("HelpfulPrompt", () => {
  it("thanks the person after a vote", async () => {
    fetchMock.mockResolvedValue(reply(201, { saved: true }));
    await render(<HelpfulPrompt tool="analysis" />);

    await fireEvent.press(screen.getByLabelText("Yes, this was helpful"));
    expect(await screen.findByText("Thanks for the feedback!")).toBeTruthy();
    expect(sentBody()).toEqual({ tool: "analysis", helpful: true, platform: "android" });
  });

  it("shows the server's message when the vote fails", async () => {
    fetchMock.mockResolvedValue(reply(429, { detail: "Too many votes today." }));
    await render(<HelpfulPrompt tool="roadmap" />);

    await fireEvent.press(screen.getByLabelText("No, this was not helpful"));
    expect(await screen.findByText(/Too many votes today/)).toBeTruthy();
    expect(screen.getByText("Was this helpful?")).toBeTruthy();
  });
});

describe("RateApp", () => {
  it("keeps Submit off until a star is chosen", async () => {
    await render(<RateApp />);

    await fireEvent.press(screen.getByText("Submit"));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.getByText("Tap a star to rate")).toBeTruthy();
  });

  it("sends the stars and comment, then says thank you", async () => {
    fetchMock.mockResolvedValue(reply(201, { saved: true }));
    await render(<RateApp />);

    await fireEvent.press(screen.getByLabelText("4 stars, Good"));
    await fireEvent.changeText(screen.getByLabelText("Comment (optional)"), "Nice");
    await fireEvent.press(screen.getByText("Submit"));

    expect(await screen.findByText("Thank you for rating the app!")).toBeTruthy();
    expect(sentBody()).toEqual({ rating: 4, comment: "Nice", platform: "android" });
  });

  it("shows the message when today's rating is already in", async () => {
    fetchMock.mockResolvedValue(
      reply(409, { detail: "You've already rated the app today. Thank you!" }),
    );
    await render(<RateApp />);

    await fireEvent.press(screen.getByLabelText("1 star, Very bad"));
    await fireEvent.press(screen.getByText("Submit"));
    expect(await screen.findByText(/already rated the app today/)).toBeTruthy();
  });
});
