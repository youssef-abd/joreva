"use strict";
// Persistent "sources" trust indicator (his request 2026-12-22, CRO + mere-exposure-effect pass): arrival.js's
// "Voir toutes les sources" panel only ever shows once, on a visitor's first-ever session. This puts the same real
// per-source breakdown one click away from the main feed, on every visit and every tab -- a small pill in the title
// row, not a dedicated nav tab, so it stays low real estate and doesn't compete with the job list for attention.
// Reuses arrival.js's exact where-cat/where-grid/where-chip markup so "where we look" looks the same everywhere.
(() => {
  const COMPANY_PAGES = 120;  // keep in sync by hand with arrival.js's COMPANY_PAGES and onboard.js's step text
  const WHERE_LOOK = { linkedin: "LinkedIn", indeed: "Indeed", hellowork: "HelloWork", wttj: "Welcome to the Jungle", jobteaser: "JobTeaser", quirecrute: "QuiRecrute", freehire: "Freehire", polytech: "Polytech career", jooble: "Jooble", moovijob: "Moovijob", jobup: "Jobup", swissdevjobs: "SwissDevJobs", iagora: "iAgora", talent: "talent.com", monpremierposte: "MonPremierPoste", "jobs-ch": "jobs.ch", wejob: "WeJob", nexthink: "Nexthink", freework: "Free-Work", taleez: "Taleez", spaceindividuals: "Space Individuals", meteojob: "Meteojob", nostalents: "Nos Talents Nos Emplois", jobijoba: "Jobijoba", bebee: "bebee", walt: "Walt", chooseyourboss: "Chooseyourboss", jobroom: "Job-Room", ictcareer: "ictcareer.ch", jobslu: "jobs.lu", darwin: "Darwin Recruitment", azerit: "Azerit Stages", metaintro: "Metaintro", wizbii: "Wizbii", stagefr: "Stage.fr", cailloo: "Cailloo", lesjeudis: "LesJeudis", efc: "eFinancialCareers", aeom: "All Eyes On Me", workinlux: "Work in Luxembourg", jobfinder: "Jobfinder", studentlu: "Student.lu", letudiant: "L'Étudiant", helvejobs: "HelveJobs", welovedevs: "WeLoveDevs", inria: "Inria" };

  function build() {
    const portals = new Set(state.jobs.map((j) => j.portal).filter(Boolean)).size;
    const byPortal = {};
    state.jobs.forEach((j) => { if (!j.closed && j.portal) byPortal[j.portal] = (byPortal[j.portal] || 0) + 1; });

    const toggle = el("button", "src-toggle"); toggle.type = "button";
    toggle.setAttribute("aria-expanded", "false"); toggle.setAttribute("aria-controls", "srcPanel");
    // A taste of real logos before the click (his call 2026-12-22): recognition beats reading, same logic as the
    // arrival screen's always-visible strip -- the top 3 sources by count, shown right on the closed pill.
    const taste = Object.keys(byPortal).filter((k) => k === "company-boards" || WHERE_LOOK[k]).sort((a, b) => byPortal[b] - byPortal[a]).slice(0, 3);
    taste.forEach((k) => toggle.append(portalLogo(k === "company-boards" ? { portal: "company-boards", company: "Pages carrière" } : { portal: k, company: WHERE_LOOK[k] })));
    const chev = svgEl("svg", { class: "chev", viewBox: "0 0 24 24", fill: "none" });
    chev.append(svgEl("path", { d: "M9 6l6 6-6 6", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round" }));
    toggle.append(document.createTextNode((portals + COMPANY_PAGES) + " sources"), chev);

    const panel = el("div", "src-panel"); panel.id = "srcPanel";
    const inner = el("div", "src-panel-inner");
    if (byPortal["company-boards"]) {
      const cat = el("div", "where-cat"); cat.append(el("h3", null, "Directement chez l'entreprise"));
      const grid = el("div", "where-grid");
      const chip = el("span", "where-chip big");
      chip.append(portalLogo({ portal: "company-boards", company: "Pages carrière" }), document.createTextNode(COMPANY_PAGES + "+ pages carrière"));
      grid.append(chip); cat.append(grid); inner.append(cat);
    }
    const boards = Object.keys(byPortal).filter((k) => k !== "company-boards" && WHERE_LOOK[k]).sort((a, b) => byPortal[b] - byPortal[a]);
    if (boards.length) {
      const cat = el("div", "where-cat"); cat.append(el("h3", null, "Sites d'offres"));
      const grid = el("div", "where-grid");
      boards.forEach((k) => {
        const chip = el("span", "where-chip");
        chip.append(portalLogo({ portal: k, company: WHERE_LOOK[k] }), document.createTextNode(WHERE_LOOK[k]));
        grid.append(chip);
      });
      cat.append(grid); inner.append(cat);
    }
    inner.append(el("div", "where-foot", (boards.length + (byPortal["company-boards"] ? 1 : 0)) + " sources vérifiées à chaque passage."));
    panel.append(inner);

    toggle.addEventListener("click", () => {
      const open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", String(!open));
      panel.classList.toggle("open", !open);
    });

    const host = el("div", "src-badge");
    host.append(toggle, panel);
    document.querySelector(".title-row > div").append(host);
  }

  (async () => {
    for (let k = 0; k < 200 && !(state.jobs && state.jobs.length); k++) await new Promise((r) => setTimeout(r, 100));
    if (state.jobs && state.jobs.length) build();
  })();
})();
