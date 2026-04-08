import { Handle, Position, type NodeProps } from "@xyflow/react";

function SimpleNode({
  color,
  typeLabel,
  data,
}: {
  color: string;
  typeLabel: string;
  data: Record<string, unknown>;
}) {
  return (
    <div
      className="rounded-lg border-2 bg-white px-4 py-3 shadow-md min-w-[140px]"
      style={{ borderColor: color }}
    >
      <Handle type="target" position={Position.Top} style={{ background: color, width: 10, height: 10 }} />
      <div className="flex items-center gap-2">
        <div className="h-3 w-3 rounded-full" style={{ background: color }} />
        <span className="text-xs font-semibold" style={{ color }}>{typeLabel}</span>
      </div>
      <div className="mt-1 text-sm font-medium">{(data.label as string) || typeLabel}</div>
      <Handle type="source" position={Position.Bottom} style={{ background: color, width: 10, height: 10 }} />
    </div>
  );
}

export function StartNode({ data }: NodeProps) {
  return (
    <div className="rounded-full border-2 border-green-500 bg-white px-6 py-3 shadow-md">
      <div className="h-3 w-3 rounded-full bg-green-500 mx-auto" />
      <div className="mt-1 text-xs font-semibold text-center">Start</div>
      <Handle type="source" position={Position.Bottom} className="!bg-green-500 !w-3 !h-3" />
    </div>
  );
}

export function EndNode({ data }: NodeProps) {
  return (
    <div className="rounded-full border-2 border-red-500 bg-white px-6 py-3 shadow-md">
      <Handle type="target" position={Position.Top} className="!bg-red-500 !w-3 !h-3" />
      <div className="h-3 w-3 rounded-full bg-red-500 mx-auto" />
      <div className="mt-1 text-xs font-semibold text-center">End</div>
    </div>
  );
}

export function ConditionNode({ data }: NodeProps) {
  return <SimpleNode color="#f59e0b" typeLabel="Condition" data={data as Record<string, unknown>} />;
}

export function HumanGateNode({ data }: NodeProps) {
  return <SimpleNode color="#8b5cf6" typeLabel="Human Gate" data={data as Record<string, unknown>} />;
}

export function FanOutNode({ data }: NodeProps) {
  return <SimpleNode color="#06b6d4" typeLabel="Fan Out" data={data as Record<string, unknown>} />;
}

export function FanInNode({ data }: NodeProps) {
  return <SimpleNode color="#06b6d4" typeLabel="Fan In" data={data as Record<string, unknown>} />;
}

export function LoopNode({ data }: NodeProps) {
  return <SimpleNode color="#ec4899" typeLabel="Loop" data={data as Record<string, unknown>} />;
}
