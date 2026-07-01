/**
 * React Native SSE adapter for chat streaming.
 *
 * React Native does not support ReadableStream, so we use XMLHttpRequest
 * to read the SSE stream incrementally via the onprogress callback.
 */
import type { StreamAdapter } from "@studying-app/shared";
import { getBaseUrl } from "./api";

/** Create an SSE stream adapter that works in React Native. */
export function createRNStreamAdapter(serverUrl?: string): StreamAdapter {
  const baseUrl = serverUrl || "http://localhost:8000";

  return {
    stream(path, body, callbacks, signal) {
      let aborted = false;
      const xhr = new XMLHttpRequest();
      let lastIndex = 0;

      xhr.open("POST", `${baseUrl}${path}`, true);
      xhr.setRequestHeader("Content-Type", "application/json");

      xhr.onprogress = () => {
        if (aborted) return;
        const newText = xhr.responseText.substring(lastIndex);
        lastIndex = xhr.responseText.length;

        const lines = newText.split("\n");
        for (const line of lines) {
          if (line.startsWith("data: ")) {
            try {
              const event = JSON.parse(line.slice(6));
              if (event.type === "token") {
                callbacks.onToken(event.data);
              } else if (event.type === "done") {
                callbacks.onDone(event.data.message_index);
              } else if (event.type === "error") {
                callbacks.onError(event.data);
              }
            } catch {
              // skip unparseable lines
            }
          }
        }
      };

      xhr.onerror = () => {
        if (!aborted) callbacks.onError("Network error");
      };

      xhr.onloadend = () => {
        // Stream completed naturally
      };

      xhr.send(JSON.stringify(body));

      // Listen for abort signal
      if (signal) {
        signal.addEventListener("abort", () => {
          aborted = true;
          xhr.abort();
        });
      }

      return {
        abort: () => {
          aborted = true;
          xhr.abort();
        },
      };
    },
  };
}
