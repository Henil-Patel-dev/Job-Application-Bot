import { expect, test } from "vitest";
import { changedAnswers } from "../utils/answers";

test("remembers only what the user typed or changed", () => {
  const original = [{ label: "Email", value: "a@x.com" }, { label: "Visa", value: "" }, { label: "Notice", value: "2w" }];
  const edited = [
    { label: "Email", value: "a@x.com" }, { label: "Visa", value: "No" }, { label: "Notice", value: "30 days" },
    { label: "Resume", value: "Resume attached", fieldType: "file" }, { label: "Blank", value: "  " },
  ];
  expect(changedAnswers(original, edited)).toEqual([{ label: "Visa", value: "No" }, { label: "Notice", value: "30 days" }]);
});
