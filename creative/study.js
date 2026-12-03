'use strict';

const $ = id => document.getElementById(id);
const STUDY_KEY = 'creative-study-v1';
const MEMO_KEY = 'creative-tools-private-v2';
const DIRECTION_KEY = 'creative-world-direction-v1';
const DEFAULT_DIRECTION = '現実に近い暮らし、道具、武術、仕事、国家を土台にした異能バトル。架空の技術は日常の用途や制度と結びつける。大きな例外は物語の要所に絞り、普段の法則との違いを描く。';
let data;
let currentLesson;
let state;
try {
  state = JSON.parse(localStorage.getItem(STUDY_KEY) || '{}');
} catch {
  state = {};
}
if (!state || typeof state !== 'object' || Array.isArray(state)) state = {};
if (!state.drafts || typeof state.drafts !== 'object' || Array.isArray(state.drafts)) state.drafts = {};
if (!Array.isArray(state.completed)) state.completed = [];
if (!state.world || typeof state.world !== 'object' || Array.isArray(state.world)) state.world = {};

function element(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}

function paragraph(text) {
  return element('p', text);
}

function list(items) {
  const node = element('ul');
  node.append(...items.map(text => element('li', text)));
  return node;
}

function links(ids) {
  const container = element('div');
  container.className = 'sources';
  container.append(element('strong', '関連資料'));
  for (const id of ids) {
    const source = data.sources[id];
    if (!source || !/^https:\/\//i.test(source.url)) continue;
    const link = element('a', source.title);
    link.href = source.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    container.append(link);
  }
  return container;
}

function persist(statusId) {
  try {
    localStorage.setItem(STUDY_KEY, JSON.stringify(state));
    $(statusId).textContent = 'この端末に保存しました。';
  } catch {
    $(statusId).textContent = 'この端末に保存できませんでした。入力内容をコピーして残してください。';
  }
}

function saveMemo(category, title, body, statusId) {
  if (!body.trim()) {
    $(statusId).textContent = '試した内容を入力してください。';
    return;
  }
  try {
    const memos = JSON.parse(localStorage.getItem(MEMO_KEY) || '[]');
    if (!Array.isArray(memos)) throw new Error('Invalid memo storage');
    if (memos.some(memo => memo?.title === title && memo?.body === body)) {
      $(statusId).textContent = '同じ内容は保存済みです。';
      return;
    }
    memos.unshift({category, title, body, status: '検討中', date: new Date().toLocaleString('ja-JP')});
    localStorage.setItem(MEMO_KEY, JSON.stringify(memos));
    $(statusId).textContent = 'Creative Toolsの検討メモに保存しました。';
  } catch {
    $(statusId).textContent = '創作メモに保存できませんでした。入力内容をコピーして残してください。';
  }
}

function showLesson() {
  currentLesson = data.lessons.find(lesson => lesson.id === $('lesson').value);
  const lesson = currentLesson;
  const comparison = element('div');
  comparison.className = 'comparison';
  for (const [heading, text] of [['元の書き方', lesson.before], ['変えて試す', lesson.after]]) {
    const panel = element('div');
    panel.append(element('h4', heading), paragraph(text));
    comparison.append(panel);
  }
  $('lesson-detail').replaceChildren(
    element('h3', lesson.title), paragraph(lesson.summary), list(lesson.points),
    comparison, element('h4', '短い練習'), paragraph(lesson.exercise),
    element('h4', '書いたあとに確かめる'), list(lesson.check), links(lesson.sources)
  );
  $('lesson-detail').hidden = false;
  $('practice').hidden = false;
  $('draft').value = typeof state.drafts[lesson.id] === 'string' ? state.drafts[lesson.id] : '';
  $('completed').checked = state.completed.includes(lesson.id);
  $('draft-status').textContent = '';
  $('practice-status').textContent = '';
  showProgress();
}

function filterLessons() {
  const category = $('category').value;
  const lessons = data.lessons.filter(lesson => !category || lesson.category === category);
  $('lesson').replaceChildren(...lessons.map(lesson => new Option(lesson.title, lesson.id)));
  showLesson();
}

function showProgress() {
  const count = data.lessons.filter(lesson => state.completed.includes(lesson.id)).length;
  $('progress').textContent = '取り組んだ教材　' + count + ' / ' + data.lessons.length;
}

function showWork() {
  const work = data.works.find(work => work.id === $('work').value);
  if (!work) {
    $('work-detail').replaceChildren(paragraph('条件に合う作品がありません。ジャンルや検索語を変えてください。'));
    return;
  }
  const definition = element('dl');
  for (const [heading, text] of [
    ['ジャンル', work.genre], ['比較対象', work.scope], ['発行部数の確認', work.circulation],
    ['暮らしと世界', work.world], ['物語への入口', work.entry],
    ['描き方の分析', work.engine], ['自作で試す', work.borrow], ['問い', work.question]
  ]) {
    definition.append(element('dt', heading), element('dd', text));
  }
  $('work-detail').replaceChildren(element('h3', work.title), definition, links(work.sources));
}

function filterWorks() {
  const previous = $('work').value;
  const query = $('work-search').value.trim().toLocaleLowerCase();
  const works = data.works.filter(work => (!$('work-genre').value || work.genre === $('work-genre').value)
    && work.title.toLocaleLowerCase().includes(query));
  $('work').replaceChildren(...works.map(work => new Option(work.title, work.id)));
  if (works.some(work => work.id === previous)) $('work').value = previous;
  $('work').disabled = !works.length;
  $('work-count').textContent = works.length + ' / ' + data.works.length + '作品';
  showWork();
}

function renderPatterns() {
  const patterns = data.patterns.map(pattern => {
    const details = element('details');
    const workNames = pattern.works.map(id => data.works.find(work => work.id === id).title);
    const sourceIds = [...new Set(pattern.works.flatMap(id => data.works.find(work => work.id === id).sources))];
    details.append(element('summary', pattern.title), paragraph(workNames.join(' ／ ')),
      paragraph(pattern.observation), element('h4', '自作で確かめる'), paragraph(pattern.exercise), links(sourceIds));
    return details;
  });
  $('patterns').replaceChildren(...patterns);
}

function renderCriticism() {
  const cases = data.criticism.filter(item => !$('criticism-work').value || item.workId === $('criticism-work').value);
  $('criticism-count').textContent = cases.length + ' / ' + data.criticism.length + '件（対象は原作の発行部数1000万部超を確認した作品）';
  $('criticism').replaceChildren(...cases.map(item => {
    const work = data.works.find(work => work.id === item.workId);
    const details = element('details');
    details.append(element('summary', item.work + ' ／ ' + item.title),
      paragraph(item.scope + ' ・ ' + item.level),
      paragraph('原作の発行部数確認：' + work.circulation),
      paragraph(item.voice), element('h4', '資料で論じられたこと'), paragraph(item.claim),
      element('h4', 'この部屋の検討'), paragraph(item.other),
      element('h4', '自作への応用'), paragraph(item.application),
      element('h4', '短い練習'), paragraph(item.exercise), links([...new Set([...item.sources, ...work.sources])]));
    return details;
  }));
}

async function loadData() {
  $('reload').hidden = true;
  try {
    const response = await fetch('./study-data.json', {cache: 'no-cache'});
    if (!response.ok) throw new Error('Cannot load lessons');
    const next = await response.json();
    if (!next.lessons?.length || !next.works?.length || !next.sources) throw new Error('Invalid lessons');
    data = next;
    $('category').replaceChildren(new Option('すべて', ''),
      ...[...new Set(data.lessons.map(lesson => lesson.category))].map(category => new Option(category, category)));
    $('work-genre').replaceChildren(new Option('すべて', ''),
      ...[...new Set(data.works.map(work => work.genre))].map(genre => new Option(genre, genre)));
    $('criticism-work').replaceChildren(new Option('すべて', ''),
      ...data.works.filter(work => data.criticism.some(item => item.workId === work.id)).map(work => new Option(work.title, work.id)));
    $('work-coverage').textContent = data.works.filter(work => work.eligible).length + '作品の1000万部超を確認 ＋ 他媒体の参考作品 ' + data.works.filter(work => !work.eligible).length + '作品';
    $('lesson').disabled = false;
    $('work').disabled = false;
    $('random-lesson').disabled = false;
    filterLessons();
    filterWorks();
    renderPatterns();
    renderCriticism();
    $('load-status').textContent = data.updated + ' 更新 ／ ' + data.lessons.length
      + '教材・' + data.works.length + '作品・' + data.criticism.length + '件の批評';
  } catch {
    $('load-status').textContent = '教材を読み込めませんでした。接続を確認して読み込み直せます。';
    $('reload').hidden = false;
  }
}

$('reload').onclick = loadData;
$('category').onchange = filterLessons;
$('lesson').onchange = showLesson;
$('work').onchange = showWork;
$('work-genre').onchange = filterWorks;
$('work-search').oninput = filterWorks;
$('criticism-work').onchange = renderCriticism;
$('random-lesson').onclick = () => {
  const candidates = [...$('lesson').options].filter(option => option.value !== currentLesson.id);
  if (!candidates.length) return;
  $('lesson').value = candidates[Math.floor(Math.random() * candidates.length)].value;
  showLesson();
};
$('draft').oninput = () => {
  state.drafts[currentLesson.id] = $('draft').value;
  persist('draft-status');
};
$('completed').onchange = () => {
  state.completed = state.completed.filter(id => id !== currentLesson.id);
  if ($('completed').checked) state.completed.push(currentLesson.id);
  persist('draft-status');
  showProgress();
};
$('save-practice').onclick = () => {
  if (!$('draft').value.trim()) {
    $('practice-status').textContent = '試した内容を入力してください。';
    return;
  }
  saveMemo('作品課題', '創作の練習 ／ ' + currentLesson.title,
    currentLesson.exercise + '\n\n' + $('draft').value, 'practice-status');
};
$('copy-practice').onclick = async () => {
  const prompt = [
    '『カイの彷徨（カイの咆哮）』の創作を検討します。',
    '作品方針\n' + $('direction').value,
    '練習テーマ\n' + currentLesson.title + '\n' + currentLesson.exercise,
    '自分で試した内容\n' + ($('draft').value.trim() || 'これから考える'),
    '既存設定の確定事項と仮案を区別し、①評価・修正・補正 ②作品事例を参考にした提案 ③想定質問と返答の順に検討してください。',
    '短い場面例と、次に自分で書ける問いを一つ添えてください。'
  ].join('\n\n');
  try {
    await navigator.clipboard.writeText(prompt);
    $('practice-status').textContent = '相談文をコピーしました。';
  } catch {
    $('practice-status').textContent = 'コピーできませんでした。入力欄の本文を選択してコピーできます。';
  }
};

try {
  const saved = JSON.parse(localStorage.getItem(DIRECTION_KEY) || 'null');
  $('direction').value = typeof saved?.text === 'string' ? saved.text : DEFAULT_DIRECTION;
} catch {
  $('direction').value = DEFAULT_DIRECTION;
}
$('save-direction').onclick = () => {
  const text = $('direction').value.trim();
  if (!text) {
    $('direction-status').textContent = '作品の方針を入力してください。';
    return;
  }
  try {
    localStorage.setItem(DIRECTION_KEY, JSON.stringify({text}));
    $('direction-status').textContent = '方針を保存しました。発想実験室にも反映します。';
  } catch {
    $('direction-status').textContent = '保存できませんでした。方針をコピーして残してください。';
  }
};

const presets = {
  kitchen: '例　鍋で湯を沸かす。熱源に架空技術を使う。火力の調整、利用料金、専門家の点検を決める。朝の繁忙時に故障し、店主が常連客へ事情を話す。',
  dojo: '例　相手の勢いを受け流す武術がある。共通の戦闘技術の一分野として位置づける。師範の資格と授業料があり、荷役員も体の使い方を学ぶ。',
  country: '例　大きな市場と農業地帯を持つ国。架空技術の部品を輸入している。都市と地方で設備の更新予算が違い、故郷の修理工が中央へ申請に来る。',
  exception: '例　どの町でも動く測定器が、特定の境界を越えた場所でだけ狂う。境界の前後で同じ実験を行い、帰還後に示せる証拠を考える。'
};
$('load-preset').onclick = () => {
  $('preset-example').textContent = presets[$('world-preset').value];
};
$('world-preset').onchange = $('load-preset').onclick;
$('load-preset').onclick();

const worldFields = ['ordinary', 'difference', 'consequence', 'world-scene'];
for (const id of worldFields) {
  $(id).value = typeof state.world[id] === 'string' ? state.world[id] : '';
  $(id).oninput = () => {
    state.world[id] = $(id).value;
    persist('world-status');
  };
}
$('critique-draft').value = typeof state.critique === 'string' ? state.critique : '';
$('critique-draft').oninput = () => {
  state.critique = $('critique-draft').value;
  persist('critique-status');
};
$('save-critique').onclick = () => saveMemo('作品課題', '創作の勉強部屋 ／ 批評の検証',
  $('critique-draft').value, 'critique-status');
$('save-world').onclick = () => {
  if (!worldFields.some(id => $(id).value.trim())) {
    $('world-status').textContent = '暮らしや場面を一つ入力してください。';
    return;
  }
  const labels = ['元になる暮らし', '架空の仕組み', '社会への影響', '場面案'];
  const body = worldFields.map((id, index) => labels[index] + '\n' + ($(id).value.trim() || '未検討')).join('\n\n');
  saveMemo('世界観', $('ordinary').value.trim() || '生活から世界を組み立てる', body, 'world-status');
};
loadData();
