// Builds the sales page: the section index on the left, then each case as a short story with one picture of the work.
// Every case, chart label and basis is in the generated HTML, so print and no-JS reads lose nothing.
const icon = (path) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
const open = icon('m9 5 7 7-7 7');
const down = icon('M12 4v16m-7-7 7 7 7-7');
const target = ({experience,tab = 0}) => `data-experience="${experience}" data-tab="${tab}"`;
const rate = (value,base) => (100 * value / base).toFixed(1);
// Keep compact quantities together without forcing the whole sentence onto one line.
const phrase = text => text
  .replace(/\d+명 중 \d+명|\d+건 중(?: \d+건)?|음료 (?:3종 )?720병|(?:기초 |심화 )?ICT (?:기능|접목)|PDF 생성|수료증 제작비|공통 4개 항목|취업캠프 운영|연인원 12명|경기 중|확정한 뒤|할 수 있는|시범 수업|교사 21명|교재 3편|업체 2곳|서류 2종|조합 90개|90개 조합|약 [\d,]+명|(?:함께|직접) (?=[가-힣]+)|알아야 했습니다|(?:함께|나눠) 쓰자고|한 뒤|발송 전에는|수요 설문(?= \d)|행사 후|다른 팀과도|(?:원|지출)품의 작성|메일로 회신/g,
    match=>match.replaceAll(' ','\u00a0'))
  .replace(/(\d+건)(?=\(\d)/g,'$1\u2060')
  .replace(/([%)])(?=[가-힣])/g,'$1\u2060');

// Names such as K-뉴딜 and Team-Mate, and the pair 기획·운영, stay in one piece on narrow phones.
const whole = text => text.replace(/([A-Za-z]-)(?=[A-Z가-힣])/g,'$1\u2060').replace(/기획·운영/g,'기획\u2060·\u2060운영');

// Each sentence of a case starts on its own line.
const sentences = text => text.split(/(?<=다\.) /);

// The opening introduces the person: a greeting, then one line for each kind of work.
function selfIntro(variant, name, facts, esc) {
  return `<aside class="self" aria-labelledby="selfHeading">
      <img src="./assets/media/profile-suit-3x4.webp" alt="${esc(name)} 프로필 사진" width="240" height="320" fetchpriority="high">
      <div class="self-head"><h2 id="selfHeading">안녕하세요, <span class="keep">${esc(name)}입니다.</span></h2>${facts}</div>
      <p class="self-text">${sentences(variant.intro.join(' ')).map(line=>`<span>${esc(phrase(line))}</span>`).join(' ')}</p>
      <dl>${variant.strengths.map(([label,text])=>`<div><dt>${esc(label)}</dt><dd>${esc(phrase(text))}</dd></div>`).join('')}</dl>
    </aside>`;
}

// Each figure states its base and what I did for it; the whole column opens the evidence, or leads to a section of the page.
function figures(items, esc) {
  return `<div class="band"><ul class="highlight-list" aria-label="숫자로 보는 활동">${items.map(item =>
    `<li class="highlight">${item.section ? `<a href="#${item.section}">` : `<button type="button" ${target(item)}>`}
      <span class="highlight-value">${item.value}<small>${esc(item.suffix)}</small></span>
      <span class="highlight-label">${esc(phrase(item.label))}</span>
      <span class="highlight-note">${item.note.split(' · ').map(part=>`<span>${esc(phrase(part))}</span>`).join('')}</span>
      <span class="highlight-part"><span>맡은 일</span>${item.part.split(', ').map(part=>part.length > 15 ? esc(whole(part)) : `<span class="keep">${esc(part)}</span>`).join(', ')}</span>
      <span class="highlight-more">${esc(item.more ?? '근거 보기')} ${item.section ? down : open}</span>
    ${item.section ? '</a>' : '</button>'}</li>`).join('')}</ul></div>`;
}

// Work in order. The colour gets stronger with each stage.
const stages = (items, esc) => `<ol class="stages stages-${items.length}">${items.map(item=>`<li>
      <p><b>${esc(item.name)}</b>${item.doc ? `<span>${esc(item.doc)}</span>` : ''}${item.date ? `<time>${esc(item.date)}</time>` : ''}</p>
      <ul>${item.items.map(text=>`<li>${esc(phrase(text))}</li>`).join('')}</ul></li>`).join('')}</ol>`;

function goalEvidence({goal,stages:items}, esc) {
  const row = (kind,label,count) => `<div class="goal-line goal-${kind}"><span>${label}</span><span class="goal-track"><span style="width:${rate(count,goal.base)}%"></span></span><b>${rate(count,goal.base).replace('.0','')}%<small>${count}명</small></b></div>`;
  return `<h4>목표를 상회한 설문 응답률</h4>
    <div class="goal">${row('target','목표',goal.target)}${row('reached','실제',goal.reached)}</div>
    <h4>성과관리 담당으로 한 일</h4>
    ${stages(items,esc)}`;
}

function offerEvidence(variant, esc) {
  const {rows} = variant.details.geocup.groups.geocup.measures;
  const total = variant.supplies.reduce((sum,[,n])=>sum+n,0);
  return `<h4>업종별로 다르게 제안한 홍보 기회</h4>
    <dl class="offers">${rows.map(([sector,offer,audience])=>
      `<div><dt>${esc(sector)}</dt><dd>${esc(phrase(offer))}<span>${esc(phrase(audience))}</span></dd></div>`).join('')}</dl>
    <h4>실제로 후원받은 음료 ${total}병</h4>
    <ul class="supplies">${variant.supplies.map(([name,n],i)=>`<li class="shade-${i}" style="--n:${n}"><b>${n}병</b><span>${esc(name)}</span></li>`).join('')}</ul>`;
}

// What used to be done by hand beside how it is done now, one kind of work per row.
const shiftEvidence = ({shift}, esc) => `<h4>확인서 발급 방식을 이렇게 바꿨습니다</h4>
    <div class="shift-head" aria-hidden="true"><span></span><span>기존 방식</span><span>현재 방식</span></div>
    <ol class="shift">${shift.map(row=>`<li${row.byHand ? ' class="is-hand"' : ''}><b>${esc(row.name)}</b>
      <p class="was"><span>기존</span>${esc(phrase(row.was))}</p>
      <p class="now"><span>${row.byHand ? '직접' : 'AI'}</span>${esc(phrase(row.now))}</p></li>`).join('')}</ol>
    <p class="evidence-note">기존 방식은 연수생 업무 매뉴얼에 적힌 절차입니다.</p>`;

const eventEvidence = ({stages:items}, esc) => `<h4>수료식 원품의부터 지출품의까지</h4>
    ${stages(items,esc)}`;

function evidence(entry,variant,esc) {
  if (entry.id === 'analysis') return goalEvidence(entry,esc);
  if (entry.id === 'proposal') return offerEvidence(variant,esc);
  if (entry.id === 'improvement') return shiftEvidence(entry,esc);
  if (entry.id === 'execution') return eventEvidence(entry,esc);
  throw Error('Unknown sales example: '+entry.id);
}

function casebook(variant,content,esc) {
  const step = ([label,text]) => `<div><dt>${esc(label)}</dt><dd>${sentences(text).map(line=>`<span>${esc(phrase(line))}</span>`).join(' ')}</dd></div>`;
  const byId = new Map(content.experiences.map(item=>[item.id,item]));
  const stories = variant.competencies.map(entry=>{
    const [main,...related] = entry.links;
    const {period,format} = byId.get(main.experience);
    const {image} = entry;
    return `<article class="story" id="competency-${entry.id}" aria-labelledby="topic-${entry.id}">
      <header class="story-head">
        <p class="story-name">${esc(entry.name)}${entry.tag ? `<span>${esc(entry.tag)}</span>` : ''}</p>
        <h3 id="topic-${entry.id}">${esc(entry.title).replace('\n',' <br>')}</h3>
        <p class="story-meta"><span>${esc(whole(entry.label))}</span><span class="story-when"><span>${esc(period)}</span><span>${esc(entry.format ?? format)}</span></span></p>
        <ul class="print-figures">${entry.stats.map(stat=>`<li>${esc(stat.label)} <b>${esc(stat.text)}</b></li>`).join('')}</ul>
      </header>
      <dl class="steps">${entry.steps.slice(0,-1).map(step).join('')}</dl>
      <div class="story-side"><dl class="steps result">${step(entry.steps.at(-1))}</dl>
      <figure class="plate-photo crop-${esc(image.crop)}"><img src="${esc(image.src)}" alt="${esc(image.alt)}" width="${image.width}" height="${image.height}" loading="lazy" decoding="async"><figcaption>${esc(image.caption)}</figcaption></figure></div>
      <div class="evidence">${evidence(entry,variant,esc)}</div>
      <div class="story-foot">
        <button class="btn btn-secondary story-open" type="button" ${target(main)}>${esc(main.label)} 자세히 보기 ${open}</button>
        <div class="related"><strong>관련 경험</strong>${related.map(link=>`<button type="button" ${target(link)}>${esc(link.label)}</button>`).join('')}</div>
      </div>
    </article>`;
  }).join('\n    ');
  const index = variant.competencies.map(entry=>{
    const stat = entry.stats[entry.keyStat];
    return `<li><a href="#competency-${entry.id}" data-short="${esc(entry.short)}"><b>${esc(entry.name)}</b><span>${esc(whole(entry.label))}</span><span>${esc(stat.label)} <em>${esc(stat.text)}</em></span></a></li>`;
  }).join('');
  return `<section class="section competencies" id="competencies" aria-labelledby="competencyHeading">
    <div class="section-head"><h2 id="competencyHeading">대표 사례</h2><p class="section-note">네 사례를 문제, 근거, 실행, 결과 순서로 정리했습니다.</p>
      <ol id="heroSkills" class="case-index" aria-label="역량별 대표 사례">${index}</ol></div>
    <div class="cases">${stories}</div>
  </section>`;
}

export function salesPage(page,variant,esc,sub,content) {
  const profile = page.match(/<aside class="profile-card"[\s\S]*?<\/aside>/)?.[0];
  if (!profile) throw Error('Missing profile');
  const quickButton = /<button [^>]*id="quickActions".*?<\/button>/;
  const printButton = /<button [^>]*id="printResume".*?<\/button>/;
  const quick = page.match(quickButton)?.[0];
  const print = page.match(printButton)?.[0];
  if (!quick || !print) throw Error('Missing header controls');
  const {name,education} = content.profile;
  const current = content.experiences.find(item=>item.id === 'kcci');
  const changes = [
    [/<p class="hero-kicker" data-reveal>([^<]*)<\/p>/, `<p class="hero-kicker"><b>${esc(name)}</b><span>${esc(variant.kicker)}</span></p>`],
    [/<p class="hero-lead" data-reveal>[^<]*<\/p>/, `<p class="hero-lead">${esc(phrase(variant.lead))}</p>`],
    [quickButton,''],
    [printButton,print+'\n      '+quick.replace('id="quickActions"','id="quickActions" title="빠른 메뉴"')],
    [/<\/head>/, '<link rel="stylesheet" href="./sales.css">\n  <script src="./sales.js" defer></script>\n</head>'],
    [/<span class="brand-mark".*?<\/span>/, '<img class="brand-photo" src="./assets/media/profile-suit-3x4.webp" alt="" width="40" height="40">'],
    [/data-nav="competencies">역량/, 'data-nav="competencies">대표 사례'],
    [/id="printResume">이력 요약</, 'id="printResume">이력 요약 PDF<'],
    [/<p class="hero-skills-label"[\s\S]*?<\/ol>/,''],
    [/<div class="hero-actions" data-reveal><a class="btn btn-primary" href="#competencies">.*?<\/a>(<button [\s\S]*?<\/button>)<\/div>/,
      `<div class="hero-actions"><a class="btn btn-primary" href="#competencies">대표 사례 보기 ${down}</a><button class="btn btn-secondary" type="button" id="profileOverview">전체 프로필</button></div>`],
    [/<aside class="profile-card"[\s\S]*?<\/aside>/,selfIntro(variant,name,`<ul aria-label="학력과 현재 활동"><li>${esc(education)}</li><li>${esc(current.title)} <span class="keep">${esc(current.period)}</span></li></ul>`,esc)],
    [/<div class="band">[\s\S]*?<section class="section competencies"[\s\S]*?<\/section>/,figures(variant.highlights,esc) + '\n    ' +casebook(variant,content,esc)],
    [/<h2 id="experienceHeading">경험<\/h2>/, '<h2 id="experienceHeading">경험</h2><p class="section-note">대표 사례를 포함한 활동 전체입니다. 누르면 맡은 일과 결과, 사진을 볼\u00a0수\u00a0있습니다.</p>'],
    [/<div class="career-list"/,profile.replace(' data-reveal','').replace(/<div class="profile-intro">[\s\S]*?<\/div>/,'').replace('fetchpriority="high"','loading="lazy"')
      .replace(/(<h2 class="profile-name"[\s\S]*?<\/h2>)/,`$1<p class="profile-school">${esc(education)}</p>`)+'\n      <div class="career-list"']
  ];
  return changes.reduce((html,[re,replacement])=>sub(html,re,replacement),page);
}
