// @vitest-environment jsdom
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import SavedAnswers from "../components/SavedAnswers";
import { updateMyProfile } from "../services/userService";

vi.mock("../services/userService", () => ({ updateMyProfile: vi.fn() }));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

const existing = [{ question: "Visa?", answer: "No" }];

test("adds an answer and keeps the existing ones", async () => {
  updateMyProfile.mockResolvedValue(null);
  const onChange = vi.fn();
  render(<SavedAnswers answers={existing} onChange={onChange} />);
  fireEvent.change(screen.getByLabelText("Question"), { target: { value: "Notice period" } });
  fireEvent.change(screen.getByLabelText("Answer"), { target: { value: "30 days" } });
  fireEvent.click(screen.getByText("Add"));
  await waitFor(() => expect(onChange).toHaveBeenCalled());
  expect(updateMyProfile).toHaveBeenCalledWith({
    autoApply: { answers: [...existing, { question: "Notice period", answer: "30 days" }] },
  });
});

test("shows an error and keeps the draft when saving fails", async () => {
  updateMyProfile.mockRejectedValue(new Error("offline"));
  render(<SavedAnswers answers={[]} onChange={vi.fn()} />);
  fireEvent.change(screen.getByLabelText("Question"), { target: { value: "Q" } });
  fireEvent.change(screen.getByLabelText("Answer"), { target: { value: "A" } });
  fireEvent.click(screen.getByText("Add"));
  await screen.findByText(/could not save: offline/i);
  expect(screen.getByLabelText("Question").value).toBe("Q");
});
