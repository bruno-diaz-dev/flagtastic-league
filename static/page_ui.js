// Shared page enhancements, loaded by base.html before page scripts.
//
// 1. A <select data-segmented> renders as pill buttons (the games page
//    branch control). The select stays in the page as the source of truth:
//    buttons set it and fire "change", and they follow it back when a page
//    script changes it, hides its field (unified youth divisions) or fills
//    its options later.
// 2. A <form data-auto-submit> submits itself when one of its selects
//    changes, so a division filter needs no "Consultar" button.
// 3. setPageHero() fills a page band's tags and stats (see games.js).
// 4-5. skeletonMarkup() and emptyStateMarkup() (below).
// 6. [data-share] buttons (below).
// 7. statIconMarkup() (below).

function segmentedLabel(option) {
    if (option.dataset.short) return option.dataset.short;
    if (option.value === "") return "Todas";
    return option.textContent.trim();
}

function enhanceSegmentedSelect(select) {
    if (select.dataset.segmentedReady) return;
    select.dataset.segmentedReady = "true";
    const field = select.closest("label") || select;
    const group = document.createElement("div");
    group.className = "segmented";
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", select.dataset.segmented || "Rama");
    // The buttons are the control people use; the select stays for the form.
    field.classList.add("segmented-source");
    field.setAttribute("aria-hidden", "true");
    select.tabIndex = -1;
    field.before(group);

    function build() {
        // A required select's empty option is a prompt ("Selecciona..."), not a choice.
        const choices = [...select.options].filter((option) => !(select.required && option.value === ""));
        group.replaceChildren(...choices.map((option) => {
            const button = document.createElement("button");
            button.type = "button";
            button.dataset.value = option.value;
            button.textContent = segmentedLabel(option);
            return button;
        }));
        sync();
    }

    function sync() {
        group.hidden = field.classList.contains("hidden") || select.disabled;
        group.querySelectorAll("button").forEach((button) => {
            button.setAttribute("aria-pressed", String(button.dataset.value === select.value));
        });
    }

    group.addEventListener("click", (event) => {
        const button = event.target.closest("button[data-value]");
        if (!button || button.dataset.value === select.value) return;
        select.value = button.dataset.value;
        select.dispatchEvent(new Event("change", {bubbles: true}));
    });
    select.addEventListener("change", sync);
    new MutationObserver(build).observe(select, {childList: true});
    new MutationObserver(sync).observe(field, {attributes: true, attributeFilter: ["class"]});
    new MutationObserver(sync).observe(select, {attributes: true, attributeFilter: ["disabled"]});
    // Page scripts may set the value without an event (for example "Limpiar filtros").
    document.addEventListener("click", () => requestAnimationFrame(sync));
    build();
}

function enhanceAutoSubmitForm(form) {
    if (form.dataset.autoSubmitReady) return;
    form.dataset.autoSubmitReady = "true";
    form.addEventListener("change", (event) => {
        if (event.target.tagName !== "SELECT") return;
        // Wait for page listeners on the same event (division rules) first.
        requestAnimationFrame(() => {
            if (form.checkValidity()) form.requestSubmit();
        });
    });
}

function setPageHero({tags = [], stats = []} = {}) {
    const tagList = document.querySelector("#page-hero-tags");
    const statList = document.querySelector("#page-hero-stats");
    if (tagList) {
        tagList.replaceChildren(...tags.map(({label, tone}) => {
            const tag = document.createElement("span");
            tag.className = `hero-tag${tone ? ` hero-tag-${tone}` : ""}`;
            tag.textContent = label;
            return tag;
        }));
    }
    if (statList) {
        statList.replaceChildren(...stats.map(([value, label]) => {
            const item = document.createElement("li");
            const number = document.createElement("strong");
            const caption = document.createElement("span");
            number.textContent = String(value);
            caption.textContent = label;
            item.append(number, caption);
            return item;
        }));
        statList.hidden = stats.length === 0;
    }
}

// 4. skeletonMarkup() is a loading placeholder shaped like the content
//    ("games", "table" or "cards"); screen readers hear the label.
const SKELETON_SHAPES = {
    games: '<div class="skeleton-item skeleton-game"><span class="skeleton-bar skeleton-short"></span><span class="skeleton-bar"></span><span class="skeleton-bar skeleton-score"></span><span class="skeleton-bar"></span></div>',
    table: '<div class="skeleton-item skeleton-row"><span class="skeleton-bar skeleton-dot"></span><span class="skeleton-bar"></span><span class="skeleton-bar skeleton-short"></span><span class="skeleton-bar skeleton-short"></span></div>',
    cards: '<div class="skeleton-item skeleton-card"><span class="skeleton-bar skeleton-avatar"></span><span class="skeleton-bar"></span><span class="skeleton-bar skeleton-short"></span></div>',
};

function skeletonMarkup(shape = "games", count = 5, label = "Cargando") {
    const item = SKELETON_SHAPES[shape] || SKELETON_SHAPES.games;
    return `<div class="skeleton skeleton-${shape}" role="status" aria-busy="true"><span class="sr-only">${uiText(label)}…</span>${item.repeat(count)}</div>`;
}

// 5. emptyStateMarkup() is the shared empty state: an icon, a title, a line
//    of text and, where there is a next step, one action link or button.
const EMPTY_STATE_ICONS = {
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>',
    chart: '<path d="M4 20h16M7 16v-5M12 16V4M17 16V8"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    team: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
    ball: '<ellipse cx="12" cy="12" rx="9.5" ry="5.5" transform="rotate(-35 12 12)"/><path d="m9 15 6-6M11 11l2 2M9.5 12.5l2 2M12.5 9.5l2 2"/>',
    alert: '<path d="M12 4 2.5 20h19L12 4Z"/><path d="M12 10v4M12 17h.01"/>',
};

function uiText(value) {
    return String(value ?? "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[character]);
}

function emptyStateMarkup({icon = "ball", title, text = "", action = null, heading = "h3"} = {}) {
    const path = EMPTY_STATE_ICONS[icon] || EMPTY_STATE_ICONS.ball;
    let actionMarkup = "";
    if (action?.href) actionMarkup = `<a class="empty-state-action" href="${uiText(action.href)}">${uiText(action.label)}</a>`;
    else if (action?.id) actionMarkup = `<button type="button" id="${uiText(action.id)}" class="empty-state-action">${uiText(action.label)}</button>`;
    return `<div class="empty-state empty-state-rich">
        <span class="empty-state-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${path}</svg></span>
        <${heading}>${uiText(title)}</${heading}>
        ${text ? `<p>${uiText(text)}</p>` : ""}
        ${actionMarkup}
    </div>`;
}

// 6. A [data-share] button opens the phone's share sheet for this page (or
//    data-share-url), and copies the link where sharing is not available.
//    Shared links show the page's preview image in WhatsApp and social apps.
async function sharePage(button) {
    const url = button.dataset.shareUrl || window.location.href;
    const title = button.dataset.shareTitle || document.title;
    const text = button.dataset.shareText || "";
    if (navigator.share) {
        try {
            await navigator.share({title, text, url});
            return;
        } catch (error) {
            if (error?.name === "AbortError") return;
        }
    }
    const label = button.querySelector(".share-label") || button;
    const original = label.textContent;
    try {
        await navigator.clipboard.writeText(url);
        label.textContent = "Enlace copiado";
    } catch (error) {
        label.textContent = "Copia el enlace de la barra";
    }
    setTimeout(() => { label.textContent = original; }, 2200);
}

// 7. statIconMarkup() draws the icon of a statistic category, the same on
//    the leaderboards, the home and team leader cards and the stat tiles:
//    a scope for El Francotirador, a steel glove for Manos de Acero, the
//    goalposts for Máquina de Puntos, bricks for El Muro, an eagle for
//    Cazador Aéreo and claw marks for Cazador de QBs.
const STAT_ICON_PATHS = {
    passer_rating: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="3.2"/><path d="M12 1.8v5M12 17.2v5M1.8 12h5M17.2 12h5"/><circle cx="12" cy="12" r=".9" fill="currentColor" stroke="none"/>',
    receptions: '<path d="M6.8 17.8c-2-1.4-3.2-3.6-3.4-6.2l-.3-3.4a1.5 1.5 0 0 1 3-.3l.4 2.8V5.3a1.5 1.5 0 0 1 3 0V10V3.9a1.5 1.5 0 0 1 3 0V10V4.9a1.5 1.5 0 0 1 3 0V11V7.6a1.5 1.5 0 0 1 3 0v5.6c0 2.2-.8 3.7-2.2 4.6"/><rect x="6" y="17.8" width="11.6" height="4" rx="1"/><circle cx="9" cy="19.8" r=".6" fill="currentColor" stroke="none"/><circle cx="14.6" cy="19.8" r=".6" fill="currentColor" stroke="none"/>',
    points: '<path d="M12 21.5V13M5.5 13h13M5.5 13V3M18.5 13V3M8.5 21.5h7"/><ellipse cx="12" cy="7.3" rx="2.9" ry="1.8" transform="rotate(-35 12 7.3)"/>',
    tackles: '<rect x="2.8" y="4.5" width="18.4" height="15" rx="1.4"/><path d="M2.8 9.5h18.4M2.8 14.5h18.4M9 4.5v5M15 4.5v5M6 9.5v5M12 9.5v5M18 9.5v5M9 14.5v5M15 14.5v5"/>',
    interceptions: '<path d="M12 10.5 1.8 5.8l2.6 4.4-1.2.5 3.3 2.6-.8.6 3.9 1.1L12 18.5l2.4-3.5 3.9-1.1-.8-.6 3.3-2.6-1.2-.5 2.6-4.4Z"/><circle cx="12" cy="7.6" r="1.7"/>',
    sacks: '<g fill="currentColor" stroke="none"><path d="M9.3 2Q13.8 10.6 5.2 22Q10.4 11 9.3 2Z"/><path d="M14.6 1.6Q19.1 10.4 10.4 22.4Q15.7 10.8 14.6 1.6Z"/><path d="M19.9 2Q24.4 10.6 15.8 22Q21 11 19.9 2Z"/></g>',
    passes: '<ellipse cx="12" cy="12" rx="9.5" ry="5.5" transform="rotate(-35 12 12)"/><path d="m9 15 6-6M11 11l2 2M9.5 12.5l2 2M12.5 9.5l2 2"/>',
    games: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
};
STAT_ICON_PATHS.completion_percentage = STAT_ICON_PATHS.passer_rating;
STAT_ICON_PATHS.passes_completed = STAT_ICON_PATHS.passes;
STAT_ICON_PATHS.passes_attempted = STAT_ICON_PATHS.passes;

function statIconMarkup(metric, className = "stat-icon") {
    const path = STAT_ICON_PATHS[metric];
    if (!path) return "";
    return `<svg class="${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${path}</svg>`;
}

document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-share]");
    if (button) sharePage(button);
});

document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll("select[data-segmented]").forEach(enhanceSegmentedSelect);
    document.querySelectorAll("form[data-auto-submit]").forEach(enhanceAutoSubmitForm);
});
