(() => {
  'use strict';

  const tabs = [
    ['home', '⌂', 'ホーム'],
    ['explore', '✦', '発想を探す'],
    ['notes', '✎', '設定・メモ'],
    ['build', '◇', '組み立てる']
  ];
  const labels = {
    'shelf.html': '好みが育つ発想棚',
    'lab.html': '発想実験室',
    'study.html': '創作の勉強部屋',
    'quest.html': 'Idea Quest',
    'studio.html': '発想スタジオ',
    'map.html': '世界観マップ',
    'connections.html': '関係・年代記',
    'radar.html': '発展テーマを探す',
    'import-tree.html': '世界観ツリーの一括取り込み'
  };
  const noteLabels = {
    world: '世界観', characters: 'キャラクター', plot: 'プロット', memo: '創作メモ',
    prompt: '発想の種', discussion: 'ChatGPTで壁打ち'
  };
  const storageKey = 'creative-tools-last-screen';
  const navigation = document.createElement('nav');
  navigation.className = 'workspace-nav';
  navigation.setAttribute('aria-label', 'Creative Tools');
  for (const [key, icon, label] of tabs) {
    const link = document.createElement('a');
    link.href = key === 'home' ? './index.html' : './index.html#' + key;
    link.dataset.destination = key;
    link.innerHTML = '<span aria-hidden="true">' + icon + '</span>' + label;
    navigation.append(link);
  }
  document.body.append(navigation);

  function updateNavigation(group) {
    for (const link of navigation.children) {
      if (link.dataset.destination === group) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    }
  }

  function remember(destination) {
    try { localStorage.setItem(storageKey, destination); } catch {}
  }

  function updateResume() {
    const button = document.querySelector('#workspace-resume');
    if (!button) return;
    let destination;
    try { destination = localStorage.getItem(storageKey); } catch {}
    const label = destination?.startsWith('#')
      ? Object.hasOwn(noteLabels, destination.slice(1)) && noteLabels[destination.slice(1)]
      : Object.hasOwn(labels, destination) && labels[destination];
    if (label) {
      button.href = destination;
      button.textContent = label + 'を再開';
    }
  }

  const filename = location.pathname.split('/').pop();
  if (Object.hasOwn(labels, filename)) remember(filename);
  updateNavigation(document.body.dataset.workspaceGroup);
  window.addEventListener('workspace-route', ({detail}) => {
    updateNavigation(detail.group);
    if (detail.key==='write') remember('#memo');
    else if (detail.label && Object.hasOwn(noteLabels, detail.key)) remember('#' + detail.key);
    updateResume();
  });
  window.addEventListener('pageshow', updateResume);
  window.dispatchEvent(new Event('workspace-ready'));
})();
