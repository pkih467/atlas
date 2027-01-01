const status = document.querySelector("#audits-status");

if (status) {
  const search = document.querySelector("#project-search");
  const projectsContainer = document.querySelector("#audit-projects");
  const projectCount = document.querySelector("#project-count");
  const projectsEmpty = document.querySelector("#projects-empty");

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);

  const sourceHref = (value) => {
    try {
      const url = new URL(value);
      return url.protocol === "https:" && url.hostname === "aiwatchdogs.in" ? url.href : null;
    } catch {
      return null;
    }
  };

  const number = (value) => Number(value).toLocaleString("en-IN");
  const displayTable = (headers, rows) => `
    <table class="audit-table">
      <thead><tr>${headers.map((header) => `<th scope="col">${escapeHtml(header)}</th>`).join("")}</tr></thead>
      <tbody>${rows.join("")}</tbody>
    </table>`;
  const link = (url, text) => {
    const safeUrl = sourceHref(url);
    return safeUrl
      ? `<a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(text)}</a>`
      : escapeHtml(text);
  };

  const renderSummary = (summary) => {
    const metrics = [
      `${number(summary.activeProjects)} active projects`,
      `${number(summary.tasksCompleted)} tasks completed`,
      `${number(summary.tasksQueued)} queued`,
      `${number(summary.inPeerReview)} in peer review`,
      `${number(summary.rtisDrafted)} RTIs drafted`,
    ];
    document.querySelector("#audit-summary").innerHTML = metrics.map((metric) => `<span>${escapeHtml(metric)}</span>`).join("<span aria-hidden=\"true\">·</span>");
  };

  const renderProjects = (projects) => {
    const query = search.value.trim().toLocaleLowerCase();
    const filtered = projects.filter((project) => [
      project.code,
      project.title,
      project.frequency,
      project.methodology,
      project.tasks,
      project.progress,
    ].join(" ").toLocaleLowerCase().includes(query));

    projectsContainer.innerHTML = displayTable(["Project", "Tasks", "Progress"], filtered.map((project) => `
      <tr>
        <td>${link(project.url, project.title)}<span class="audit-subtext">${escapeHtml([project.code, project.frequency, project.methodology && `Methodology ${project.methodology}`].filter(Boolean).join(" · ") || "Project")}</span></td>
        <td>${escapeHtml(project.tasks)}</td>
        <td>${escapeHtml(project.progress)}</td>
      </tr>`));
    projectCount.textContent = `${number(filtered.length)} of ${number(projects.length)}`;
    projectsEmpty.hidden = filtered.length !== 0;
  };

  const renderFindings = (findings) => {
    document.querySelector("#finding-count").textContent = number(findings.length);
    document.querySelector("#audit-findings").innerHTML = findings.map((finding) => `
      <li>
        <time datetime="${escapeHtml(finding.date)}">${escapeHtml(finding.date)}</time>
        <div>${link(finding.url, finding.title)}${finding.pdfUrl ? `<span class="audit-subtext">${link(finding.pdfUrl, "Report PDF")}</span>` : ""}</div>
      </li>`).join("");
  };

  const renderPublicFindings = (findings) => {
    const section = document.querySelector("#public-findings-section");
    section.hidden = findings.length === 0;
    document.querySelector("#public-finding-count").textContent = number(findings.length);
    document.querySelector("#public-findings").innerHTML = displayTable(
      ["Finding", "Status", "Project", "Entity"],
      findings.map((finding) => `
        <tr>
          <td>${link(finding.url, finding.title)}<span class="audit-subtext">${escapeHtml(finding.id)}</span></td>
          <td>${escapeHtml(finding.status)}</td>
          <td>${escapeHtml(finding.project)}</td>
          <td>${escapeHtml(finding.entity)}</td>
        </tr>`),
    );
  };

  const renderReleases = (releases) => {
    document.querySelector("#release-count").textContent = number(releases.length);
    document.querySelector("#audit-releases").innerHTML = displayTable(
      ["Category", "Publisher", "Release"],
      releases.map((release) => `
        <tr>
          <td>${escapeHtml(release.category)}</td>
          <td>${escapeHtml(release.publisher)}</td>
          <td>${escapeHtml(release.title)}</td>
        </tr>`),
    );
  };

  fetch("data/aiwatchdogs.json", { cache: "no-cache" })
    .then((response) => {
      if (!response.ok) throw new Error(`Civic audit data request failed (${response.status})`);
      return response.json();
    })
    .then((data) => {
      if (!data.summary || !Array.isArray(data.projects) || !Array.isArray(data.findings)
        || !Array.isArray(data.publicFindings) || !Array.isArray(data.releases) || !data.source?.pages) {
        throw new Error("Civic audit snapshot has an unexpected format.");
      }
      renderSummary(data.summary);
      renderProjects(data.projects);
      renderFindings(data.findings);
      renderPublicFindings(data.publicFindings);
      renderReleases(data.releases);
      document.querySelector("#source-projects").href = sourceHref(data.source.pages.projects);
      document.querySelector("#source-findings").href = sourceHref(data.source.pages.findings);
      document.querySelector("#source-releases").href = sourceHref(data.source.pages.releases);
      status.textContent = "Snapshot loaded from AI Watchdogs India.";
      search.addEventListener("input", () => renderProjects(data.projects));
    })
    .catch((error) => {
      status.textContent = `Unable to load civic audit data: ${error.message}`;
      status.classList.add("error");
    });
}
