'use strict';
(() => {
  // Phones have no menu bar, so there the quick menu also lists the page sections.
  const menu = document.getElementById('actionsDialog');
  const sections = document.createElement('nav');
  sections.className = 'menu-sections';
  sections.setAttribute('aria-label','페이지 안에서 이동');
  for (const link of document.querySelectorAll('.pill-nav a')) {
    const item = document.createElement('a');
    item.className = 'action-item';
    item.href = link.hash;
    item.textContent = link.textContent;
    sections.append(item);
  }
  // Close first: the page cannot scroll while a dialog is open.
  sections.addEventListener('click',event => { if (event.target.closest('a')) menu.close(); });
  menu.querySelector('.action-menu').prepend(sections);

  // The index marks the case being read: the last one whose heading has passed the upper part of the window.
  const links = [...document.querySelectorAll('.case-index a')];
  const stories = links.map(link => document.getElementById(link.hash.slice(1)));
  // On small screens the index scrolls away, so a short copy of it stays under the header.
  const jump = document.createElement('nav');
  jump.className = 'case-jump';
  jump.setAttribute('aria-label','대표 사례 바로 가기');
  const jumps = links.map(link => {
    const item = document.createElement('a');
    item.href = link.hash;
    item.textContent = link.dataset.short;
    return item;
  });
  jump.append(...jumps);
  document.querySelector('.cases').before(jump);
  let queued = false;
  function mark() {
    queued = false;
    const line = innerHeight * .4;
    const current = stories.findLastIndex(story => story.getBoundingClientRect().top <= line);
    for (const list of [links,jumps]) list.forEach((link,i) => {
      if (i === Math.max(current,0)) link.setAttribute('aria-current','true');
      else link.removeAttribute('aria-current');
    });
    // Keep the marked name in view without moving the page.
    const now = jumps[Math.max(current,0)];
    jump.scrollLeft = now.offsetLeft - (jump.clientWidth - now.offsetWidth) / 2;
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(mark); } };
  addEventListener('scroll',queue,{passive:true});
  addEventListener('resize',queue);
  mark();

  // Going back from a detail sheet returns to where the reader was, not to the section in the address.
  const isSheet = hash => hash.startsWith('#experience/');
  let place = null;
  document.addEventListener('click',event => {
    if (event.target.closest('main [data-experience]')) place = scrollY;
  },true);
  addEventListener('hashchange',event => {
    if (place !== null && isSheet(new URL(event.oldURL).hash) && !isSheet(location.hash)) scrollTo({top:place,behavior:'instant'});
  });

  // Each filter says how many activities it leaves.
  const cards = [...document.querySelectorAll('#experienceGrid .experience-card')];
  for (const button of document.querySelectorAll('#experienceFilter [data-filter]')) {
    const id = button.dataset.filter;
    const count = document.createElement('span');
    count.className = 'tab-count';
    count.textContent = id === 'all' ? cards.length : cards.filter(card => card.dataset.competency === id).length;
    button.append(count);
  }
})();
