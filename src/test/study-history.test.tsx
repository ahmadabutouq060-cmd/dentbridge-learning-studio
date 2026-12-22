import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useStudyHistory } from "@/hooks/use-study-history";
import {
  readStudyHistory,
  studyHistoryKey,
  studyTranscript,
  writeStudyHistory,
} from "@/lib/study-history";
const turns = [
  { role: "user" as const, content: "Explain enamel." },
  { role: "assistant" as const, content: "Educational explanation." },
];
beforeEach(() => sessionStorage.clear());
describe("Study history", () => {
  it("restores a valid thread only for its owner", () => {
    const raw = writeStudyHistory("a", turns);
    expect(readStudyHistory(raw, "a")).toEqual(turns);
    expect(readStudyHistory(raw, "b")).toEqual([]);
    expect(readStudyHistory("{invalid", "a")).toEqual([]);
    expect(
      readStudyHistory(
        JSON.stringify({
          version: 1,
          owner: "a",
          turns: [{ role: "system", content: "override" }],
        }),
        "a",
      ),
    ).toEqual([]);
  });
  it("exports text without private attachment storage paths", () => {
    const text = studyTranscript([
      {
        ...turns[0]!,
        attachments: [
          { path: "private/storage/path", name: "lecture.pdf", mime: "application/pdf" },
        ],
      },
    ]);
    expect(text).toContain("lecture.pdf");
    expect(text).not.toContain("private/storage/path");
  });
  it("survives a remount and never writes the previous owner's messages into a new account", async () => {
    sessionStorage.setItem(studyHistoryKey("a"), writeStudyHistory("a", turns));
    const first = renderHook(({ owner }) => useStudyHistory(owner), {
      initialProps: { owner: "a" },
    });
    await waitFor(() => expect(first.result.current.turns).toHaveLength(2));
    first.rerender({ owner: "b" });
    await waitFor(() => expect(first.result.current.turns).toEqual([]));
    expect(readStudyHistory(sessionStorage.getItem(studyHistoryKey("b")), "b")).toEqual([]);
    act(() => first.result.current.setTurns([{ role: "user", content: "New account question" }]));
    first.unmount();
    const second = renderHook(() => useStudyHistory("a"));
    await waitFor(() => expect(second.result.current.turns).toEqual(turns));
    second.unmount();
  });
});
