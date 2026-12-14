import { privacyPolicyUrl } from "../links";

describe("privacyPolicyUrl", () => {
  it("points at the website's /privacy page", () => {
    expect(privacyPolicyUrl("https://example.com")).toBe("https://example.com/privacy");
  });

  it("is null without a website address, so the link can be hidden", () => {
    expect(privacyPolicyUrl(null)).toBeNull();
    expect(privacyPolicyUrl("")).toBeNull();
  });
});
