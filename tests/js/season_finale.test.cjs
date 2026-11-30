const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');

const context = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../../static/display.js'), 'utf8'), context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../../static/season_finale.js'), 'utf8'), context);

const team = (id, name, branch, category) => ({id, name, branch, category, logo_url: null});
const game = (id, week, home, away, homeScore, awayScore, extra = {}) => ({
    id, week, home_team: home, away_team: away, home_score: homeScore, away_score: awayScore,
    status: 'completed', is_friendly: false, bracket_label: null, bracket_pending: false, game_date: null, ...extra,
});
const lobos = team(1, 'Lobos', 'varonil', 'libre');
const vikingos = team(2, 'VIKINGOS', 'varonil', 'libre');
const storms = team(3, 'Storms', 'mixto', 'libre');
const motomamis = team(4, 'Motomamis', 'mixto', 'libre');
const diablosMix = team(5, 'Diablos del Sol Mix', 'mixto', 'libre');
const eagles = team(6, 'Eagles Flag', 'mixto', 'libre');
const rancheros = team(7, 'Rancheros', 'mixto', 'u10');
const lobosKids = team(8, 'Lobos', 'mixto', 'u10');

const season = () => [
    game(1, 1, lobos, vikingos, 20, 14, {game_date: '2026-10-03'}),
    game(2, 7, rancheros, lobosKids, 13, 7, {bracket_label: 'Final Silver U10'}),
    game(3, 7, diablosMix, eagles, 28, 18, {bracket_label: 'Final Silver Mix Libre'}),
    game(4, 7, motomamis, storms, 13, 27, {bracket_label: 'Final Golden Mix Libre'}),
    game(5, 7, vikingos, lobos, 31, 39, {bracket_label: 'Final Var Libre', game_date: '2026-11-28'}),
    game(6, 7, eagles, motomamis, 32, 25, {bracket_label: '3ro Golden Mix Libre'}),
];

test('Each decided final crowns its winner; open divisions lead, their Silver bracket does not', () => {
    const champions = context.finaleChampions(season());
    assert.deepEqual(Array.from(champions, (entry) => entry.champion.name), ['Lobos', 'Storms', 'Diablos del Sol Mix', 'Rancheros']);
    assert.deepEqual(Array.from(champions, (entry) => entry.featured), [true, true, false, false]);
    assert.deepEqual(Array.from(champions, (entry) => entry.tier), ['', 'Golden', 'Silver', 'Silver']);
    assert.equal(champions[0].score, '39-31');
    assert.equal(champions[0].runnerUp.name, 'VIKINGOS');
});

test('Third-place games, pending brackets, ties and friendlies crown nobody', () => {
    const games = [
        game(1, 7, eagles, motomamis, 32, 25, {bracket_label: '3ro Golden Mix Libre'}),
        game(2, 7, lobos, vikingos, null, null, {bracket_label: 'Final Var Libre', status: 'scheduled'}),
        game(3, 7, storms, motomamis, 20, 20, {bracket_label: 'Final Golden Mix Libre'}),
        game(4, 7, lobos, vikingos, 12, 6, {bracket_label: 'Final Var Libre', bracket_pending: true}),
        game(5, 7, lobos, vikingos, 12, 6, {bracket_label: 'Final amistosa', is_friendly: true}),
    ];
    assert.equal(context.finaleChampions(games).length, 0);
});

test('Only the finals of the last week count, so an earlier bracket is not repeated', () => {
    const games = [...season(), game(9, 3, lobosKids, rancheros, 20, 6, {bracket_label: 'Final Copa Intermedia'})];
    assert.equal(context.finaleChampions(games).some((entry) => entry.game.id === 9), false);
});

test('The finale shows once nothing is left to play and the finals are decided', () => {
    assert.equal(context.seasonHasEnded(season()), true);
    const upcoming = [...season(), game(10, 1, lobos, storms, null, null, {status: 'scheduled'})];
    assert.equal(context.seasonHasEnded(upcoming), false, 'a new calendar brings the next week back');
    const friendlyLeft = [...season(), game(11, 8, lobos, storms, null, null, {status: 'scheduled', is_friendly: true})];
    assert.equal(context.seasonHasEnded(friendlyLeft), true, 'a pending friendly does not hold the finale');
    assert.equal(context.seasonHasEnded(season().filter((entry) => !entry.bracket_label)), false, 'no finals, no finale');
    assert.equal(context.seasonHasEnded([]), false);
});

test('The season in numbers counts teams, played games, points and each club once', () => {
    const summary = context.finaleSummary(season());
    assert.equal(summary.teams, 8);
    assert.equal(summary.games, 6);
    assert.equal(summary.points, 20 + 14 + 13 + 7 + 28 + 18 + 13 + 27 + 31 + 39 + 32 + 25);
    assert.deepEqual(Array.from(summary.clubs), ['Diablos del Sol Mix', 'Eagles Flag', 'Lobos', 'Motomamis', 'Rancheros', 'Storms', 'Vikingos']);
    assert.equal(summary.year, 2026);
});

test('Holiday touches run from mid November to Epiphany', () => {
    const on = (month, day) => context.isHolidaySeason(new Date(2026, month, day, 12));
    assert.equal(on(10, 14), false);
    assert.equal(on(10, 30), true);
    assert.equal(on(11, 24), true);
    assert.equal(on(0, 6), true);
    assert.equal(on(0, 7), false);
    assert.equal(on(6, 1), false);
});
