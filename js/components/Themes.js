// Thèmes de la boutique : la section des parents (lancer, programmer, arrêter) et le livre des thèmes
// (une photo des avatars à la fin de chaque thème, gardée en souvenir).
// Règles du panel : une vitrine, jamais une rareté. Le premier jour, les enfants disent s'ils en veulent ;
// pendant le thème, la boutique ne montre que la vitrine (choix des parents) ; à la fin, tout revient comme
// avant et ses objets restent en vente. Pas de compte à rebours, pas de collection à compléter ; un cadeau
// d'entrée pour chaque enfant, sans condition.
import { html, useState } from '../vendor/preact-htm.js';
import { useStore, getState, toast } from '../lib/store.js';
import * as actions from '../lib/actions.js';
import { activeChildren, activeThemeEntry, pendingThemeEntry, themeOn, upcomingThemes, pastThemes, nextThemeStart, themeOverlaps, themeGiftOf, religionOf, THEME_DAYS, THEME_GAP } from '../domain.js';
import { toISODate, addDays, formatLong, daysBetween } from '../lib/dates.js';
import { themesFor, getTheme, suggestedTheme, GIFT_MAX, GIFT_CHOICES } from '../avatar/themes.js';
import { getItem } from '../avatar/items.js';
import { hasArt, artSrc } from '../avatar/art.js';
import { Avatar } from '../avatar/Avatar.js';
import { ItemThumb } from './ItemThumb.js';
import { sfx } from '../lib/sounds.js';

const period = (t) => (t.start === t.end ? `le ${formatLong(t.start)}` : `du ${formatLong(t.start)} au ${formatLong(t.end)}`);

// Une page du livre : les avatars des enfants tels qu'ils étaient à la fin du thème, dans son décor
export function ThemePhoto({ entry }) {
  const theme = getTheme(entry.theme);
  const bg = theme?.scene && hasArt(theme.scene) ? `url("${artSrc(theme.scene)}")` : null;
  return html`<figure class="tb-page" style=${{ '--c': theme?.color || '#7b6cff', backgroundImage: bg }}>
    <div class="tb-kids">${(entry.photo?.kids || []).map((k) => html`<div key=${k.childId} class="tb-kid" style=${{ '--kid': k.color }}>
      <${Avatar} look=${k.look} equipped=${k.equipped} expr="joy" mode="full" seed=${k.childId} />
      <span>${k.name}</span>
    </div>`)}</div>
    <figcaption>${theme?.emoji || '📖'} ${theme?.name || entry.theme} · ${period(entry)}</figcaption>
  </figure>`;
}

export function ThemeBook() {
  const s = useStore();
  const pages = pastThemes(s.settings, toISODate(new Date())).filter((t) => t.photo);
  if (!pages.length) return html`<p class="hint" style="padding:16px;text-align:center">Le livre est encore vide : la première photo arrive à la fin du premier thème.</p>`;
  return html`<div class="theme-book">${pages.map((t) => html`<${ThemePhoto} key=${t.id} entry=${t} />`)}</div>`;
}

// done : le thème a déjà eu lieu ou est déjà programmé (le menu propose d'abord ceux qu'on n'a pas encore faits)
function CatalogCard({ theme, on, done, onPick }) {
  const items = theme.items.map(getItem).filter(Boolean);
  return html`<button class=${`theme-card ${on ? 'on' : ''}`} style=${{ '--c': theme.color }} onClick=${onPick}>
    <span class="tc-emoji">${theme.emoji}</span>
    <span class="tc-name">${theme.name}</span>
    <span class="tc-thumbs">${items.slice(0, 5).map((it) => html`<span key=${it.id} class="tc-thumb"><${ItemThumb} item=${it} /></span>`)}</span>
    <span class="tc-meta">${items.length} objets en vitrine, de ${Math.min(...items.map((i) => i.price))} à ${Math.max(...items.map((i) => i.price))} pandi${done ? ' · déjà fait' : ''}</span>
  </button>`;
}

export function ThemeParent() {
  const s = useStore();
  const today = toISODate(new Date());
  const kids = activeChildren(s.children);
  const current = activeThemeEntry(s.settings, today);
  const waiting = pendingThemeEntry(s.settings, today);
  const upcoming = upcomingThemes(s.settings, today);
  const suggested = nextThemeStart(s.settings, today);
  const religion = religionOf(s.settings);
  const catalog = themesFor(religion);
  const [themeId, setThemeId] = useState(() => suggestedTheme(s.settings.themes, religion));
  const doneIds = new Set((Array.isArray(s.settings.themes) ? s.settings.themes : []).map((t) => t.theme));
  const [start, setStart] = useState(suggested);
  // la durée du thème choisi (Hanoucca : 8 soirs, comme la fête ; les autres : une semaine)
  const theme = getTheme(themeId);
  const end = theme?.endFor?.(start) || addDays(start, (theme?.days || THEME_DAYS) - 1);
  const days = daysBetween(start, end) + 1;
  const clash = start < today || themeOverlaps(s.settings, start, end);

  function launch() {
    const res = actions.launchTheme(themeId, start, days);
    if (res.error) {
      sfx.error();
      toast(res.error, 'error');
      return;
    }
    sfx.sparkle();
    toast(start === today ? `Le thème ${getTheme(themeId).name} ${getTheme(themeId).emoji} est annoncé aux enfants sur l’écran de la routine : lancez-le avec eux` : `Thème programmé ${period(res.entry)} : il sera annoncé aux enfants le premier jour`);
    setStart(nextThemeStart(getState().settings, today));
    setThemeId(suggestedTheme(getState().settings.themes, religion));
  }

  function stop(t) {
    const started = t.start <= today;
    if (!confirm(started && themeOn(t) ? 'Arrêter le thème aujourd’hui ? La boutique retrouve tous ses rayons, et chaque enfant la tenue qu’il avait avant le thème ; les objets du thème restent à lui.' : 'Annuler ce thème ?')) return;
    sfx.pop();
    actions.stopTheme(t.id);
  }

  return html`<div class="themes-parent">
    <h2>Thèmes de la boutique</h2>
    <p class="hint">Une vitrine de Pandi pendant ${THEME_DAYS} jours, une semaine sur deux. Le premier jour, l’écran de la routine l’annonce aux enfants, et c’est vous qui le lancez devant eux (ou pas : il est alors annulé). Pendant le thème, la boutique n’a qu’une rubrique : la vitrine, avec tous les objets du thème ; chaque enfant choisit un cadeau parmi ${GIFT_CHOICES} (${GIFT_MAX} pandi au plus), sans condition. Pandi porte la tenue du thème sur la télé, la scène de l’enfant prend son décor (ses autres décors attendent), et un « Le savais-tu ? » s’affiche à la fin de chaque routine. À la fin, tout revient comme avant : les rayons, et la tenue que chaque enfant avait au début du thème (les objets du thème restent à lui). Une photo rejoint le livre des thèmes.</p>

    ${current && (() => {
      const theme = getTheme(current.theme);
      return html`<div class="row theme-now" style=${{ '--c': theme?.color }}>
        <span class="emoji">${theme?.emoji}</span>
        <div class="grow">
          <div class="title">${theme?.name} : en ce moment, ${period(current)}</div>
          <div class="meta">${kids.map((k) => {
            const g = themeGiftOf(s.owned, k.id, current);
            return `${k.name} : ${g ? `a choisi ${getItem(g)?.name || 'son cadeau'}` : 'cadeau pas encore choisi'}`;
          }).join(' · ')}</div>
        </div>
        <button class="p-btn danger" onClick=${() => stop(current)}>Arrêter</button>
      </div>`;
    })()}

    ${waiting && (() => {
      const theme = getTheme(waiting.theme);
      return html`<div class="row theme-now" style=${{ '--c': theme?.color }}>
        <span class="emoji">${theme?.emoji}</span>
        <div class="grow">
          <div class="title">${theme?.name} : annoncé aux enfants, ${period(waiting)}</div>
          <div class="meta">Pas encore lancé : touchez « On lance le thème ! » avec eux sur l’écran de la routine.</div>
        </div>
        <button class="p-btn danger" onClick=${() => stop(waiting)}>Annuler</button>
      </div>`;
    })()}

    ${upcoming.length > 0 && html`<h3 class="section-title" style="color:var(--ink);margin-top:16px">Programmés</h3>
      <div class="row-list">${upcoming.map((t) => {
        const theme = getTheme(t.theme);
        return html`<div key=${t.id} class="row"><span class="emoji">${theme?.emoji}</span>
          <div class="grow"><div class="title">${theme?.name}</div><div class="meta">${period(t)}</div></div>
          <button class="p-btn danger" onClick=${() => stop(t)}>Annuler</button></div>`;
      })}</div>`}

    <h3 class="section-title" style="color:var(--ink);margin-top:20px">Lancer un thème</h3>
    <div class="theme-catalog">${catalog.map((t) => html`<${CatalogCard} key=${t.id} theme=${t} on=${themeId === t.id} done=${doneIds.has(t.id)} onPick=${() => { sfx.tap(); setThemeId(t.id); }} />`)}</div>
    <div class="row" style="margin-top:10px">
      <span class="emoji">📅</span>
      <div class="grow"><div class="title">À partir du</div><div class="meta">${days} jours, jusqu’au ${formatLong(end)}. Une semaine sur deux : le prochain peut commencer le ${formatLong(suggested)}.</div></div>
      <input class="input time-input" type="date" value=${start} min=${today} onChange=${(e) => e.target.value && setStart(e.target.value)} />
      <button class="p-btn primary" disabled=${clash} onClick=${launch}>${start === today ? '🚀 Lancer' : '📅 Programmer'}</button>
    </div>
    ${clash && html`<p class="srp-warning">⚠️ ${start < today ? 'Choisis aujourd’hui ou une date à venir.' : 'Un autre thème est déjà prévu à ces dates.'}</p>`}
    ${!clash && start < suggested && html`<p class="hint" style="margin-top:6px">Le panel conseille une semaine sans thème entre deux (${THEME_GAP} jours).</p>`}

    <h3 class="section-title" style="color:var(--ink);margin-top:20px">Le livre des thèmes</h3>
    <${ThemeBook} />
  </div>`;
}

