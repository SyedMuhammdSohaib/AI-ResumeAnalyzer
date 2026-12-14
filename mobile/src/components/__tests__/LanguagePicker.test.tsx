import { fireEvent, render, screen } from "@testing-library/react-native";

import LanguagePicker from "@/components/LanguagePicker";

describe("LanguagePicker", () => {
  it("shows every language and marks the chosen one", async () => {
    await render(<LanguagePicker value="Roman Urdu" onChange={jest.fn()} />);

    const chips = screen.getAllByRole("radio");
    expect(chips.map((chip) => chip.props.accessibilityState.selected)).toEqual([
      false,
      true,
      false,
      false,
    ]);
    for (const name of ["English", "Roman Urdu", "Urdu", "Hindi"]) {
      expect(screen.getByText(name)).toBeTruthy();
    }
  });

  it("reports the language that was tapped", async () => {
    const onChange = jest.fn();
    await render(<LanguagePicker value="English" onChange={onChange} />);

    await fireEvent.press(screen.getByText("Hindi"));
    expect(onChange).toHaveBeenCalledWith("Hindi");
  });

  it("ignores taps while disabled", async () => {
    const onChange = jest.fn();
    await render(<LanguagePicker value="English" onChange={onChange} disabled />);

    await fireEvent.press(screen.getByText("Urdu"));
    expect(onChange).not.toHaveBeenCalled();
  });
});
