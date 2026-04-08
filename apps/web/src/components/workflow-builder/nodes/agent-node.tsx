import { Handle, Position, type NodeProps } from "@xyflow/react";

export function AgentNode({ data }: NodeProps) {
  return (
    <div className="rounded-lg border-2 border-blue-500 bg-white px-4 py-3 shadow-md min-w-[160px]">
      <Handle type="target" position={Position.Top} className="!bg-blue-500 !w-3 !h-3" />
      <div className="flex items-center gap-2">
        <div className="h-3 w-3 rounded-full bg-blue-500" />
        <span className="text-xs font-semibold text-blue-600">Agent</span>
      </div>
      <div className="mt-1 text-sm font-medium">{(data as Record<string, string>).label || "Agent"}</div>
      {(data as Record<string, string>).role && (
        <div className="mt-1 text-xs text-gray-500">{(data as Record<string, string>).role}</div>
      )}
      <Handle type="source" position={Position.Bottom} className="!bg-blue-500 !w-3 !h-3" />
    </div>
  );
}
