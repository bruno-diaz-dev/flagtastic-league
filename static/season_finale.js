// Season finale on the home page. When no game is left to play and the
// last finals have been decided, the home band becomes the season's
// farewell: the stadium lights go out and the fire lights up, then the
// season in numbers, every club of the league, the champions and, during the
// holidays, a Christmas and New Year greeting. As soon as a new calendar is
// published (a game scheduled), the home page shows the next week again.
//
// The copy lives in templates/home.html; this file only fills in data.

const FINALE_CATEGORY_ORDER = ["libre", "u18", "u16", "u14", "u12", "u10", "u8", "u7", "u6"];
const FINALE_BRANCH_ORDER = ["varonil", "femenil", "mixto"];
const FINALE_SEEN_KEY = "flagtastic-season-finale-seen";

function finaleName(name) {
    return typeof displayName === "function" ? displayName(name) : String(name ?? "");
}

function finaleRank(list, value) {
    const index = list.indexOf(String(value || "").toLowerCase());
    return index === -1 ? list.length : index;
}

// The champion of every decided final, featured ones first: the open
// (Libre) divisions, except their Silver bracket.
function finaleChampions(games) {
    const finals = games.filter((game) => game.status === "completed"
        && !game.is_friendly
        && !game.bracket_pending
        && /^final\b/i.test(String(game.bracket_label || "").trim())
        && Number.isInteger(game.home_score) && Number.isInteger(game.away_score)
        && game.home_score !== game.away_score);
    if (!finals.length) return [];
    const lastWeek = Math.max(...finals.map((game) => game.week));
    return finals.filter((game) => game.week === lastWeek).map((game) => {
        const homeWon = game.home_score > game.away_score;
        const champion = homeWon ? game.home_team : game.away_team;
        const label = String(game.bracket_label);
        const tier = /golden/i.test(label) ? "Golden" : /silver/i.test(label) ? "Silver" : "";
        return {
            game,
            champion,
            runnerUp: homeWon ? game.away_team : game.home_team,
            tier,
            score: `${Math.max(game.home_score, game.away_score)}-${Math.min(game.home_score, game.away_score)}`,
            featured: String(champion.category).toLowerCase() === "libre" && tier !== "Silver",
        };
    }).sort((first, second) => Number(second.featured) - Number(first.featured)
        || finaleRank(FINALE_CATEGORY_ORDER, first.champion.category) - finaleRank(FINALE_CATEGORY_ORDER, second.champion.category)
        || finaleRank(FINALE_BRANCH_ORDER, first.champion.branch) - finaleRank(FINALE_BRANCH_ORDER, second.champion.branch)
        || first.tier.localeCompare(second.tier)
        || first.game.id - second.game.id);
}

// The finale shows once nothing is left to play and the finals are decided.
function seasonHasEnded(games) {
    const league = games.filter((game) => !game.is_friendly);
    return league.length > 0
        && !league.some((game) => game.status === "scheduled")
        && finaleChampions(league).length > 0;
}

function finaleSummary(games) {
    const league = games.filter((game) => !game.is_friendly);
    const played = league.filter((game) => game.status === "completed"
        && Number.isInteger(game.home_score) && Number.isInteger(game.away_score));
    const teams = new Map();
    league.forEach((game) => [game.home_team, game.away_team].forEach((team) => {
        if (team?.id) teams.set(team.id, team.name);
    }));
    const dates = league.map((game) => game.game_date).filter(Boolean).sort();
    const lastDate = dates[dates.length - 1] || null;
    return {
        teams: teams.size,
        games: played.length,
        points: played.reduce((total, game) => total + game.home_score + game.away_score, 0),
        clubs: [...new Set([...teams.values()].map(finaleName))].sort((a, b) => a.localeCompare(b, "es")),
        year: lastDate ? Number(lastDate.slice(0, 4)) : new Date().getFullYear(),
    };
}

// Christmas and New Year touches between mid November and Epiphany.
function isHolidaySeason(now = new Date()) {
    const month = now.getMonth(), day = now.getDate();
    return (month === 10 && day >= 15) || month === 11 || (month === 0 && day <= 6);
}

function finaleLaurel() {
    let leaves = "";
    for (const side of [-1, 1]) {
        for (let index = 0; index < 9; index += 1) {
            const angle = (100 + index * 17) * Math.PI / 180;
            const x = 50 + side * Math.cos(angle) * -44, y = 50 + Math.sin(angle) * 44;
            leaves += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="3.2" ry="7" transform="rotate(${(side * (index * 17 - 10)).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="currentColor" opacity="${(0.55 + index * 0.05).toFixed(2)}"/>`;
        }
    }
    return `<svg class="finale-laurel" viewBox="0 0 100 100" aria-hidden="true">${leaves}</svg>`;
}

function finaleChampionCard(entry) {
    const team = entry.champion;
    const division = `${divisionBranchLabel(finaleName(team.branch), team.category)} · ${finaleName(team.category)}`;
    const tier = entry.tier ? `<span class="finale-tier finale-tier-${entry.tier.toLowerCase()}">${entry.tier}</span>` : "";
    const logo = team.logo_url
        ? `<img src="${escapeHtml(team.logo_url)}" alt="" loading="lazy" decoding="async">`
        : `<span class="finale-initials">${escapeHtml(typeof nameInitials === "function" ? nameInitials(team.name) : "?")}</span>`;
    const crest = `<span class="finale-crest">${finaleLaurel()}<span class="finale-logo">${logo}</span></span>`;
    const copy = `<span class="finale-division">${escapeHtml(division)}${tier}</span>
        <span class="finale-name">${escapeHtml(finaleName(team.name))}</span>
        <span class="finale-final">Final <b>${entry.score}</b> vs ${escapeHtml(finaleName(entry.runnerUp.name))}</span>`;
    const href = team.id ? `/teams/${team.id}/roster` : `/games/${entry.game.id}`;
    return `<a class="finale-card finale-in-view" href="${href}">
        <span class="finale-card-inner">${entry.featured ? '<span class="finale-ribbon">Campeón</span>' : ""}${crest}${entry.featured ? copy : `<span class="finale-copy">${copy}</span>`}</span></a>`;
}

// The field, seen from the end zone: yard lines closing in on the horizon.
function finaleField() {
    const W = 1500, H = 300, top = 70, nearHalf = 760, farHalf = 250, cx = W / 2;
    const at = (depth) => ({
        y: top + (H - top) * Math.pow(depth, 1.7),
        half: farHalf + (nearHalf - farHalf) * Math.pow(depth, 1.7),
    });
    let lines = "";
    for (let index = 0; index <= 10; index += 1) {
        const {y, half} = at(index / 10);
        lines += `<line x1="${(cx - half).toFixed(0)}" y1="${y.toFixed(1)}" x2="${(cx + half).toFixed(0)}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,${(0.1 + index * 0.025).toFixed(3)})" stroke-width="${(1 + index * 0.18).toFixed(2)}"/>`;
        if (index === 10) continue;
        for (let tick = 1; tick < 5; tick += 1) {
            const inner = at((index + tick / 5) / 10);
            for (const side of [-1, 1]) {
                const x = cx + side * inner.half * 0.36;
                lines += `<line x1="${x.toFixed(0)}" y1="${(inner.y - 2).toFixed(1)}" x2="${x.toFixed(0)}" y2="${(inner.y + 2).toFixed(1)}" stroke="rgba(255,255,255,.18)" stroke-width="1.2"/>`;
            }
        }
    }
    const far = at(0), near = at(1);
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice">
        <defs><linearGradient id="finale-turf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b3a33" stop-opacity="0"/><stop offset=".35" stop-color="#0b3a33" stop-opacity=".55"/><stop offset="1" stop-color="#0d4a3c" stop-opacity=".95"/></linearGradient></defs>
        <polygon points="${cx - far.half},${far.y} ${cx + far.half},${far.y} ${cx + near.half},${near.y} ${cx - near.half},${near.y}" fill="url(#finale-turf)"/>
        ${lines}
        <line x1="${cx - far.half}" y1="${far.y}" x2="${cx - near.half}" y2="${near.y}" stroke="rgba(255,255,255,.4)" stroke-width="2.5"/>
        <line x1="${cx + far.half}" y1="${far.y}" x2="${cx + near.half}" y2="${near.y}" stroke="rgba(255,255,255,.4)" stroke-width="2.5"/>
    </svg>`;
}

function finaleParticles(container, holidays) {
    const small = window.matchMedia("(max-width: 640px)").matches;
    const flakes = holidays ? (small ? 18 : 36) : 0;
    const embers = small ? 16 : 32;
    for (let index = 0; index < flakes; index += 1) {
        const flake = document.createElement("i");
        flake.className = "finale-flake";
        const size = 2 + (index % 3);
        flake.style.cssText = `left:${(index * 41 + 3) % 100}%;width:${size}px;height:${size}px;--drift:${((index % 9) - 4) * 18}px;animation-duration:${11 + (index % 7) * 2}s;animation-delay:${(index * 0.61) % 12}s`;
        container.append(flake);
    }
    for (let index = 0; index < embers; index += 1) {
        const ember = document.createElement("i");
        ember.className = "finale-ember";
        const size = 3 + (index % 3) * 2;
        ember.style.cssText = `left:${20 + (index * 23) % 60}%;width:${size}px;height:${size}px;--drift:${((index % 7) - 3) * 22}px;animation-duration:${5 + (index % 6) * 1.2}s;animation-delay:${(index * 0.43) % 7}s`;
        container.append(ember);
    }
}

function finaleCountdown(clock, target) {
    function tick() {
        const left = Math.max(0, target - new Date());
        const parts = [[Math.floor(left / 86400000), "Días"], [Math.floor(left / 3600000) % 24, "Horas"],
            [Math.floor(left / 60000) % 60, "Min"], [Math.floor(left / 1000) % 60, "Seg"]];
        clock.innerHTML = parts.map(([value, label]) => `<div><strong>${String(value).padStart(2, "0")}</strong><span>${label}</span></div>`).join("");
    }
    tick();
    return setInterval(tick, 1000);
}

// Replace the home band with the finale and show its sections. Returns
// whether it was shown.
function renderSeasonFinale(games, now = new Date()) {
    const hero = document.querySelector("#home-hero");
    const heroTemplate = document.querySelector("#season-finale-hero");
    const sections = document.querySelector("#season-finale");
    if (!hero || !heroTemplate || !sections || !seasonHasEnded(games)) return false;

    const league = games.filter((game) => !game.is_friendly);
    const summary = finaleSummary(league);
    const champions = finaleChampions(league);
    const holidays = isHolidaySeason(now);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const nextYear = summary.year + 1;
    const fill = (root) => {
        root.querySelectorAll("[data-finale-year]").forEach((node) => { node.textContent = summary.year; });
        root.querySelectorAll("[data-finale-next-year]").forEach((node) => { node.textContent = nextYear; });
        root.querySelectorAll("[data-finale-text]").forEach((node) => {
            node.textContent = node.dataset.finaleText.replace("{year}", summary.year).replace("{next}", nextYear);
        });
        // toggleAttribute also works on the SVG ornament, which has no .hidden.
        root.querySelectorAll("[data-finale-holidays]").forEach((node) => node.toggleAttribute("hidden", !holidays));
        root.querySelectorAll("[data-finale-off-season]").forEach((node) => node.toggleAttribute("hidden", holidays));
    };

    hero.classList.add("is-finale");
    hero.replaceChildren(heroTemplate.content.cloneNode(true));
    fill(hero);
    hero.querySelectorAll("[data-finale-bank]").forEach((bank) => { bank.innerHTML = "<i></i>".repeat(12); });
    hero.querySelector("[data-finale-field]").innerHTML = finaleField();
    finaleParticles(hero.querySelector("[data-finale-particles]"), holidays);

    fill(sections);
    const formatter = new Intl.NumberFormat("es-MX");
    sections.querySelector("[data-finale-teams]").textContent = formatter.format(summary.teams);
    sections.querySelector("[data-finale-teams-heading]").textContent = formatter.format(summary.teams);
    sections.querySelector("[data-finale-games]").textContent = formatter.format(summary.games);
    sections.querySelector("[data-finale-points]").textContent = formatter.format(summary.points);
    [["teams", summary.teams], ["games", summary.games], ["points", summary.points]].forEach(([key, value]) => {
        sections.querySelector(`[data-finale-${key}]`).dataset.count = value;
    });
    const countdown = sections.querySelector("[data-finale-countdown]");
    const newYear = new Date(now.getFullYear() + 1, 0, 1);
    // The countdown runs until New Year's Eve; afterwards the cell counts champions.
    if (holidays && now.getMonth() >= 10) {
        finaleCountdown(sections.querySelector("[data-finale-clock]"), newYear);
    } else {
        countdown.innerHTML = `<strong>${champions.length}</strong><span>Campeones</span>`;
    }
    const half = Math.ceil(summary.clubs.length / 2);
    const row = (list) => `<div class="finale-marquee-row">${[...list, ...list].map((name) => `<span class="finale-chip">${escapeHtml(name)}</span>`).join("")}</div>`;
    sections.querySelector("[data-finale-marquee]").innerHTML = row(summary.clubs.slice(0, half)) + row(summary.clubs.slice(half));
    const finalsGames = champions.map((entry) => entry.game);
    const finalsDate = homeMostCommon(league.filter((game) => game.week === finalsGames[0].week).map((game) => game.game_date));
    const finalsVenue = homeMostCommon(finalsGames.map((game) => game.venue));
    sections.querySelector("[data-finale-finals]").textContent = [
        `${champions.length} ${champions.length === 1 ? "final" : "finales"}`,
        finalsDate ? homeLongDate(finalsDate).replace(/^\S+ /, "") : null,
        finalsVenue,
    ].filter(Boolean).join(" · ");
    sections.querySelector("[data-finale-featured]").innerHTML = champions.filter((entry) => entry.featured).map(finaleChampionCard).join("");
    sections.querySelector("[data-finale-champions]").innerHTML = champions.filter((entry) => !entry.featured).map(finaleChampionCard).join("");
    sections.hidden = false;

    // The entrance plays once per visit to the site; afterwards the band
    // opens already lit, so returning to the home page never waits.
    let seen = false;
    try { seen = sessionStorage.getItem(FINALE_SEEN_KEY) === "1"; sessionStorage.setItem(FINALE_SEEN_KEY, "1"); } catch (error) { seen = false; }
    if (reduced || seen) {
        hero.classList.add("is-dark", "is-lit", "is-revealed");
    } else {
        setTimeout(() => hero.classList.add("is-dark"), 900);
        setTimeout(() => hero.classList.add("is-lit"), 2300);
        setTimeout(() => hero.classList.add("is-revealed"), 2900);
    }

    // Animations rest while the band is off screen.
    if ("IntersectionObserver" in window) {
        new IntersectionObserver(([entry]) => hero.classList.toggle("is-paused", !entry.isIntersecting)).observe(hero);
        const counters = new IntersectionObserver((entries) => entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            counters.unobserve(entry.target);
            if (reduced) return;
            const target = Number(entry.target.dataset.count);
            const start = performance.now();
            (function step(time) {
                const progress = Math.min(1, (time - start) / 1600);
                entry.target.textContent = formatter.format(Math.round(target * (1 - Math.pow(1 - progress, 3))));
                if (progress < 1) requestAnimationFrame(step);
            })(start);
        }), {threshold: .6});
        sections.querySelectorAll("[data-count]").forEach((node) => counters.observe(node));
        const appear = new IntersectionObserver((entries) => entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            appear.unobserve(entry.target);
            entry.target.classList.add("is-seen");
        }), {threshold: .15});
        sections.querySelectorAll(".finale-in-view").forEach((node, index) => {
            node.style.transitionDelay = `${(index % 3) * 90}ms`;
            if (reduced) node.classList.add("is-seen"); else appear.observe(node);
        });
    } else {
        sections.querySelectorAll(".finale-in-view").forEach((node) => node.classList.add("is-seen"));
    }

    // With a mouse, champion cards tilt and catch the light.
    if (!reduced && window.matchMedia("(hover: hover)").matches) {
        sections.querySelectorAll(".finale-card").forEach((card) => {
            card.addEventListener("pointermove", (event) => {
                const box = card.getBoundingClientRect();
                const x = (event.clientX - box.left) / box.width, y = (event.clientY - box.top) / box.height;
                card.style.setProperty("--ry", `${((x - .5) * 8).toFixed(2)}deg`);
                card.style.setProperty("--rx", `${((.5 - y) * 8).toFixed(2)}deg`);
                card.style.setProperty("--mx", `${(x * 100).toFixed(0)}%`);
                card.style.setProperty("--my", `${(y * 100).toFixed(0)}%`);
            });
            card.addEventListener("pointerleave", () => {
                card.style.setProperty("--rx", "0deg");
                card.style.setProperty("--ry", "0deg");
            });
        });
    }
    return true;
}
