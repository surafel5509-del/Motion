export function parseTerminalCommand(raw) {
  const source = raw.trim();
  if (!source) return { command: '', args: '' };
  const match = source.match(/^(\S+)(?:\s+([\s\S]*))?$/);
  return { command: (match?.[1] || '').toLowerCase(), args: match?.[2] || '' };
}
