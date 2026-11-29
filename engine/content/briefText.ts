/** Fills `{decisionId}` placeholders in a brief template. Unknown placeholders are left as is. */
export const fillBrief = (template: string, choices: Record<string, string>) => template.replace(/\{(\w[\w-]*)\}/g, (m, id: string) => choices[id] ?? m);
