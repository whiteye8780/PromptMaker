const PLACEHOLDER_REGEX = /\{\{\s*([^{}]+?)\s*\}\}/g;

export function extractTemplateVariables(content: string): string[] {
  const seen = new Set<string>();
  const vars: string[] = [];
  for (const match of content.matchAll(PLACEHOLDER_REGEX)) {
    const name = match[1].trim();
    if (name.length > 0 && !seen.has(name)) {
      seen.add(name);
      vars.push(name);
    }
  }
  return vars;
}

export function expandTemplateContent(
  content: string,
  values: Record<string, string>
): string {
  return content.replace(PLACEHOLDER_REGEX, (_full, rawName: string) => {
    const name = rawName.trim();
    return values[name] ?? "";
  });
}
