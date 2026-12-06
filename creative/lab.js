'use strict';

const $ = id => document.getElementById(id);
const KEY = 'creative-tools-private-v2';
const cardFields = {observation: '題材の解説', principle: '借りる仕組み'};

let ideas = [];
let activeCard;

function saveMemo(category, title, body, button) {
  const feedback = $('feedback');
  try {
    const memos = JSON.parse(localStorage.getItem(KEY) || '[]');
    if (!Array.isArray(memos)) throw new Error('Invalid memo storage');
    if (memos.some(memo => memo?.title === title && memo?.body === body)) {
      feedback.textContent = 'この内容はすでに保存されています。';
    } else {
      memos.unshift({category, title, body, status: '検討中', date: new Date().toLocaleString('ja-JP')});
      localStorage.setItem(KEY, JSON.stringify(memos));
      feedback.textContent = '検討メモに保存しました。';
    }
  } catch {
    feedback.textContent = 'この端末に保存できませんでした。';
  }
  button.after(feedback);
}

function visibleIdeas() {
  const field = $('field').value;
  return field ? ideas.filter(idea => idea.field === field) : ideas;
}

function pick(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function showCard(idea) {
  activeCard = idea;
  $('card').hidden = false;
  $('field-name').textContent = idea.field;
  $('title').textContent = idea.title;
  $('card-choice').value = idea.id;
  const timeline = Array.isArray(idea.timeline) ? idea.timeline : [];
  $('history').hidden = !timeline.length;
  $('timeline').replaceChildren(...timeline.map(step => {
    const item = document.createElement('li');
    item.textContent = step;
    return item;
  }));
  $('turning-point').textContent = idea.turningPoint || '';
  const filtered = visibleIdeas();
  $('previous').disabled = filtered.indexOf(idea) <= 0;
  $('next').disabled = filtered.indexOf(idea) >= filtered.length - 1;
  for (const name of Object.keys(cardFields)) $(name).textContent = idea[name];
  const source = $('source');
  source.textContent = '出典　';
  const sources = Array.isArray(idea.sources) && idea.sources.length
    ? idea.sources : [{title: idea.source, url: idea.url}];
  sources.forEach((item, index) => {
    if (index) source.append(' ／ ');
    if (typeof item.url === 'string' && /^https:\/\//i.test(item.url)) {
      const link = document.createElement('a');
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = item.title;
      source.append(link);
    } else {
      source.append(item.title || idea.source);
    }
  });
  $('shuffle').disabled = visibleIdeas().length < 2;
  $('updated').textContent = $('updated').dataset.loaded;
}

async function loadFeed() {
  try {
    const response = await fetch('./lab-feed.json', {cache: 'no-cache'});
    if (!response.ok) throw new Error('Feed unavailable');
    const feed = await response.json();
    const fields = ['id', 'field', 'title', 'source', 'url', ...Object.keys(cardFields)];
    ideas = feed.ideas.filter(idea => idea && fields.every(name => typeof idea[name] === 'string'));
    if (!ideas.length) throw new Error('Empty feed');
    $('updated').dataset.loaded = `${feed.updated} 更新 · ${ideas.length}枚`;
    $('field').replaceChildren(new Option('すべて', ''));
    for (const field of [...new Set(ideas.map(idea => idea.field))]) {
      $('field').add(new Option(field, field));
    }
    $('latest').disabled = false;
    $('latest').textContent = '最新に戻る';
    updateCardChoices();
    const requested = new URLSearchParams(location.search).get('card');
    showCard(ideas.find(idea => idea.id === requested) || ideas[0]);

  } catch {
    $('updated').textContent = 'カードを読み込めませんでした。';
    $('latest').textContent = '読み込み直す';
    $('latest').disabled = false;
  }
}

function updateCardChoices() {
  $('card-choice').replaceChildren(...visibleIdeas().map(idea => new Option(idea.title, idea.id)));
  $('card-choice').disabled = false;
}

$('field').onchange = () => {
  updateCardChoices();
  showCard(visibleIdeas()[0]);
};
$('card-choice').onchange = () => showCard(ideas.find(idea => idea.id === $('card-choice').value));
$('previous').onclick = () => {
  const filtered = visibleIdeas();
  showCard(filtered[filtered.indexOf(activeCard) - 1]);
};
$('next').onclick = () => {
  const filtered = visibleIdeas();
  showCard(filtered[filtered.indexOf(activeCard) + 1]);
};
$('shuffle').onclick = () => showCard(pick(visibleIdeas().filter(idea => idea !== activeCard)));
$('latest').onclick = () => {
  if (!ideas.length) return loadFeed();
  $('field').value = '';
  updateCardChoices();
  showCard(ideas[0]);
};
$('save-card').onclick = event => {
  const body = Object.entries(cardFields).map(([key, label]) => `${label}　${activeCard[key]}`);
  if (activeCard.timeline?.length) body.push('実例の歩み\n' + activeCard.timeline.join('\n'), activeCard.turningPoint || '');
  const sources = activeCard.sources || [{title: activeCard.source, url: activeCard.url}];
  body.push(...sources.map(source => `出典　${source.title} ${source.url}`.trim()));
  saveMemo('作品課題', activeCard.title, body.join('\n\n'), event.currentTarget);
};
loadFeed();
