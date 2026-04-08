import { Hono } from "hono";
import { onRunEvent, type RunEvent } from "../services/run-engine.service.js";

export const wsRoutes = new Hono();

// SSE endpoint for real-time run events (simpler than WebSocket for MVP)
wsRoutes.get("/runs/:runId/events", async (c) => {
  const runId = c.req.param("runId");

  return new Response(
    new ReadableStream({
      start(controller) {
        const encoder = new TextEncoder();

        const send = (event: RunEvent) => {
          try {
            controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
          } catch {
            // Stream closed
          }
        };

        // Send initial connection event
        send({ type: "connected", runId, data: {} });

        // Subscribe to run events
        const unsubscribe = onRunEvent(runId, send);

        // Clean up on close (handled by browser)
        c.req.raw.signal.addEventListener("abort", () => {
          unsubscribe();
        });
      },
    }),
    {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
        "Access-Control-Allow-Origin": "*",
      },
    },
  );
});
