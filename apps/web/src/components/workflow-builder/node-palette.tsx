"use client";

const nodeTypes = [
  { type: "agent", label: "Agent", color: "#3b82f6", description: "Execute an agent with a role" },
  { type: "condition", label: "Condition", color: "#f59e0b", description: "Branch based on output" },
  { type: "humanGate", label: "Human Gate", color: "#8b5cf6", description: "Pause for approval" },
  { type: "fanOut", label: "Fan Out", color: "#06b6d4", description: "Parallel split" },
  { type: "fanIn", label: "Fan In", color: "#06b6d4", description: "Merge parallel" },
  { type: "loop", label: "Loop", color: "#ec4899", description: "Repeat until condition" },
];

export function NodePalette() {
  function onDragStart(event: React.DragEvent, nodeType: string) {
    event.dataTransfer.setData("application/reactflow", nodeType);
    event.dataTransfer.effectAllowed = "move";
  }

  return (
    <div className="w-56 border-r border-[var(--border)] bg-[var(--muted)] p-4">
      <h3 className="mb-3 text-sm font-semibold">Node Types</h3>
      <div className="space-y-2">
        {nodeTypes.map((node) => (
          <div
            key={node.type}
            draggable
            onDragStart={(e) => onDragStart(e, node.type)}
            className="cursor-grab rounded-lg border border-[var(--border)] bg-white p-3 shadow-sm hover:shadow-md transition-shadow active:cursor-grabbing"
          >
            <div className="flex items-center gap-2">
              <div className="h-3 w-3 rounded-full" style={{ background: node.color }} />
              <span className="text-sm font-medium">{node.label}</span>
            </div>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">{node.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
