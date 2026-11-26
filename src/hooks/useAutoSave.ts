import { useState, useEffect } from "react";
export type SaveStatus = "idle" | "waiting" | "saving" | "saved" | "error";

export const useAutoSave = <T,>(
  data: T | null,
  onSave: (data: T) => Promise<void> | void,
  delay: number = 1500, // 1.5 second delay
) => {
  const [status, setStatus] = useState<SaveStatus>("idle");
  const [savedAt, setSavedAt] = useState<Date | null>(null);

  // The debounce effect
  useEffect(() => {
    if (!data) return;

    // Set status to 'waiting' as soon as data changes
    setStatus("waiting");

    let resetHandler: ReturnType<typeof setTimeout> | undefined;
    const handler = setTimeout(async () => {
      setStatus("saving");
      try {
        await onSave(data);
        setStatus("saved");
        setSavedAt(new Date());
        resetHandler = setTimeout(() => setStatus("idle"), 3000);
      } catch (error) {
        console.error("Autosave failed:", error);
        setStatus("error");
      }
    }, delay);

    // Cleanup by clearing the timeout if data changes again before delay is met
    return () => {
      clearTimeout(handler);
      if (resetHandler) clearTimeout(resetHandler);
    };
  }, [data, onSave, delay]); // Rerun effect if the data to be saved changes

  return { status, savedAt };
};
