import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const AIWATCHDOGS_URLS = {
  summary: "https://aiwatchdogs.in/index.md",
  projects: "https://aiwatchdogs.in/projects.md",
  findings: "https://aiwatchdogs.in/findings.md",
  releases: "https://aiwatchdogs.in/releases.md",
};
export const OUTPUT_PATH = resolve(dirname(fileURLToPath(import.meta.url)), "../data/aiwatchdogs.json");

const SOURCE_ORIGIN = "https://aiwatchdogs.in";

function plainText(value) {
  return value.replace(/\\([^\w\s])/g, "$1");
}

function sourceUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.origin === SOURCE_ORIGIN ? url.href : null;
  } catch {
    return null;
  }
}

function tableCells(line) {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "")
    .split(/(?<!\\)\|/)
    .map((cell) => cell.trim().replaceAll("\\|", "|"));
}

function tableAfter(markdown, header) {
  const lines = markdown.split(/\r?\n/);
  const headerIndex = lines.findIndex((line) => line.startsWith("|") && tableCells(line).join("|") === header);
  if (headerIndex < 0) throw new Error(`AI Watchdogs page is missing the "${header}" table.`);

  const rows = [];
  for (const line of lines.slice(headerIndex + 2)) {
    if (!line.startsWith("|")) break;
    const cells = tableCells(line);
    if (cells.length !== header.split("|").length) {
      throw new Error(`AI Watchdogs table row has ${cells.length} cells; expected ${header.split("|").length}.`);
    }
    rows.push(cells);
  }
  return rows;
}

function markdownLink(value) {
  const match = value.match(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/);
  const url = match && sourceUrl(match[2]);
  return match && url ? { text: plainText(match[1]), url } : null;
}

function countMetric(markdown, label) {
  const match = markdown.match(new RegExp(`^- \\*\\*${label}:\\*\\* ([\\d,]+)$`, "m"));
  if (!match) throw new Error(`AI Watchdogs summary is missing "${label}".`);
  return Number(match[1].replaceAll(",", ""));
}

export function parseAiWatchdogsPages({ summary, projects, findings, releases }) {
  if (![summary, projects, findings, releases].every((page) => typeof page === "string" && page.trim())) {
    throw new Error("AI Watchdogs pages must all contain text.");
  }

  const projectRows = tableAfter(projects, "Code|Project|How often|Methodology|Tasks Done / Total|Progress");
  const parsedProjects = projectRows.map((row) => {
    const link = markdownLink(row[1]);
    if (!link) throw new Error("AI Watchdogs project row has no valid project link.");
    return {
      code: plainText(row[0]).replaceAll("`", ""),
      title: link.text,
      url: link.url,
      frequency: plainText(row[2]),
      methodology: plainText(row[3]).replaceAll("`", ""),
      tasks: plainText(row[4]),
      progress: plainText(row[5]),
    };
  });
  if (!parsedProjects.length) throw new Error("AI Watchdogs projects table contains no projects.");

  const parsedFindings = findings.split(/\r?\n/).flatMap((line) => {
    const match = line.match(/^- \[([^\]]+)\]\((https?:\/\/[^)]+)\)\s+·\s+(\d{4}-\d{2}-\d{2})(?:\s+·\s+\[PDF\]\((https?:\/\/[^)]+)\))?/);
    if (!match) return [];
    const url = sourceUrl(match[2]);
    const pdfUrl = match[4] ? sourceUrl(match[4]) : null;
    if (!url || (match[4] && !pdfUrl)) throw new Error("AI Watchdogs finding contains an invalid source link.");
    return [{ title: match[1], url, date: match[3], pdfUrl }];
  });
  if (!parsedFindings.length) throw new Error("AI Watchdogs findings page contains no findings.");

  const findingRows = tableAfter(findings, "ID|Status|Project|Entity|Title");
  const publicFindings = findingRows.map((row) => {
    const link = markdownLink(row[0]);
    if (!link) throw new Error("AI Watchdogs public finding has no valid source link.");
    return {
      id: link.text,
      url: link.url,
      status: plainText(row[1]).replaceAll("`", ""),
      project: plainText(row[2]).replaceAll("`", ""),
      entity: plainText(row[3]),
      title: plainText(row[4]),
    };
  });

  const releaseRows = tableAfter(releases, "Category|Publisher|Title");
  const parsedReleases = releaseRows.map(([category, publisher, title]) => ({
    category: plainText(category).replaceAll("`", ""),
    publisher: plainText(publisher),
    title: plainText(title),
  }));
  if (!parsedReleases.length) throw new Error("AI Watchdogs releases page contains no releases.");

  return {
    source: {
      name: "AI Watchdogs India",
      url: "https://aiwatchdogs.in/",
      pages: {
        summary: AIWATCHDOGS_URLS.summary,
        projects: AIWATCHDOGS_URLS.projects,
        findings: AIWATCHDOGS_URLS.findings,
        releases: AIWATCHDOGS_URLS.releases,
      },
    },
    summary: {
      activeProjects: countMetric(summary, "Active Projects"),
      tasksCompleted: countMetric(summary, "Tasks Completed"),
      tasksQueued: countMetric(summary, "Tasks Queued"),
      inPeerReview: countMetric(summary, "In Peer Review"),
      rtisDrafted: countMetric(summary, "RTIs Drafted"),
    },
    projects: parsedProjects,
    findings: parsedFindings,
    publicFindings,
    releases: parsedReleases,
  };
}

export async function fetchAiWatchdogs({
  urls = AIWATCHDOGS_URLS,
  fetchImpl = fetch,
} = {}) {
  const entries = await Promise.all(Object.entries(urls).map(async ([name, url]) => {
    const response = await fetchImpl(url, {
      headers: {
        accept: "text/markdown, text/plain;q=0.9",
        "user-agent": "atlas-aiwatchdogs-sync/1.0",
      },
      signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
      throw new Error(`AI Watchdogs ${name} request failed (${response.status} ${response.statusText}) at ${url}.`);
    }
    return [name, await response.text()];
  }));
  return parseAiWatchdogsPages(Object.fromEntries(entries));
}

export async function syncAiWatchdogs({
  urls = AIWATCHDOGS_URLS,
  outputPath = OUTPUT_PATH,
  fetchImpl = fetch,
} = {}) {
  const data = await fetchAiWatchdogs({ urls, fetchImpl });
  const output = `${JSON.stringify(data, null, 2)}\n`;
  const temporaryPath = `${outputPath}.${process.pid}.tmp`;
  await mkdir(dirname(outputPath), { recursive: true });

  try {
    await writeFile(temporaryPath, output, "utf8");
    await rename(temporaryPath, outputPath);
  } finally {
    await rm(temporaryPath, { force: true });
  }
  return {
    projects: data.projects.length,
    findings: data.findings.length,
    releases: data.releases.length,
  };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  syncAiWatchdogs()
    .then(({ projects, findings, releases }) => {
      console.log(`Synced ${projects} projects, ${findings} findings, and ${releases} releases to ${OUTPUT_PATH}.`);
    })
    .catch((error) => {
      console.error(`AI Watchdogs sync failed: ${error.message}`);
      process.exitCode = 1;
    });
}
