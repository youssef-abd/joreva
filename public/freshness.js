"use strict";
// Freshness reinforcement on the main feed (his request 2026-12-22, churn-prevention pass): app.js already computes
// state.fresh / state.runNf -- new roles since the last visit, from initVisit()'s 30-min session gap -- for the
// hidden #run debug line (app.css: #run { display: none !important }, desk-owner only). This surfaces the same
// real number to Joreva's users on the "new" tab, so a returning visitor sees concrete, honest proof the feed moved
// since they left, instead of only getting that reinforcement once, on the arrival screen, on their very first visit.
(() => {
  const baseRender = render;
  render = function () {
    baseRender();
    if (state.tab === "new" && state.runNf) {
      const f = $("finding");
      f.textContent += (f.textContent ? " " : "") + state.runNf + (state.runNf === 1 ? " nouvelle offre est arrivée depuis ta dernière visite." : " nouvelles offres sont arrivées depuis ta dernière visite.");
    }
  };
})();
