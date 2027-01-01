import test from "node:test";
import assert from "node:assert/strict";
import { fetchAiWatchdogs, parseAiWatchdogsPages } from "../scripts/sync-aiwatchdogs.mjs";

const pages = {
  summary: [
    "# AI Watchdogs",
    "- **Active Projects:** 2",
    "- **Tasks Completed:** 1,234",
    "- **Tasks Queued:** 56",
    "- **In Peer Review:** 3",
    "- **RTIs Drafted:** 0",
  ].join("\n"),
  projects: [
    "| Code | Project | How often | Methodology | Tasks Done / Total | Progress |",
    "| --- | --- | --- | --- | --- | --- |",
    "| `P1` | [Police audit](https://aiwatchdogs.in/projects/police.md) | Yearly | `S1` | 12 / 20 | 60.0% |",
    "| `` | [Uncoded project](https://aiwatchdogs.in/projects/uncoded.md) | Daily | `S2` | 4 checked | Ongoing |",
  ].join("\n"),
  findings: [
    "# Findings",
    "- [Verified lead](https://aiwatchdogs.in/findings/lead) · 2026-12-30 · [PDF](https://aiwatchdogs.in/reports/lead.pdf)",
    "# Public Findings Ledger",
    "| ID | Status | Project | Entity | Title |",
    "| --- | --- | --- | --- | --- |",
    "| [`fnd-1`](https://aiwatchdogs.in/findings/fnd-1.md) | `verified` | `police` | Gujarat | Payment records differ |",
  ].join("\n"),
  releases: [
    "# Official Government Releases",
    "| Category | Publisher | Title |",
    "| --- | --- | --- |",
    "| `dataset` | Ministry of Finance | New report \\[2027\\] |",
  ].join("\n"),
};

test("parseAiWatchdogsPages normalizes published metadata and keeps source links", () => {
  const data = parseAiWatchdogsPages(pages);
  assert.deepEqual(data.summary, {
    activeProjects: 2,
    tasksCompleted: 1234,
    tasksQueued: 56,
    inPeerReview: 3,
    rtisDrafted: 0,
  });
  assert.deepEqual(data.projects[1], {
    code: "",
    title: "Uncoded project",
    url: "https://aiwatchdogs.in/projects/uncoded.md",
    frequency: "Daily",
    methodology: "S2",
    tasks: "4 checked",
    progress: "Ongoing",
  });
  assert.equal(data.findings[0].pdfUrl, "https://aiwatchdogs.in/reports/lead.pdf");
  assert.equal(data.publicFindings[0].status, "verified");
  assert.equal(data.releases[0].publisher, "Ministry of Finance");
  assert.equal(data.releases[0].title, "New report [2027]");
  assert.equal(data.source.url, "https://aiwatchdogs.in/");
});

test("parseAiWatchdogsPages rejects missing data and off-site links", () => {
  assert.throws(() => parseAiWatchdogsPages({ ...pages, projects: "" }), /must all contain text/);
  assert.throws(() => parseAiWatchdogsPages({
    ...pages,
    projects: pages.projects.replace("https://aiwatchdogs.in/projects/police.md", "https://example.com/project"),
  }), /no valid project link/);
});

test("fetchAiWatchdogs requests each page and surfaces failed source responses", async () => {
  const requests = [];
  const data = await fetchAiWatchdogs({
    urls: Object.fromEntries(Object.keys(pages).map((name) => [name, `https://example.test/${name}`])),
    fetchImpl: async (url) => {
      requests.push(url);
      return new Response(pages[new URL(url).pathname.slice(1)]);
    },
  });
  assert.equal(data.projects.length, 2);
  assert.equal(requests.length, 4);

  await assert.rejects(fetchAiWatchdogs({
    urls: { projects: "https://example.test/projects" },
    fetchImpl: async () => new Response("unavailable", { status: 503 }),
  }), /projects request failed \(503/);
});
