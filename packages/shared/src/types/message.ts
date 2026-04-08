export type MessageChannel = "direct" | "broadcast" | string; // string for "topic:xxx"

export type MessageType =
  | "data"
  | "request"
  | "response"
  | "escalation"
  | "proposal"
  | "accept"
  | "reject";

export interface AgentMessage {
  id: string;
  runId: string;
  senderAgentId?: string;
  receiverAgentId?: string;
  channel: MessageChannel;
  type: MessageType;
  payload: Record<string, unknown>;
  createdAt: Date;
}
