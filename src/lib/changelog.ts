// The repository and the app share the same release notes. Read just the two
// Markdown constructs used here, keeping text as text (no HTML injection).
export function parseChangelog(markdown: string) {
  const releases: { version: string; title: string; changes: [string, string][] }[] = [];
  for (const line of markdown.split(/\r?\n/)) {
    const heading = /^## v(\d+\.\d+\.\d+) · (.+)$/.exec(line);
    if (heading) {
      releases.push({ version: heading[1], title: heading[2], changes: [] });
      continue;
    }
    const change = /^- \*\*(.+?)\*\* (.+)$/.exec(line);
    if (change && releases.length) releases[releases.length - 1].changes.push([change[1], change[2]]);
  }
  return releases;
}
