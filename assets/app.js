(() => {
  'use strict';

  const byId = (id) => document.getElementById(id);
  const payload = window.literatureWorkbench;
  const reports = payload.reports.slice().sort((left, right) => right.date.localeCompare(left.date));
  const ids = ['continents', 'poetry', 'reading'];
  const themeFields = ['preset', 'density', 'layout', 'font', 'accent'];
  const themeChoices = {preset: ['sky', 'xiaowu', 'paper'], density: ['comfortable', 'compact'], layout: ['columns', 'stacked'], font: ['ink', 'system']};
  const presetAccent = {sky: '#124f7e', xiaowu: '#ffca2b', paper: '#855323'};
  const tabs = ids.map((id) => byId('tab-' + id));
  const dateChoice = byId('date-choice');
  const older = byId('older');
  const newer = byId('newer');
  let activeDay;
  let activePane;
  let activeWorld;
  const searchForm = byId('news-search');
  const queryBox = byId('news-query');
  const clearQuery = byId('clear-query');
  const searchResults = byId('search-results');
  const searchList = byId('search-list');

  function el(tag, className, contents) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (contents !== undefined && contents !== null) node.textContent = contents;
    return node;
  }

  function link(url, name, className) {
    try {
      const destination = new URL(url);
      if (!['http:', 'https:'].includes(destination.protocol) || destination.username || destination.password) {
        return el('span', '', name);
      }
      const item = el('a', className, name);
      item.href = destination.href;
      item.target = '_blank';
      item.rel = 'noopener noreferrer';
      return item;
    } catch {
      return el('span', '', name);
    }
  }

  function drawGroup(group) {
    const block = el('section', 'card');
    const heading = el('header', 'group-head');
    heading.append(el('h3', '', group.name), el('span', 'meta', group.items.length + ' 条'));
    const list = el('ul', 'ranked');
    for (const item of group.items) {
      const row = el('li', 'entry');
      row.append(el('h4', '', item.title), el('p', '', item.description), link(item.url, item.source, 'ext'));
      list.append(row);
    }
    block.append(heading, list);
    return block;
  }

  function countryGroups(region) {
    const groups = new Map((region.places || []).map((place) => [place, []]));
    for (const item of [...region.items, ...(region.countryNews || [])]) {
      const place = item.place || '其他资讯';
      if (!groups.has(place)) groups.set(place, []);
      groups.get(place).push(item);
    }
    return groups;
  }

  function hasRegionNews(region) {
    return Boolean(region.items.length || region.countryNews?.length);
  }

  function worldLink(date, region, country) {
    return '#' + routeParams(date, 'continents', region, country);
  }

  function hotMark() {
    return el('span', 'hot-mark', '热点');
  }

  function weekDays(date) {
    const monday = new Date(date + 'T00:00:00Z');
    monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
    return [...'一二三四五六日'].map((day, offset) => {
      const at = new Date(monday);
      at.setUTCDate(at.getUTCDate() + offset);
      return {
        day: '周' + day,
        iso: at.toISOString().slice(0, 10),
        label: (at.getUTCMonth() + 1) + '/' + at.getUTCDate(),
      };
    });
  }

  function drawWeekCover(region, date, week) {
    const card = el('a', 'week-cover');
    card.href = worldLink(date, region.name);
    card.dataset.cover = region.cover || '';

    const cover = el('div', 'week-heading');
    const title = el('div');
    title.append(el('h3', 'week-title', region.name), el('small', '', week[0].label + ' – ' + week[6].label + ' · 本周资讯'));
    const aside = el('div', 'week-open');
    const hasNews = hasRegionNews(region);
    card.dataset.hot = String(hasNews);
    card.setAttribute('aria-label', region.name + (hasNews ? '，本期有热点' : '，本期暂无热点'));
    if (hasNews) aside.append(hotMark());
    aside.append(el('span', 'open-arrow', '进入大洲 ↗'));
    cover.append(title, aside);

    const rows = el('ul', 'week-rows');
    for (const day of week) {
      const dailyReport = reports.find((candidate) => candidate.date === day.iso);
      const items = dailyReport?.regions.find((candidate) => candidate.name === region.name)?.items || [];
      const row = el('li', 'week-row' + (day.iso === date ? ' has-issue' : ''));
      const time = el('time', '', day.label);
      time.dateTime = day.iso;
      if (day.iso === date) time.setAttribute('aria-current', 'date');
      const weekday = el('span');
      weekday.append(day.day + ' ', time);
      row.append(weekday, el('span', 'day-preview', items[0]?.title || ''),
        el('span', 'day-count', items.length ? items.length + ' 条' : ''));
      rows.append(row);
    }
    card.append(cover, rows);
    return card;
  }

  function breadcrumbs(report, region, country) {
    const nav = el('nav', 'breadcrumbs');
    nav.setAttribute('aria-label', '当前路径');
    const home = el('a', '', '全部大洲');
    home.href = worldLink(report.date);
    nav.append(home, ' / ');
    if (country) {
      const parent = el('a', '', region.name);
      parent.href = worldLink(report.date, region.name);
      nav.append(parent, ' / ', el('span', '', country));
    } else {
      nav.append(el('span', '', region.name));
    }
    nav.lastElementChild.setAttribute('aria-current', 'page');
    return nav;
  }

  function sectionHeading(title, detail) {
    const heading = el('header', 'section-head');
    const label = el('h2', '', title);
    label.tabIndex = -1;
    heading.append(label, el('p', 'meta', detail));
    return heading;
  }

  function displayTotals(stats, grid) {
    const bar = el('div', 'issue-tools');
    const totals = el('div', 'issue-totals');
    for (const [count, label] of stats) {
      const entry = el('span');
      entry.append(el('strong', '', count), ' ' + label);
      totals.append(entry);
    }
    const onlyHot = el('input');
    onlyHot.type = 'checkbox';
    const filter = el('label', 'control issue-filter');
    filter.append(onlyHot, '只看有热点');
    const empty = el('p', 'card empty', '本期暂无已核热点。');
    empty.hidden = true;
    empty.setAttribute('role', 'status');
    onlyHot.addEventListener('change', () => {
      let visible = 0;
      for (const card of grid.children) {
        card.hidden = onlyHot.checked && card.dataset.hot !== 'true';
        if (!card.hidden) visible++;
      }
      empty.hidden = visible > 0;
    });
    bar.append(totals, filter);
    return [bar, grid, empty];
  }

  function drawWorld(report, region, country, places, moveFocus) {
    const panel = byId('continents');
    const date = report.date + ' · 北京时间 ' + report.cutoff;
    let heading;

    if (!region) {
      heading = sectionHeading('全球文学周记', date);
      const grid = el('div', 'continent-stack');
      const week = weekDays(report.date);
      grid.append(...report.regions.map((entry) => drawWeekCover(entry, report.date, week)));
      const stats = [
        [report.regions.filter(hasRegionNews).length, '个大洲有热点'],
        [report.regions.reduce((sum, entry) => sum + entry.items.length, 0), '条早报资讯'],
      ];
      panel.replaceChildren(heading, ...displayTotals(stats, grid));
    } else if (!country) {
      const label = region.cover === 'antarctica' ? '项目及地点' : '国家';
      heading = sectionHeading(region.name, date + ' · ' + places.size + ' 个' + label);
      const grid = el('div', 'country-grid');
      for (const [name, items] of places) {
        const card = el('a', 'country-card');
        card.href = worldLink(report.date, region.name, name);
        card.dataset.hot = String(Boolean(items.length));
        const title = el('div', 'country-title');
        title.append(el('h3', '', name));
        if (items.length) title.append(hotMark());
        const footer = el('div', 'country-foot');
        footer.append(el('span', '', items.length ? items.length + ' 条资讯' : '本期暂无已核资讯'), el('span', '', '查看 ↗'));
        card.append(title, footer);
        grid.append(card);
      }
      const groupsWithNews = [...places.values()].filter((items) => items.length).length;
      const stats = [[groupsWithNews, '处有热点'], [places.size - groupsWithNews, '处暂无已核资讯']];
      panel.replaceChildren(breadcrumbs(report, region), heading, ...displayTotals(stats, grid));
    } else {
      const items = places.get(country);
      heading = sectionHeading(country, date + ' · ' + items.length + ' 条');
      const stories = el('div', 'country-stories');
      const mainItems = items.filter((item) => region.items.includes(item));
      const countryItems = items.filter((item) => !region.items.includes(item));
      if (mainItems.length) stories.append(drawGroup({name: '今日文学与文艺热点', items: mainItems}));
      if (countryItems.length) stories.append(drawGroup({name: '国家补充资讯', items: countryItems}));
      if (!items.length) stories.append(el('p', 'card empty', '本期暂无已核实的文学、诗歌或文艺资讯。'));
      panel.replaceChildren(breadcrumbs(report, region, country), heading, stories);
    }
    if (moveFocus) {
      heading.firstElementChild.focus({preventScroll: true});
      window.scrollTo(0, 0);
    }
  }

  function drawPanel(id, title, report, groups) {
    const panel = byId(id);
    const count = groups.reduce((sum, group) => sum + group.items.length, 0);
    const heading = sectionHeading(title, report.date + ' · 北京时间 ' + report.cutoff + ' · ' + count + ' 条');
    const grid = el('div', 'music-grid');
    grid.append(...groups.map(drawGroup));
    panel.replaceChildren(heading, grid);
    return count;
  }

  function normalizeSearch(text) {
    return text.normalize('NFKC').toLocaleLowerCase('zh-CN');
  }

  function updateSearch() {
    const keywords = normalizeSearch(queryBox.value).trim().split(/\s+/).filter(Boolean);
    const searching = keywords.length > 0;
    clearQuery.hidden = !queryBox.value;
    searchResults.hidden = !searching;
    for (const id of ids) byId(id).hidden = searching || id !== activePane;
    if (!searching) return;
    const report = reports[activeDay];
    const entries = report.regions.flatMap((region) => [...countryGroups(region)].flatMap(([place, items]) =>
      items.map((item) => ({item, path: region.name + ' · ' + place, route: worldLink(report.date, region.name, place)}))
    ));
    const readingRoute = '#' + routeParams(report.date, 'reading');
    entries.push(...report.reading.map((item) => ({item, path: '阅读榜', route: readingRoute})));
    const matches = entries.filter(({item, path}) => {
      const haystack = normalizeSearch([item.title, item.description, item.source, path, item.poetry ? '诗歌' : ''].join(' '));
      return keywords.every((word) => haystack.includes(word));
    });
    searchList.replaceChildren();
    searchList.hidden = matches.length === 0;
    byId('search-status').textContent = matches.length ? '找到 ' + matches.length + ' 条本期资讯' : '本期没有匹配的资讯。可以换个关键词。';
    for (const {item, path, route} of matches) {
      const result = el('li', 'entry');
      const trail = el('p', 'result-path');
      const jump = el('a', '', path + ' ↗');
      jump.href = route;
      jump.addEventListener('click', clearSearch);
      trail.append(jump);
      result.append(el('h4', '', item.title), el('p', '', item.description), trail, link(item.url, item.source, 'ext'));
      searchList.append(result);
    }
  }

  function clearSearch() {
    queryBox.value = '';
    updateSearch();
  }

  function saveJson(fileName, value) {
    const data = new Blob([JSON.stringify(value, null, 2) + '\n'], {type: 'application/json'});
    const url = URL.createObjectURL(data);
    const download = el('a', '', '');
    download.href = url;
    download.download = fileName;
    document.body.append(download);
    download.click();
    download.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function routeParams(date, panel, region, country) {
    const route = new URLSearchParams({date, panel});
    if (region) route.set('region', region);
    if (country) route.set('country', country);
    return route;
  }

  function writeRoute() {
    location.hash = routeParams(reports[activeDay].date, activePane).toString();
  }

  function showPane(value, animate = true) {
    activePane = value;
    ids.forEach((id, index) => {
      const active = value === id;
      const panel = byId(id);
      tabs[index].setAttribute('aria-selected', String(active));
      tabs[index].tabIndex = active ? 0 : -1;
      panel.hidden = !active;
      panel.classList.remove('appear');
      if (active && animate) {
        requestAnimationFrame(() => { if (activePane === id) panel.classList.add('appear'); });
      }
    });
  }

  function showDay(index) {
    if (index === activeDay) return;
    activeDay = index;
    const report = reports[index];
    dateChoice.value = report.date;
    older.disabled = index + 1 >= reports.length;
    newer.disabled = index === 0;
    const poetry = report.regions
      .map(({name, items}) => ({name, items: items.filter((item) => item.poetry)}))
      .filter((group) => group.items.length);
    const counts = [
      report.regions.reduce((sum, region) => sum + region.items.length, 0),
      drawPanel('poetry', '诗歌资讯', report, poetry),
      drawPanel('reading', '阅读榜', report, [{name: '最新榜期', items: report.reading}]),
    ];
    counts.forEach((count, i) => { tabs[i].querySelector('small').textContent = count + ' 条'; });
  }

  function dateChanged(index) {
    if (index < 0 || index >= reports.length) return;
    showDay(index);
    writeRoute();
    readRoute();
    window.scrollTo(0, 0);
  }

  function readRoute() {
    const route = new URLSearchParams(location.hash.slice(1));
    const dated = reports.findIndex((report) => report.date === route.get('date'));
    const requested = route.get('panel');
    const pane = ids.includes(requested) ? requested : 'continents';
    showDay(dated >= 0 ? dated : 0);
    if (activePane !== pane) showPane(pane, false);
    updateSearch();
    if (pane !== 'continents') return;
    const report = reports[activeDay];
    const region = report.regions.find((entry) => entry.name === route.get('region'));
    const places = region ? countryGroups(region) : null;
    const country = places?.has(route.get('country')) ? route.get('country') : null;
    const world = worldLink(report.date, region?.name, country);
    if (activeWorld !== world) {
      drawWorld(report, region, country, places, Boolean(activeWorld));
      activeWorld = world;
    }
  }

  function tidyTheme(value) {
    const result = {};
    for (const [key, choices] of Object.entries(themeChoices)) {
      result[key] = choices.includes(value?.[key]) ? value[key] : choices[0];
    }
    if (/^#[\da-f]{6}$/i.test(value?.accent || '')) result.accent = value.accent.toLowerCase();
    return result;
  }

  const defaultTheme = tidyTheme(payload.theme);
  const storageKey = 'literature-workbench:' + location.pathname + ':' + JSON.stringify(defaultTheme);
  let selectedTheme = defaultTheme;

  function hexLuminance(hex) {
    const channels = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255);
    const [r, g, b] = channels.map((value) => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
    return .2126 * r + .7152 * g + .0722 * b;
  }

  function applyTheme(setting) {
    selectedTheme = tidyTheme(setting);
    const accent = selectedTheme.accent || presetAccent[selectedTheme.preset];
    const level = hexLuminance(accent);
    const root = document.documentElement;
    Object.keys(themeChoices).forEach((key) => { root.dataset[key] = selectedTheme[key]; });
    root.style.setProperty('--accent', accent);
    root.style.setProperty('--accent-ink', level > .179 ? '#140f07' : '#fffaf0');
    const contrast = selectedTheme.preset !== 'xiaowu' ? 1 / (level + .05) : (level + .05) / .065;
    root.style.setProperty('--accent-text', contrast < 4.5 ? 'var(--ink)' : accent);
    themeFields.forEach((key) => { byId('theme-' + key).value = key === 'accent' ? accent : selectedTheme[key]; });
  }

  function rememberTheme() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(selectedTheme));
      byId('theme-feedback').textContent = '已保存到当前浏览器。导出可带走。';
    } catch {
      byId('theme-feedback').textContent = '外观已预览，可导出带走。';
    }
  }

  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) selectedTheme = JSON.parse(saved);
  } catch {}
  applyTheme(selectedTheme);
  for (const key of themeFields) {
    byId('theme-' + key).addEventListener('change', (event) => {
      const next = {...selectedTheme, [key]: event.target.value};
      if (key === 'preset') delete next.accent;
      applyTheme(next);
      rememberTheme();
    });
  }
  byId('theme-reset').addEventListener('click', () => {
    applyTheme(defaultTheme);
    rememberTheme();
  });
  byId('theme-export').addEventListener('click', () => saveJson('文学工作台风格.json', selectedTheme));

  if (!reports.length) {
    byId('archive-empty').hidden = false;
    byId('navigation').hidden = true;
    byId('continents').hidden = true;
    dateChoice.disabled = older.disabled = newer.disabled = true;
    return;
  }

  searchForm.hidden = false;
  searchForm.addEventListener('submit', (event) => { event.preventDefault(); updateSearch(); });
  queryBox.addEventListener('input', updateSearch);
  queryBox.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && queryBox.value) clearSearch();
  });
  clearQuery.addEventListener('click', () => { clearSearch(); queryBox.focus(); });

  byId('report-export').addEventListener('click', () => {
    const report = reports[activeDay];
    saveJson('文学早报-' + report.date + '.json', report);
  });

  for (const report of reports) {
    const option = el('option', '', report.date);
    option.value = report.date;
    dateChoice.append(option);
  }
  dateChoice.addEventListener('change', () => dateChanged(dateChoice.selectedIndex));
  older.addEventListener('click', () => dateChanged(activeDay + 1));
  newer.addEventListener('click', () => dateChanged(activeDay - 1));
  tabs.forEach((button, index) => {
    button.addEventListener('click', () => {
      clearSearch();
      if (activePane === ids[index]) {
        if (activePane === 'continents') writeRoute();
        return;
      }
      showPane(ids[index]);
      writeRoute();
      readRoute();
      window.scrollTo(0, 0);
    });
    button.addEventListener('keydown', (event) => {
      const destinations = {ArrowLeft: (index + 2) % 3, ArrowRight: (index + 1) % 3, Home: 0, End: 2};
      if (!Object.hasOwn(destinations, event.key)) return;
      event.preventDefault();
      const selected = tabs[destinations[event.key]];
      selected.click();
      selected.focus({preventScroll: true});
    });
  });
  window.addEventListener('hashchange', readRoute);
  readRoute();
})();
