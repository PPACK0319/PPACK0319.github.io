'use strict';
(() => {
  const $ = (selector) => document.querySelector(selector);
  const grid = $('#experienceGrid');
  const dialog = $('#detailDialog');
  const actionDialog = $('#actionsDialog');
  const imageDialog = $('#imageDialog');
  const header = $('#detailHeader');
  const body = $('#detailBody');
  const toast = $('#toast');
  const shared = window.PORTFOLIO_CONTENT ?? {experiences:[],awards:[],journey:[],certifications:[]};
  const variant = shared.variants?.[document.documentElement.dataset.portfolioVariant];
  const linkTabs = Boolean(variant?.linkTabs);
  const localPreview = linkTabs && location.protocol === 'file:';
  // A job page may word the shared experiences its own way (variant.details, keyed by experience id and tab id).
  // That wording goes into a copy made before anything reads it, so cards, links, awards, history and typed
  // links all open the same text, and the shared data and the other pages stay as they are.
  const ownWording = (item) => {
    const own = variant.details?.[item.id];
    if (!own) return item;
    const {groups = {}, detailCollection, ...fields} = own;
    return {...item, ...fields,
      ...(detailCollection ? {detailCollection:{...item.detailCollection, ...detailCollection}} : {}),
      detailGroups:(item.detailGroups ?? []).map((group) => ({...group, ...groups[group.id]}))};
  };
  const content = variant ? {...shared,
    experiences:shared.experiences.map(ownWording),
    journey:shared.journey.map((row) => ({...row, ...variant.journey?.[row.experienceId]})),
    certifications:variant.certifications ?? shared.certifications} : shared;
  const {assetUrl} = window.PortfolioDetails;
  const labels = { hrd: '대표 경험', competition: '공모전·수상', activity: '대외활동', work: '실무·프로젝트' };
  let currentId = null;
  let detailOrigin = null;
  let toastTimer;
  let viewerImages = [];
  let viewerIndex = 0;
  const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const imagesFor = (item) => (item.images ?? []).filter((img) => assetUrl(img.src));
  const paragraph = (text) => `<p>${escape(text)}</p>`;
  const list = (items) => `<ul>${items.map((text) => `<li>${escape(text)}</li>`).join('')}</ul>`;
  const section = (title, contents) => contents ? `<section class="detail-section"><h3>${escape(title)}</h3>${contents}</section>` : '';
  const careerPeriod = (row) => {
    const [date, ...meta] = row.period.split(' · ');
    return `<span class="career-date">${escape(date)}</span>${row.periodNote || meta.length ? `<span class="career-meta">${escape(row.periodNote ?? meta.join(' · '))}</span>` : ''}`;
  };
  function announce(message, error = false) {
    clearTimeout(toastTimer);
    if (linkTabs) (dialog.open ? dialog : document.body).append(toast);
    toast.textContent = message;
    toast.classList.toggle('error', error);
    toast.hidden = false;
    toastTimer = setTimeout(() => { toast.hidden = true; }, 3500);
  }
  // Representative cards stay selected; awarded collection members also open from their award rows.
  const isFeatured = (id) => variant?.cards.some((card) => card.experience === id) || content.experiences.some((item) => (item.id === id && item.hrd) || item.detailCollection?.experienceIds?.includes(id));
  const competencies = variant?.competencies ?? content.competencies ?? [];
  const experienceById = new Map(content.experiences.map((item) => [item.id,item]));
  // Cards follow the competency order, and inside one competency the order of its activity chips.
  const competencyRank = (item) => {
    const rank = competencies.findIndex((entry) => entry.id === item.competency);
    if (rank < 0) return competencies.length * 100;
    const chip = competencies[rank].links?.findIndex((link) => link.experience === item.id) ?? -1;
    return rank * 100 + (chip < 0 ? 99 : chip);
  };
  const cards = variant ? variant.cards.map((card) => ({...card,item:experienceById.get(card.experience)})) :
    content.experiences.filter((item) => item.hrd).sort((a,b) => competencyRank(a) - competencyRank(b)).map((item) => ({item,competency:item.competency}));
  const themes = ['theme-dark', 'theme-soft', 'theme-cobalt', 'theme-light'];
  const statValue = (stat) => stat.text ? `<span class="stat-value">${escape(stat.text)}</span>` : `<span class="stat-value"><span data-count="${Number(stat.value)}">${Number(stat.value).toLocaleString('ko-KR')}</span><small>${escape(stat.suffix ?? '')}</small></span>`;
  // Four competencies come first; each chip opens the activity (and tab) it is drawn from.
  function renderCompetencies() {
    const stack = $('#competencyStack');
    if (!stack) return;
    stack.innerHTML = competencies.map((entry, index) => {
      const src = assetUrl(entry.image?.src);
      const image = src ? `<figure class="comp-media"><img src="${escape(src)}" alt="${escape(entry.image.alt)}" loading="lazy" decoding="async" style="--pos:${escape(entry.image.position ?? 'center')}"></figure>` : '';
      const stats = (entry.stats ?? []).map((stat) => `<div class="comp-stat">${statValue(stat)}<span class="stat-label">${escape(window.PortfolioDetails.glue(stat.label))}</span></div>`).join('');
      const links = (entry.links ?? []).filter((link) => content.experiences.some((item) => item.id === link.experience)).map((link) => `<button type="button" class="comp-link" data-experience="${escape(link.experience)}"${Number.isInteger(link.tab) ? ` data-tab="${link.tab}"` : ''}>${escape(window.PortfolioDetails.glue(link.label))}</button>`).join('');
      // Wide photos get a wider column and keep their own shape; tall ones are trimmed only a little.
      const ratio = Number(entry.image?.width) / Number(entry.image?.height) || 1;
      const box = Math.min(Math.max(ratio, 0.9), 1.34);
      return `<article class="comp-card ${themes[index % themes.length]}${ratio >= 1.15 ? ' is-wide' : ''}" id="competency-${escape(entry.id)}" style="--i:${index};--box:${box.toFixed(3)}" aria-labelledby="competency-${escape(entry.id)}-name"><div class="comp-copy"><h3 class="comp-name" id="competency-${escape(entry.id)}-name">${escape(entry.name)}</h3><p class="comp-summary">${escape(window.PortfolioDetails.glue(entry.summary))}</p><div class="comp-stats">${stats}</div><div class="comp-links" aria-label="${escape(entry.name)} 관련 활동">${links}</div></div>${image}</article>`;
    }).join('');
  }
  // On phones the intro shows its first paragraph and opens the rest on request, so the key figures stay
  // near the top. Without JavaScript, or on wider screens, every paragraph shows.
  function setupIntro() {
    const intro = $('.profile-intro');
    if (!intro || intro.querySelectorAll('p').length < 2) return;
    intro.id = 'profileIntro';
    intro.classList.add('is-collapsible');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'intro-more';
    button.setAttribute('aria-controls', intro.id);
    button.setAttribute('aria-expanded', 'false');
    button.textContent = '소개 더 보기';
    button.addEventListener('click', () => {
      const open = intro.classList.toggle('is-open');
      button.setAttribute('aria-expanded', String(open));
      button.textContent = open ? '소개 접기' : '소개 더 보기';
    });
    intro.append(button);
  }
  // Key figures open the dark band; each job page brings its own set, the full page uses content.highlights.
  function renderHighlights() {
    const list = $('#highlightList');
    const items = variant?.highlights ?? content.highlights;
    if (!list || !items?.length) return;
    list.innerHTML = items.map((item) => `<li class="highlight"><span class="highlight-value"><span data-count="${Number(item.value)}">${Number(item.value).toLocaleString('ko-KR')}</span><small>${escape(item.suffix)}</small></span><span class="highlight-label">${escape(window.PortfolioDetails.glue(item.label))}</span><span class="highlight-note">${escape(window.PortfolioDetails.glue(item.note))}</span></li>`).join('');
  }
  function renderMarquee() {
    const track = $('#marqueeTrack');
    if (!track || !content.awards?.length) return;
    const items = content.awards.map((award) => `<span class="marquee-item">${escape(award.title)} <em>${escape(award.award.split(' · ')[0])}</em></span>`).join('');
    // Two identical halves let the band loop by sliding exactly half its width.
    track.innerHTML = `<div class="marquee-half">${items}</div><div class="marquee-half">${items}</div>`;
  }
  let activeFilter = 'all';
  function renderFilter() {
    const filter = $('#experienceFilter');
    if (!filter) return;
    const used = competencies.filter((entry) => cards.some((card) => card.competency === entry.id));
    filter.innerHTML = [{id:'all', name:'전체'}, ...used].map((entry) => `<button type="button" class="pill-tab" data-filter="${escape(entry.id)}" aria-pressed="${entry.id === activeFilter}">${escape(entry.name)}</button>`).join('');
    filter.addEventListener('click', (event) => {
      const button = event.target.closest('[data-filter]');
      if (!button || button.dataset.filter === activeFilter) return;
      activeFilter = button.dataset.filter;
      for (const pill of filter.querySelectorAll('[data-filter]')) pill.setAttribute('aria-pressed', String(pill === button));
      let shown = 0;
      for (const card of grid.querySelectorAll('.experience-card')) {
        const match = activeFilter === 'all' || card.dataset.competency === activeFilter;
        card.classList.toggle('is-filtered', !match);
        card.classList.remove('is-entering');
        if (match) { void card.offsetWidth; card.style.setProperty('--n', shown++); card.classList.add('is-entering'); }
      }
    });
  }
  function renderCards() {
    grid.setAttribute('aria-busy', 'false');
    grid.innerHTML = cards.map((card) => {
      const {item} = card;
      const images = imagesFor(item);
      const first = images.find((img) => img.src.split('/').pop() === card.imageFile) ?? images[0];
      const media = first ? `<div class="card-media${first.kind === 'photo' ? ' is-photo' : ''}${Number(first.height) > Number(first.width) * 1.2 ? ' is-portrait' : ''}"><img src="${escape(assetUrl(first.src))}" alt="${escape(first.alt)}" width="${Number(first.width) || 1200}" height="${Number(first.height) || 800}" loading="lazy" decoding="async"></div>` : '';
      const tag = competencies.find((entry) => entry.id === card.competency)?.name ?? item.hrdLabel ?? labels[item.type];
      const title = card.title ?? item.title;
      const summary = card.summary ?? item.takeaway ?? item.summary;
      const {rich} = window.PortfolioDetails;
      const text = card.facts ? `${card.org ? `<span class="card-org">${escape(window.PortfolioDetails.glue(card.org))}</span>` : ''}<span class="card-facts">${card.facts.map(([label,fact]) => `<span class="card-fact"><b>${escape(label)}</b><span>${rich(fact, card.keyFigures ?? [], new Set())}</span></span>`).join('')}</span>` :
        `<p class="card-summary">${rich(summary, card.keyFigures ?? item.keyFigures, new Set())}</p>`;
      return `<button type="button" class="experience-card${first ? '' : ' is-text'}" data-experience="${escape(item.id)}"${Number.isInteger(card.tab) ? ` data-tab="${card.tab}"` : ''} data-competency="${escape(card.competency ?? '')}" data-reveal aria-label="${escape(title)} 자세히 보기">${media}<div class="card-content"><span class="card-tag">${escape(tag)}</span><h3>${escape(window.PortfolioDetails.glue(title))}</h3>${text}<span class="card-period">${escape(card.period ?? item.period)}</span></div></button>`;
    }).join('');
  }
  function renderAwards() {
    $('#awardList').innerHTML = content.awards.map((award) => {
      const linked = award.experienceId && isFeatured(award.experienceId);
      // An award that is one tab of a bundled detail opens that bundle on its own tab.
      const bundle = linked ? content.experiences.find((item) => item.id !== award.experienceId && item.detailCollection?.experienceIds?.includes(award.experienceId)) : null;
      const groupIndex = award.groupId ? content.experiences.find((item) => item.id === award.experienceId)?.detailGroups?.findIndex((group) => group.id === award.groupId) ?? -1 : -1;
      const target = bundle ? `data-experience="${escape(bundle.id)}" data-tab="${bundle.detailCollection.experienceIds.indexOf(award.experienceId)}"` : `data-experience="${escape(award.experienceId)}"${groupIndex > 0 ? ` data-tab="${groupIndex}"` : ''}`;
      return `<${linked ? `button type="button" ${target}` : 'div'} class="award-row"><span class="award-date">${escape(award.date)}</span><span class="award-title">${escape(window.PortfolioDetails.glue(award.title))}</span><span class="award-badge">${escape(award.award)}</span></${linked ? 'button' : 'div'}>`;
    }).join('');
    $('#careerList').innerHTML = content.journey.map((row) => {
      const linked = row.experienceId && isFeatured(row.experienceId);
      return `<${linked ? `button type="button" data-experience="${escape(row.experienceId)}"` : 'div'} class="career-row"><span class="career-period">${careerPeriod(row)}</span><div class="career-content"><h3>${escape(window.PortfolioDetails.glue(row.title))}</h3><p>${escape(window.PortfolioDetails.glue(row.role))}</p></div></${linked ? 'button' : 'div'}>`;
    }).join('');
  }
  function showDialog(target) {
    if (!target.open) target.showModal();
    target.scrollTop = 0;
  }
  function openExperience(id, fromHash = false, tab) {
    // A bundled contest opens inside its bundle; an item the page does not list stays closed even from a typed link.
    const bundle = content.experiences.find((entry) => entry.id !== id && entry.detailCollection?.experienceIds?.includes(id));
    if (bundle) {
      if (fromHash) history.replaceState(null, '', `#experience/${encodeURIComponent(bundle.id)}`);
      return openExperience(bundle.id, fromHash, bundle.detailCollection.experienceIds.indexOf(id));
    }
    const listed = isFeatured(id) || competencies.some((entry) => entry.links?.some((link) => link.experience === id));
    const item = listed ? experienceById.get(id) : null;
    if (!item) { if (fromHash) announce('해당 경험을 찾을 수 없습니다. 목록에서 다시 선택해 주세요.', true); return; }
    // History traversal can emit both popstate and hashchange for the same route.
    if (dialog.open && currentId === id) {
      if (Number.isInteger(tab)) dialog.querySelector(`[data-case-tab="${tab}"]`)?.click();
      return;
    }
    closeDialog(imageDialog);
    if (linkTabs && !dialog.open) detailOrigin = fromHash ? null : location.hash;
    currentId = item.id;
    const initialTab = tab ?? (linkTabs ? 0 : variant?.cards.find((card) => card.experience === id)?.tab);
    const rendered = window.PortfolioDetails.render(item,labels[item.type],initialTab);
    header.innerHTML = rendered.header;
    body.innerHTML = rendered.body;
    dialog.classList.add('experience-detail');
    $('#copyDetail').hidden = false;
    showDialog(dialog);
    const hashFor = index => `#experience/${encodeURIComponent(id)}` +
      (linkTabs && index ? '/' + encodeURIComponent(item.detailGroups[index].id) : '');
    const onTab = linkTabs ? index => history.replaceState({experience:id}, '', hashFor(index)) : null;
    window.PortfolioDetails.mount(dialog,item,rendered.activeTab,onTab);
    const hash = hashFor(rendered.activeTab);
    if (!fromHash && location.hash !== hash) history.pushState({experience:id}, '', hash);
    if (fromHash && linkTabs && location.hash !== hash) history.replaceState({experience:id}, '', hash);
  }
  function openProfile() {
    closeDialog(imageDialog);
    window.PortfolioDetails.clear();
    dialog.classList.remove('experience-detail');
    currentId = null;
    header.innerHTML = '<p class="detail-eyebrow">프로필</p><h2 id="detailTitle">박중훈 <span class="profile-english">Park JungHun</span></h2><div class="detail-takeaway"><span>한 줄 소개</span><p>' + escape(variant?.profileLine ?? '소통은 유연하게, AI는 능숙하게.') + '</p></div><p class="detail-summary">' + escape([...document.querySelectorAll('.profile-info > div[data-summary]')].map((row) => `${row.querySelector('dt').textContent} ${row.querySelector('dd').textContent}`).join(' · ')) + '</p>';
    body.innerHTML = section('학업', paragraph(content.profile?.education ?? '건국대학교 지리학과 / 기술경영학과 복수전공')) + section('학점', content.profile?.gpa ? paragraph([content.profile.gpa, content.profile.gpaNote].filter(Boolean).join(' · ')) : '') + section('자격증', content.certifications?.length ? list(content.certifications.map((cert) => `${cert.name}${cert.date ? ' · ' + cert.date : ''}`)) : '') + section('주요 이력', content.journey.map((row) => `<div class="profile-history"><strong>${escape(row.title)}</strong><p>${escape(row.period)}${row.periodNote ? ' · '+escape(row.periodNote) : ''} · ${escape(row.role)}</p></div>`).join('')) + section('학업·활동 수상', content.awards.some((award) => award.profile) ? list(content.awards.filter((award) => award.profile).map((award) => `${award.title} · ${award.award} · ${award.date}`)) : '') + section('다루는 도구', '<p>Excel · PowerPoint · 한글(HWP) · Word · ArcGIS · QGIS · AI(ChatGPT Codex, Claude Code)</p>');
    $('#copyDetail').hidden = true;
    if (linkTabs) {
      // Let dates and credentials wrap as separate fields in the narrow profile sheet.
      const fields = dialog.querySelectorAll('.detail-summary, .detail-section p, .detail-section li, .profile-history strong');
      for (const el of fields) {
        const parts = el.textContent.split(/ · |(?<=[가-힣]) \/ /);
        if (parts.length === 1 || el.matches('.profile-history strong')) {
          el.textContent = window.PortfolioDetails.glue(el.textContent);
          continue;
        }
        const row = document.createElement('span');
        row.className = 'profile-parts';
        for (const part of parts) {
          const field = document.createElement('span');
          field.textContent = window.PortfolioDetails.glue(part);
          if (row.childElementCount) row.append(' ');
          row.append(field);
        }
        el.replaceChildren(row);
      }
    }
    showDialog(dialog);
  }
  function clearDetailHash() {
    if (!location.hash.startsWith('#experience/')) return;
    const destination = linkTabs ? detailOrigin : null;
    history.replaceState(null, '', `${location.pathname}${location.search}${destination ?? '#experiences'}`);
    // On direct entry there is no invoking button to restore focus to.
    if (linkTabs && destination === null) {
      const list = $('#experiences');
      list.tabIndex = -1;
      list.focus({preventScroll:true});
      list.scrollIntoView({block:'start',behavior:'instant'});
    }
  }
  function closeDialog(target) { if (target === dialog && imageDialog.open) imageDialog.close(); if (target.open) target.close(); }
  function showViewerImage(index) {
    viewerIndex = index;
    const image = viewerImages[index];
    const src = assetUrl(image.src);
    if (!src) return;
    $('#viewerImage').src = src;
    $('#viewerImage').alt = image.alt;
    $('#viewerCaption').textContent = image.caption;
    $('#imageTitle').textContent = '자료 크게 보기';
    $('.image-stage').classList.remove('is-zoomed');
    $('#toggleImageZoom').setAttribute('aria-pressed','false');
    $('#toggleImageZoom').textContent = '원본 크기';
    $('#viewerSequence').hidden = viewerImages.length < 2;
    $('#viewerPosition').textContent = `${viewerIndex+1} / ${viewerImages.length}`;
    $('#viewerPrevious').disabled = viewerIndex === 0;
    $('#viewerNext').disabled = viewerIndex === viewerImages.length-1;
    $('.image-stage').scrollTop = 0;
    $('.image-stage').scrollLeft = 0;
  }
  function openImage(button) {
    const key = button.dataset.galleryKey;
    const buttons = key ? [...dialog.querySelectorAll('[data-gallery-key]')].filter((candidate) => candidate.dataset.galleryKey === key) : [button];
    viewerImages = buttons.map((candidate) => ({src:candidate.dataset.imageSrc,alt:candidate.dataset.imageAlt ?? '',caption:candidate.dataset.imageCaption ?? ''}));
    showViewerImage(Math.max(0,buttons.indexOf(button)));
    showDialog(imageDialog);
  }
  $('#viewerPrevious').addEventListener('click',() => { if (viewerIndex>0) showViewerImage(viewerIndex-1); });
  $('#viewerNext').addEventListener('click',() => { if (viewerIndex<viewerImages.length-1) showViewerImage(viewerIndex+1); });
  imageDialog.addEventListener('keydown',(event) => {
    if ($('.image-stage').classList.contains('is-zoomed') || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    showViewerImage(Math.max(0,Math.min(viewerImages.length-1,viewerIndex+(event.key==='ArrowRight' ? 1 : -1))));
  });
  $('#toggleImageZoom').addEventListener('click', () => {
    const zoomed = $('.image-stage').classList.toggle('is-zoomed');
    $('#toggleImageZoom').setAttribute('aria-pressed',String(zoomed));
    $('#toggleImageZoom').textContent = zoomed ? '화면에 맞춤' : '원본 크기';
  });
  $('#closeImage').addEventListener('click', () => closeDialog(imageDialog));
  imageDialog.addEventListener('click', (event) => { if (event.target !== imageDialog) return; const rect = imageDialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeDialog(imageDialog); });
  for (const target of [dialog, actionDialog]) {
    target.addEventListener('click', (event) => { if (event.target !== target) return; const rect = target.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeDialog(target); });
    target.addEventListener('close', () => {
      // Native close events are queued; a reopened dialog owns its new content.
      if (target.open) return;
      if (target === dialog) {
        if (toast.parentElement === dialog) toast.hidden = true;
        window.PortfolioDetails.clear();
        clearDetailHash();
      }
      // Native dialogs restore focus, including the image viewer's parent sheet.
    });
  }
  if (localPreview) {
    $('#copyDetail').textContent = '공개 링크 복사';
    $('#sharePortfolio span').textContent = '포트폴리오 공개 링크 복사';
  }
  async function copyLink(detail = false) {
    const url = new URL(localPreview ? $('meta[property="og:url"]').content : location.href);
    url.hash = detail && currentId ? (linkTabs ? location.hash : `experience/${encodeURIComponent(currentId)}`) : '';
    try {
      await navigator.clipboard.writeText(url.href);
      announce(localPreview ? '공개 링크를 복사했습니다. 수정본은 배포 후 표시됩니다.' :
        detail ? '이 경험의 링크를 복사했습니다.' : '포트폴리오 링크를 복사했습니다.');
    } catch {
      announce(localPreview ? '공개 링크를 복사하지 못했습니다.' : '링크를 복사하지 못했습니다. 주소창의 주소를 직접 복사해 주세요.', true);
    }
  }
  function printSummary() { closeDialog(imageDialog); closeDialog(actionDialog); closeDialog(dialog); requestAnimationFrame(() => window.print()); }
  document.addEventListener('click', (event) => {
    const image = event.target.closest('[data-image-src]');
    if (image) { openImage(image); return; }
    const profile = event.target.closest('[data-profile]');
    if (profile) { openProfile(); return; }
    const card = event.target.closest('[data-experience]');
    if (card) openExperience(card.dataset.experience, false, card.hasAttribute('data-tab') ? Number(card.dataset.tab) : undefined);
  });
  $('#closeDetail').addEventListener('click', () => closeDialog(dialog));
  $('#backToList').addEventListener('click', () => {
    detailOrigin = null;
    closeDialog(dialog);
  });
  $('#copyDetail').addEventListener('click', () => copyLink(true));
  $('#profileOverview').addEventListener('click', openProfile);
  $('#quickActions').addEventListener('click', () => showDialog(actionDialog));
  $('#closeActions').addEventListener('click', () => closeDialog(actionDialog));
  $('#sharePortfolio').addEventListener('click', () => { closeDialog(actionDialog); copyLink(); });
    for (const selector of ['#printResume', '#printJourney', '#printPortfolio']) $(selector).addEventListener('click', printSummary);
  $('#goTop').addEventListener('click', () => { closeDialog(actionDialog); window.scrollTo({top:0, behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'}); });
  // An anchor from an earlier version of a job page leads to the section that took its place.
  function movedAnchor() {
    const moved = variant?.movedAnchors?.[location.hash.slice(1)];
    if (moved) location.replace(`#${moved}`);
  }
  function syncHash() {
    if (!location.hash.startsWith('#experience/')) {
      if (dialog.open && currentId) closeDialog(dialog);
      return;
    }
    let route;
    try { route = decodeURIComponent(location.hash.slice(12)); } catch { return; }
    const [id, group] = linkTabs ? route.split('/') : [route];
    const index = group ? experienceById.get(id)?.detailGroups?.findIndex(entry => entry.id === group) : 0;
    openExperience(id,true,linkTabs ? Math.max(index ?? 0, 0) : undefined);
  }
  window.addEventListener('hashchange', () => { syncHash(); movedAnchor(); });
  window.addEventListener('popstate', syncHash);
  if (!content?.experiences?.length) { grid.setAttribute('aria-busy','false'); grid.innerHTML = '<p class="empty-state">경험 정보를 불러오지 못했습니다. 페이지를 새로고침해 주세요.</p>'; announce('경험 정보를 불러오지 못했습니다.', true); return; }
  if ($('#profileGpa') && content.profile?.gpa) $('#profileGpa').textContent = content.profile.gpa;
  if ($('#profileCertifications') && content.certifications?.length) $('#profileCertifications').innerHTML = content.certifications.map((cert) => `<li>${escape(cert.name.replace('정보기술자격 ITQ','ITQ'))}</li>`).join('');
  renderCompetencies(); setupIntro(); renderHighlights(); renderMarquee(); renderFilter(); renderCards(); renderAwards(); syncHash(); movedAnchor();
  window.PortfolioMotion?.observe();
  document.dispatchEvent(new CustomEvent('portfolio:rendered'));
})();
