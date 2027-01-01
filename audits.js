const status = document.querySelector("#audits-status");

if (status) {
  const search = document.querySelector("#audit-search");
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
  const searchMatches = (values, query) => {
    const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) return true;
    const text = values.filter(Boolean).join(" ").toLocaleLowerCase();
    return terms.every((term) => text.includes(term));
  };
  const formatDate = (value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return Number.isNaN(date.valueOf())
      ? value
      : date.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
  };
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
      ["Active projects", summary.activeProjects],
      ["Tasks completed", summary.tasksCompleted],
      ["Tasks queued", summary.tasksQueued],
      ["In peer review", summary.inPeerReview],
      ["RTIs drafted", summary.rtisDrafted],
    ];
    document.querySelector("#audit-summary").innerHTML = metrics.map(([label, value]) => `
      <div class="audit-stat"><strong>${escapeHtml(number(value))}</strong><span>${escapeHtml(label)}</span></div>`).join("");
  };

  const renderFeatured = (finding) => {
    const date = document.querySelector("#featured-date");
    const title = document.querySelector("#featured-title");
    const links = document.querySelector("#featured-links");
    if (!finding) {
      date.textContent = "";
      title.textContent = "No findings match this search.";
      links.replaceChildren();
      return;
    }
    date.dateTime = finding.date;
    date.textContent = formatDate(finding.date);
    title.innerHTML = link(finding.url, finding.title);
    links.innerHTML = `${link(finding.url, "Read finding")} ${finding.pdfUrl ? link(finding.pdfUrl, "View report PDF") : ""}`;
  };

  const renderProjects = (projects, query) => {
    const filtered = projects.filter((project) => searchMatches([
      project.code,
      project.title,
      project.frequency,
      project.methodology,
      project.tasks,
      project.progress,
    ], query));

    projectsContainer.innerHTML = displayTable(["Project", "Tasks", "Progress"], filtered.map((project) => `
      <tr>
        <td>${link(project.url, project.title)}<span class="audit-subtext">${escapeHtml([project.code, project.frequency, project.methodology && `Methodology ${project.methodology}`].filter(Boolean).join(" · ") || "Project")}</span></td>
        <td>${escapeHtml(project.tasks)}</td>
        <td>${escapeHtml(project.progress)}</td>
      </tr>`));
    projectCount.textContent = `${number(filtered.length)} of ${number(projects.length)}`;
    document.querySelector("#projects-nav-count").textContent = number(filtered.length);
    projectsEmpty.hidden = filtered.length !== 0;
  };

  const renderFindings = (findings, query) => {
    const filtered = findings.filter((finding) => searchMatches([finding.date, finding.title], query));
    renderFeatured(filtered[0]);
    const previewFindings = filtered.length > 1 ? filtered.slice(1, 4) : filtered;
    const archivedFindings = filtered.slice(previewFindings.length + (filtered.length > 1 ? 1 : 0));
    document.querySelector("#finding-count").textContent = number(filtered.length);
    document.querySelector("#findings-nav-count").textContent = number(filtered.length);
    document.querySelector("#findings-empty").hidden = filtered.length !== 0;
    document.querySelector("#findings-archive-count").textContent = `(${number(archivedFindings.length)} more)`;
    document.querySelector("#audit-findings").innerHTML = archivedFindings.map((finding) => `
      <li>
        <time datetime="${escapeHtml(finding.date)}">${escapeHtml(formatDate(finding.date))}</time>
        <div>${link(finding.url, finding.title)}${finding.pdfUrl ? `<span class="audit-subtext">${link(finding.pdfUrl, "Report PDF")}</span>` : ""}</div>
      </li>`).join("");
    document.querySelector("#latest-findings").innerHTML = previewFindings.map((finding) => `
      <article class="latest-finding">
        <p class="audit-finding-meta"><span>FINDING</span><time datetime="${escapeHtml(finding.date)}">${escapeHtml(formatDate(finding.date))}</time></p>
        <h3>${link(finding.url, finding.title)}</h3>
        <div class="featured-links">${link(finding.url, "Read finding")} ${finding.pdfUrl ? link(finding.pdfUrl, "View PDF") : ""}</div>
      </article>`).join("");
  };

  const renderPublicFindings = (findings, query) => {
    const section = document.querySelector("#public-findings-section");
    section.hidden = findings.length === 0;
    document.querySelector("#ledger-nav").hidden = findings.length === 0;
    const filtered = findings.filter((finding) => searchMatches([
      finding.id,
      finding.title,
      finding.status,
      finding.project,
      finding.entity,
    ], query));
    document.querySelector("#public-finding-count").textContent = number(filtered.length);
    document.querySelector("#ledger-nav-count").textContent = number(filtered.length);
    document.querySelector("#public-findings-empty").hidden = filtered.length !== 0;
    document.querySelector("#public-findings").innerHTML = displayTable(
      ["Finding", "Status", "Project", "Entity"],
      filtered.map((finding) => `
        <tr>
          <td>${link(finding.url, finding.title)}<span class="audit-subtext">${escapeHtml(finding.id)}</span></td>
          <td>${escapeHtml(finding.status)}</td>
          <td>${escapeHtml(finding.project)}</td>
          <td>${escapeHtml(finding.entity)}</td>
        </tr>`),
    );
  };

  const renderReleases = (releases, query) => {
    const filtered = releases.filter((release) => searchMatches([
      release.category,
      release.publisher,
      release.title,
    ], query));
    document.querySelector("#release-count").textContent = `${number(filtered.length)} of ${number(releases.length)}`;
    document.querySelector("#releases-nav-count").textContent = number(filtered.length);
    document.querySelector("#releases-empty").hidden = filtered.length !== 0;
    document.querySelector("#audit-releases").innerHTML = displayTable(
      ["Category", "Publisher", "Release"],
      filtered.map((release) => `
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
      const renderAll = () => {
        const query = search.value;
        renderProjects(data.projects, query);
        renderFindings(data.findings, query);
        renderPublicFindings(data.publicFindings, query);
        renderReleases(data.releases, query);
      };
      renderAll();
      document.querySelector("#source-projects").href = sourceHref(data.source.pages.projects);
      document.querySelector("#source-findings").href = sourceHref(data.source.pages.findings);
      document.querySelector("#source-releases").href = sourceHref(data.source.pages.releases);
      status.textContent = "Snapshot loaded from AI Watchdogs India.";
      search.addEventListener("input", renderAll);
    })
    .catch((error) => {
      status.textContent = `Unable to load civic audit data: ${error.message}`;
      status.classList.add("error");
    });
}
