"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

interface EdgeCondition {
  expression: string;
  operator: string;
  value: string;
}

interface EdgeConfigPanelProps {
  edgeId: string;
  condition?: EdgeCondition;
  onSave: (edgeId: string, condition: EdgeCondition | undefined) => void;
  onClose: () => void;
}

const OPERATORS = [
  { value: "eq", label: "Equals (==)" },
  { value: "neq", label: "Not Equals (!=)" },
  { value: "contains", label: "Contains" },
  { value: "gt", label: "Greater Than (>)" },
  { value: "lt", label: "Less Than (<)" },
  { value: "gte", label: "Greater or Equal (>=)" },
  { value: "lte", label: "Less or Equal (<=)" },
  { value: "regex", label: "Regex Match" },
];

export function EdgeConfigPanel({ edgeId, condition, onSave, onClose }: EdgeConfigPanelProps) {
  const [expression, setExpression] = useState(condition?.expression || "");
  const [operator, setOperator] = useState(condition?.operator || "eq");
  const [value, setValue] = useState(condition?.value || "");
  const [enabled, setEnabled] = useState(!!condition);

  function handleSave() {
    if (enabled && expression && value) {
      onSave(edgeId, { expression, operator, value });
    } else {
      onSave(edgeId, undefined);
    }
    onClose();
  }

  return (
    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 w-96 rounded-lg border border-[var(--border)] bg-[var(--background)] p-4 shadow-lg">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold">Edge Condition</h3>
        <Button variant="ghost" size="sm" onClick={onClose}>X</Button>
      </div>

      <div className="space-y-3">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(e) => setEnabled(e.target.checked)}
          />
          Enable condition on this edge
        </label>

        {enabled && (
          <>
            <div className="space-y-1">
              <Label>Expression (field path)</Label>
              <Input
                placeholder="e.g., output.status, content"
                value={expression}
                onChange={(e) => setExpression(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Operator</Label>
              <Select value={operator} onChange={(e) => setOperator(e.target.value)}>
                {OPERATORS.map((op) => (
                  <option key={op.value} value={op.value}>{op.label}</option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Value</Label>
              <Input
                placeholder="e.g., approved, true, 100"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </div>
          </>
        )}
      </div>

      <div className="mt-4 flex gap-2">
        <Button size="sm" onClick={handleSave}>Apply</Button>
        <Button size="sm" variant="outline" onClick={onClose}>Cancel</Button>
      </div>
    </div>
  );
}
