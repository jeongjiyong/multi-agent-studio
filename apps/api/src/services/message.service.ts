import { eq, desc } from "drizzle-orm";
import { db } from "../db/index.js";
import { agentMessages } from "../db/schema.js";

type MessageType = "data" | "request" | "response" | "escalation" | "proposal" | "accept" | "reject";

export async function sendMessage(params: {
  runId: string;
  senderAgentId?: string;
  receiverAgentId?: string;
  channel: string;
  type: MessageType;
  payload: Record<string, unknown>;
}) {
  const [msg] = await db.insert(agentMessages).values({
    runId: params.runId,
    senderAgentId: params.senderAgentId,
    receiverAgentId: params.receiverAgentId,
    channel: params.channel,
    type: params.type,
    payload: params.payload,
  }).returning();
  return msg;
}

export async function broadcast(runId: string, senderAgentId: string, payload: Record<string, unknown>) {
  return sendMessage({ runId, senderAgentId, channel: "broadcast", type: "data", payload });
}

export async function directMessage(runId: string, senderAgentId: string, receiverAgentId: string, payload: Record<string, unknown>) {
  return sendMessage({ runId, senderAgentId, receiverAgentId, channel: "direct", type: "data", payload });
}

export async function escalate(runId: string, senderAgentId: string, receiverAgentId: string, reason: string) {
  return sendMessage({
    runId, senderAgentId, receiverAgentId, channel: "escalation",
    type: "escalation", payload: { reason },
  });
}

export async function publishToTopic(runId: string, senderAgentId: string, topic: string, payload: Record<string, unknown>) {
  return sendMessage({ runId, senderAgentId, channel: `topic:${topic}`, type: "data", payload });
}

export async function getMessages(runId: string, channel?: string) {
  if (channel) {
    return db.select().from(agentMessages)
      .where(eq(agentMessages.runId, runId))
      .orderBy(desc(agentMessages.createdAt));
  }
  return db.select().from(agentMessages)
    .where(eq(agentMessages.runId, runId))
    .orderBy(desc(agentMessages.createdAt));
}

// ─── Negotiation Protocol ────────────────────────

export async function propose(runId: string, senderAgentId: string, receiverAgentId: string, proposal: Record<string, unknown>, negotiationId: string) {
  return sendMessage({
    runId, senderAgentId, receiverAgentId,
    channel: `negotiation:${negotiationId}`,
    type: "proposal",
    payload: { proposal, round: 1, negotiationId },
  });
}

export async function counterPropose(runId: string, senderAgentId: string, receiverAgentId: string, counterProposal: Record<string, unknown>, negotiationId: string, round: number) {
  return sendMessage({
    runId, senderAgentId, receiverAgentId,
    channel: `negotiation:${negotiationId}`,
    type: "proposal",
    payload: { proposal: counterProposal, round, negotiationId, isCounter: true },
  });
}

export async function acceptProposal(runId: string, senderAgentId: string, receiverAgentId: string, negotiationId: string) {
  return sendMessage({
    runId, senderAgentId, receiverAgentId,
    channel: `negotiation:${negotiationId}`,
    type: "accept",
    payload: { negotiationId, accepted: true },
  });
}

export async function rejectProposal(runId: string, senderAgentId: string, receiverAgentId: string, negotiationId: string, reason: string) {
  return sendMessage({
    runId, senderAgentId, receiverAgentId,
    channel: `negotiation:${negotiationId}`,
    type: "reject",
    payload: { negotiationId, reason },
  });
}

export async function getNegotiationHistory(runId: string, negotiationId: string) {
  const all = await db.select().from(agentMessages)
    .where(eq(agentMessages.runId, runId))
    .orderBy(agentMessages.createdAt);
  return all.filter(m => m.channel === `negotiation:${negotiationId}`);
}
