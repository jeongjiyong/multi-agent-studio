/**
 * Simple JSON Schema validator for role output validation.
 * In production, use ajv or zod for full JSON Schema support.
 */

export function validateAgainstSchema(data: unknown, schema: Record<string, unknown>): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!schema || typeof schema !== "object") {
    return { valid: true, errors: [] };
  }

  const schemaType = schema.type as string;

  if (schemaType === "object") {
    if (typeof data !== "object" || data === null) {
      errors.push(`Expected object, got ${typeof data}`);
      return { valid: false, errors };
    }

    const properties = schema.properties as Record<string, Record<string, unknown>> | undefined;
    const required = schema.required as string[] | undefined;

    if (required) {
      for (const key of required) {
        if (!(key in (data as Record<string, unknown>))) {
          errors.push(`Missing required property: ${key}`);
        }
      }
    }

    if (properties) {
      for (const [key, propSchema] of Object.entries(properties)) {
        const value = (data as Record<string, unknown>)[key];
        if (value !== undefined) {
          const propType = propSchema.type as string;
          if (propType === "string" && typeof value !== "string") errors.push(`Property ${key}: expected string`);
          if (propType === "number" && typeof value !== "number") errors.push(`Property ${key}: expected number`);
          if (propType === "boolean" && typeof value !== "boolean") errors.push(`Property ${key}: expected boolean`);
          if (propType === "array" && !Array.isArray(value)) errors.push(`Property ${key}: expected array`);

          const enumValues = propSchema.enum as unknown[] | undefined;
          if (enumValues && !enumValues.includes(value)) {
            errors.push(`Property ${key}: must be one of ${JSON.stringify(enumValues)}`);
          }
        }
      }
    }
  } else if (schemaType === "string") {
    if (typeof data !== "string") errors.push(`Expected string, got ${typeof data}`);
  } else if (schemaType === "number") {
    if (typeof data !== "number") errors.push(`Expected number, got ${typeof data}`);
  } else if (schemaType === "array") {
    if (!Array.isArray(data)) errors.push(`Expected array, got ${typeof data}`);
  }

  return { valid: errors.length === 0, errors };
}

export function tryParseJsonOutput(content: string): unknown {
  // Try to extract JSON from the LLM output
  try {
    return JSON.parse(content);
  } catch {
    // Try to find JSON block in markdown
    const jsonMatch = content.match(/```json\s*([\s\S]*?)```/);
    if (jsonMatch) {
      try { return JSON.parse(jsonMatch[1]); } catch { /* not valid JSON */ }
    }
    // Try to find any JSON object
    const objMatch = content.match(/\{[\s\S]*\}/);
    if (objMatch) {
      try { return JSON.parse(objMatch[0]); } catch { /* not valid JSON */ }
    }
    return null;
  }
}
