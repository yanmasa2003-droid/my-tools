'use strict';

const $ = id => document.getElementById(id);
const KEY = 'creative-tools-private-v2';
const cardFields = {
  observation: '題材', principle: '借りる仕組み', character: 'キャラ',
  plot: 'ストーリー', world: '世界観', question: '掘り下げる問い'
};

const experiments = [
  {
    title: '停止鐘は誰が鳴らす？',
    setup: '資格のない見習いが異常を発見。止めると、向こう岸に向かう薬の搬送が中断します。',
    controls: [
      ['停止権限', '現場全員', '責任者のみ'],
      ['迂回路', '手押し船がある', '橋しかない']
    ],
    outcomes: [
      ['見習いが停止鐘を鳴らす。指導役は異常の確認に残り、見習いは船頭への交渉を任される。',
       '見習いが止めた鐘を、薬の受取人も聞く。再開できるまでの間、この判断を本人に説明する役が必要になる。'],
      ['責任者を探す間に、船頭が薬を運ぶ。見習いは届け先を救ったが、橋の異常を疑った理由は誰にも伝わっていない。',
       '責任者が薬の通過を待つと決める。見習いは決裁を待つか、橋の入口で直接伝えるか迫られる。']
    ]
  },
  {
    title: '証言が旅をする',
    setup: '寓話として語られている街の事故に、別の町から目撃情報が届きました。',
    controls: [
      ['使える経路', '親しい仲間', '年に一度会う知人'],
      ['証言の条件', '名前を出せる', '匿名が条件']
    ],
    outcomes: [
      ['仲間が公開討論で証言に立つ。詳しい記憶が武器になる一方、全員が同じ場所から見ていたと判明する。',
       '身内だけで証言を預かる。証言者を守りながら、同じ情報に別の経路からたどり着く必要がある。'],
      ['旅商人が別の町の記録と名を貸す。記録同士を照合できるようになり、街の公式見解を覆す機会が生まれる。',
       '知人の情報は新しい調査先を示す。公の場では出せないため、主人公は自分が見た証拠を探しに出る。']
    ]
  },
  {
    title: '繰り返す合図の意味を変える',
    setup: '二人の芸人が、開演のたびに同じ作中オリジナルの口上を交わします。',
    controls: [
      ['先に口を開く人', '強気な相方', '普段は聞き役'],
      ['返答', 'いつも通り', 'あえて黙る']
    ],
    outcomes: [
      ['客席はいつもの競り合いとして笑う。聞き役が返答の直後だけ視線を外し、強気な相方だけが違和感を拾う。',
       '演目が止まる。強気な相方は観客に向けた言葉を途中で切り、最初に言葉を届ける相手を変える。'],
      ['型は守られるが、先手を取った聞き役に視線が集まる。強気な相方はいつもの言葉が支えに聞こえたと終演後に気づく。',
       '聞き役が相手の沈黙をそのまま舞台に残す。即興で一人の口上に続けるか、幕を下ろすかを初めて自分で決める。']
    ]
  }
];

let ideas = [];
let activeCard;
let combination;
let activeTrial;
let settings = [];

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
  $('cross-base').textContent = '元の題材　' + idea.title;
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
    $('combine').disabled = ideas.length < 2;
    $('random-combine').disabled = ideas.length < 2;
    updateCardChoices();
    $('partner').replaceChildren(new Option('異分野からランダム', ''),
      ...ideas.map(idea => new Option(idea.field + ' ／ ' + idea.title, idea.id)));
    $('partner').disabled = false;
    $('random-partner').disabled = ideas.length < 2;
    const requested = new URLSearchParams(location.search).get('card');
    showCard(ideas.find(idea => idea.id === requested) || ideas[0]);
    if (location.hash === '#cross' || location.hash === '#trial') {
      $(location.hash.slice(1)).scrollIntoView();
    }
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


function readStored(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) || fallback;
  } catch {
    return fallback;
  }
}

function worldDirection() {
  const saved = readStored('creative-world-direction-v1', {});
  return typeof saved.text === 'string' && saved.text.trim()
    ? saved.text
    : '現実に近い暮らし、道具、武術、仕事、国家を土台にした異能バトル。架空の技術は日常の用途や制度と結びつける。大きな例外は物語の要所に絞り、普段の法則との違いを描く。';
}

function showDirection() {
  $('world-direction').textContent = '作品方針　' + worldDirection();
}

function refreshSettings() {
  const selected = $('setting').value;
  const notes = readStored(KEY, []);
  const studio = readStored('creative-idea-studio-v1', {});
  settings = [];
  if (Array.isArray(notes)) {
    notes.forEach((note, index) => {
      if (!note || typeof note.title !== 'string' || typeof note.body !== 'string') return;
      if (!['世界観', 'キャラクター', 'プロット'].includes(note.category)) return;
      settings.push({id: 'memo-' + index, title: note.title, body: note.body,
        label: 'メモ ／ ' + note.category + ' ／ ' + note.title + '（' + (note.status || '未分類') + '）'});
    });
  }
  if (Array.isArray(studio.nodes)) {
    studio.nodes.forEach((node, index) => {
      if (!node || typeof node.title !== 'string' || (node.id === 'root' && !node.detail)) return;
      settings.push({id: 'node-' + index, title: node.title,
        body: typeof node.detail === 'string' ? node.detail : '',
        label: '世界観ツリー ／ ' + (node.type || '設定') + ' ／ ' + node.title});
    });
  }
  $('setting').replaceChildren(new Option('設定を使わずに試す', ''),
    ...settings.map(setting => new Option(setting.label, setting.id)));
  if (settings.some(setting => setting.id === selected)) $('setting').value = selected;
  $('random-setting').disabled = settings.length === 0;
  $('settings-status').textContent = settings.length
    ? 'この端末から ' + settings.length + ' 件の設定を読み込みました。'
    : 'この端末に設定が見つかりません。Creative Toolsで世界観・キャラクター・プロットを保存するか、設定のバックアップを取り込むと選べます。';
  showSetting();
}

function showSetting() {
  const setting = settings.find(item => item.id === $('setting').value);
  $('setting-preview').hidden = !setting;
  $('setting-body').textContent = setting?.body || '名称のみの設定です。';
}

$('refresh-settings').onclick = refreshSettings;
$('setting').onchange = showSetting;
$('random-setting').onclick = () => {
  const different = settings.filter(setting => setting.id !== $('setting').value);
  const setting = pick(different.length ? different : settings);
  if (!setting) return;
  $('setting').value = setting.id;
  showSetting();
};
window.addEventListener('storage', event => {
  if (event.key === KEY || event.key === 'creative-idea-studio-v1' || event.key === null) refreshSettings();
  if (event.key === 'creative-world-direction-v1' || event.key === null) showDirection();
});
window.addEventListener('pageshow', () => {
  refreshSettings();
  showDirection();
});

$('random-partner').onclick = () => {
  const different = ideas.filter(idea => idea.id !== activeCard.id && idea.id !== $('partner').value);
  const candidates = different.length ? different : ideas.filter(idea => idea.id !== activeCard.id);
  $('partner').value = pick(candidates).id;
};

$('combine').onclick = () => {
  const first = activeCard;
  const otherCards = ideas.filter(idea => idea.id !== first.id);
  const otherFields = otherCards.filter(idea => idea.field !== first.field);
  const different = otherFields.length ? otherFields : otherCards;
  const otherChoices = different.filter(idea => idea.id !== combination?.secondId);
  const second = ideas.find(idea => idea.id === $('partner').value)
    || pick(otherChoices.length ? otherChoices : different);
  if (first.id === second.id) {
    $('settings-status').textContent = '別の題材を選んでください。同じカードが選ばれています。';
    return;
  }
  const setting = settings.find(item => item.id === $('setting').value);
  const focus = $('focus').value.trim() || setting?.title || '';
  const parts = [
    `作品方針\n${worldDirection()}`,
    `試す場面　${focus || '登場人物が公の場で決断を迫られる場面'}`
  ];
  if (setting) {
    parts.push(`選んだ既存設定　${setting.title}\n${setting.body || '名称のみ。詳細は相談時に補う。'}`);
  }
  parts.push(
    '当てはめ方\n題材の因果関係を、身近な暮らし・道具・武術・仕事・制度に置き換えて試す。大きな異常を使う場合は、普段の法則との境界を一つ描く。',
    `借りる仕組み（${first.field}）\n${first.principle}\n舞台案　${first.world}`,
    `圧力をかける出来事（${second.field}）\n${second.plot}`,
    setting
      ? `当てはめて試す\n「${setting.title}」の人物・組織・場所のうち、誰が上の仕組みを必要としている？ もう一方の出来事で、その仕組みを守ると失うものを一つ決める。既存設定の本文と衝突する条件は、変更案として書き出す。`
      : '試し書き\n二つが同じ日に起こるとしたら、誰が舞台のルールを守り、誰が例外を求める？ 両者の最初の一言を一行ずつ書く。',
    `掘り下げる問い\n${first.question}\n${second.question}`,
    `題材　${first.source} ${first.url}\n${second.source} ${second.url}`
  );
  combination = {
    secondId: second.id,
    title: focus ? `${focus}の掛け合わせ` : `${first.field} × ${second.field}`,
    body: parts.join('\n\n')
  };
  $('combination').textContent = combination.body;
  $('save-cross').hidden = false;
  $('copy-scene').hidden = false;
};
$('random-combine').onclick = () => {
  const candidates = visibleIdeas().filter(idea => idea.id !== activeCard.id);
  showCard(pick(candidates.length ? candidates : visibleIdeas()));
  $('partner').value = '';
  if (settings.length) {
    const different = settings.filter(setting => setting.id !== $('setting').value);
    $('setting').value = pick(different.length ? different : settings).id;
    showSetting();
  }
  $('combine').onclick();
};

$('save-cross').onclick = event => saveMemo('作品課題', combination.title, combination.body, event.currentTarget);

$('copy-scene').onclick = async event => {
  const button = event.currentTarget;
  const feedback = $('feedback');
  const prompt = [
    '『カイの彷徨（カイの咆哮）』に取り入れる仮案を、以下の二つの題材から作ってください。',
    '今ある設定を前提に、誰の視点で始まり、どんな二択を迫られ、選択の代償がその街の暮らしや制度にどう残るかを、一場面にしてください。',
    '設定とぶつかる点があれば明記し、不明点は仮定としてください。',
    combination.body
  ].join('\n\n');
  try {
    await navigator.clipboard.writeText(prompt);
    feedback.textContent = '相談文をコピーしました。';
  } catch {
    feedback.textContent = 'コピーできませんでした。掛け合わせの本文を選択してコピーできます。';
  }
  button.after(feedback);
};


function updateTrial() {
  const experiment = experiments[Number($('experiment').value)];
  const controls = [...$('parameters').querySelectorAll('select')];
  const [first, second] = controls.map(control => Number(control.value));
  const outcome = experiment.outcomes[first][second];
  const conditions = controls.map(control => control.selectedOptions[0].textContent).join(' ／ ');
  $('outcome').textContent = outcome;
  activeTrial = {title: experiment.title, body: `${conditions}\n${outcome}`};
}

function showExperiment() {
  const experiment = experiments[Number($('experiment').value)];
  $('setup').textContent = experiment.setup;
  $('parameters').replaceChildren(...experiment.controls.map(([name, ...choices]) => {
    const label = document.createElement('label');
    label.textContent = name;
    const select = document.createElement('select');
    choices.forEach((choice, i) => select.add(new Option(choice, String(i))));
    select.onchange = updateTrial;
    label.append(select);
    return label;
  }));
  $('comparison').hidden = true;
  updateTrial();
}

experiments.forEach((experiment, i) => $('experiment').add(new Option(experiment.title, String(i))));
$('experiment').onchange = showExperiment;
$('pin').onclick = () => {
  $('pinned').textContent = activeTrial.body;
  $('comparison').hidden = false;
};
$('save-trial').onclick = event => saveMemo('プロット', activeTrial.title, activeTrial.body, event.currentTarget);
showExperiment();
refreshSettings();
showDirection();
loadFeed();
