import type { MessageType } from "../types/message.js";

export const MESSAGE_TYPES: Record<MessageType, { label: string }> = {
  data: { label: "Data" },
  request: { label: "Request" },
  response: { label: "Response" },
  escalation: { label: "Escalation" },
  proposal: { label: "Proposal" },
  accept: { label: "Accept" },
  reject: { label: "Reject" },
} as const;
