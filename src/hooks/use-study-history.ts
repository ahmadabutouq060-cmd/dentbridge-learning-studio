import { useCallback, useEffect, useState, type SetStateAction } from "react";
import {
  readStudyHistory,
  studyHistoryKey,
  writeStudyHistory,
  type StudyTurn,
} from "@/lib/study-history";

/** Session storage survives a reload, is tab-local and never merges two accounts. */
export function useStudyHistory(owner: string | undefined) {
  const [saved, setSaved] = useState<{
    owner: string | undefined;
    turns: StudyTurn[];
    ready: boolean;
  }>({ owner: undefined, turns: [], ready: false });
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    setStorageError(false);
    let turns: StudyTurn[] = [];
    if (owner) {
      try {
        turns = readStudyHistory(sessionStorage.getItem(studyHistoryKey(owner)), owner);
      } catch {
        setStorageError(true);
      }
    }
    setSaved({ owner, turns, ready: true });
  }, [owner]);
  useEffect(() => {
    if (!owner || saved.owner !== owner || !saved.ready) return;
    try {
      sessionStorage.setItem(studyHistoryKey(owner), writeStudyHistory(owner, saved.turns));
    } catch {
      setStorageError(true);
    }
  }, [owner, saved]);
  const setTurns = useCallback(
    (action: SetStateAction<StudyTurn[]>) => {
      setSaved((previous) => {
        const current = previous.owner === owner ? previous.turns : [];
        return {
          owner,
          ready: true,
          turns: (typeof action === "function" ? action(current) : action).slice(-60),
        };
      });
    },
    [owner],
  );
  return {
    turns: saved.owner === owner ? saved.turns : [],
    setTurns,
    ready: saved.ready && saved.owner === owner,
    storageError,
  };
}
