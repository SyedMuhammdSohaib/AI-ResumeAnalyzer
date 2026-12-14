import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ResumeProvider } from "@/components/ResumeContext";
import ResumeInput from "@/components/ResumeInput";

function renderInput(props: Parameters<typeof ResumeInput>[0] = {}) {
  const view = render(
    <ResumeProvider>
      <ResumeInput {...props} />
    </ResumeProvider>,
  );
  const fileInput = view.container.querySelector<HTMLInputElement>('input[type="file"]');
  return { ...view, fileInput };
}

function fileOf(name: string, size = 2048): File {
  const file = new File(["x"], name);
  Object.defineProperty(file, "size", { value: size });
  return file;
}

function choose(input: HTMLInputElement, file: File) {
  fireEvent.change(input, { target: { files: [file] } });
}

describe("ResumeInput", () => {
  it("asks for a resume until one is chosen", () => {
    renderInput();
    expect(screen.getByText(/Drop your resume here/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows the name and size of a good file", () => {
    const { fileInput } = renderInput();
    choose(fileInput!, fileOf("Sohaib CV.pdf", 150 * 1024));

    expect(screen.getByText("Sohaib CV.pdf")).toBeInTheDocument();
    expect(screen.getByText("(150 KB)")).toBeInTheDocument();
  });

  it("refuses an old .doc file with a clear message", () => {
    const { fileInput } = renderInput();
    choose(fileInput!, fileOf("cv.doc"));

    expect(screen.getByRole("alert")).toHaveTextContent(/Old Word \(\.doc\) files are not supported/);
    expect(screen.getByText(/Drop your resume here/)).toBeInTheDocument();
  });

  it("refuses a file over 5 MB", () => {
    const { fileInput } = renderInput();
    choose(fileInput!, fileOf("cv.pdf", 6 * 1024 * 1024));

    expect(screen.getByRole("alert")).toHaveTextContent("File is too large (max 5 MB).");
  });

  it("clears the error when a good file is chosen next", () => {
    const { fileInput } = renderInput();
    choose(fileInput!, fileOf("notes.txt"));
    expect(screen.getByRole("alert")).toBeInTheDocument();

    choose(fileInput!, fileOf("cv.docx"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByText("cv.docx")).toBeInTheDocument();
  });

  it("accepts a dropped file", () => {
    renderInput();
    fireEvent.drop(screen.getByRole("button"), {
      dataTransfer: { files: [fileOf("dropped.pdf")] },
    });

    expect(screen.getByText("dropped.pdf")).toBeInTheDocument();
  });

  it("keeps what is typed in the job description", () => {
    renderInput({ jdHint: "required for this tool" });
    const jd = screen.getByLabelText(/Job description/);

    fireEvent.change(jd, { target: { value: "Frontend Developer, React" } });
    expect(jd).toHaveValue("Frontend Developer, React");
    expect(screen.getByText("(required for this tool)")).toBeInTheDocument();
  });

  it("can hide the upload area", () => {
    const { fileInput } = renderInput({ showUpload: false });
    expect(fileInput).toBeNull();
    expect(screen.getByLabelText(/Job description/)).toBeInTheDocument();
  });
});
