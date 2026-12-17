export function field(label: string, value: string): string {
  return `**${label}:** ${value}`;
}

export function list(label: string, items: readonly string[]): string {
  if (items.length === 0) {
    return '';
  }

  return `**${label}:**\n${items.map(item => `- ${item}`).join('\n')}`;
}

export function lines(...blocks: (string | undefined)[]): string {
  return blocks
    .filter((block): block is string => Boolean(block))
    .join('\n\n');
}
