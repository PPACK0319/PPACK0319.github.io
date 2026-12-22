import {readFile,readdir,stat} from 'node:fs/promises';
import {resolve,dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const dist=join(root,'dist');
const errors=[];
const check=(condition,message)=>{if(!condition)errors.push(message);};
const plain=(text)=>text.replace(/<[^>]+>/g,'').replace(/&#8288;|&nbsp;|[\u2060\u00a0\s]/g,'');
const exists=async(path)=>{try{return (await stat(path)).isFile();}catch{return false;}};
const html=await readFile(join(dist,'index.html'),'utf8');
const code=await readFile(join(dist,'content.js'),'utf8');
const context={window:{}};
runInNewContext(code,context,{timeout:1000});
const data=context.window.PORTFOLIO_CONTENT;
check(data.experiences?.length>0,'No experiences');
const ids=data.experiences.map(x=>x.id);
check(new Set(ids).size===ids.length,'Duplicate experience IDs');
check(data.experiences.some(x=>x.hrd),'Default HRD filter has no experiences');
check(data.profile.englishName==='Park JungHun','Profile English name does not match the confirmed spelling');
for(const match of html.matchAll(/data-experience="([^"]+)"/g))check(ids.includes(match[1]),`Hero has no target: ${match[1]}`);
for(const exp of data.experiences){
  check(['competition','activity','work'].includes(exp.type),`Invalid type: ${exp.id}`);
  for(const key of ['title','period','summary','role'])check(typeof exp[key]==='string'&&exp[key].trim(),`Missing ${key}: ${exp.id}`);
  if(exp.hrd)check(Boolean(exp.hrdLabel?.trim()&&exp.hrdFocus?.trim()),`Missing HRD context: ${exp.id}`);
  for(const part of exp.detailSections??[]){
    check(Boolean(part.title?.trim()),`Missing detail section title: ${exp.id}`);
    check(Array.isArray(part.items)&&part.items.length>0&&part.items.every(x=>typeof x==='string'&&x.trim()),`Invalid detail section items: ${exp.id}`);
  }
  for(const img of exp.images??[]){
    check(/^\.\/assets\/media\/[a-zA-Z0-9._/-]+$/.test(img.src),`Unsafe image path: ${exp.id}`);
    check(await exists(resolve(dist,img.src)),`Missing image ${img.src}`);
    check(Boolean(img.alt),`Missing image alt: ${exp.id}`);
    check(Number(img.width)>0&&Number(img.height)>0,`Missing image ratio: ${exp.id}/${img.src}`);
    if(img.kind)check(['photo','slide'].includes(img.kind),`Invalid image kind: ${exp.id}`);
  }
  const groups=exp.detailGroups??[];
  check(groups.length>0,`Missing structured detail: ${exp.id}`);
  check(new Set(groups.map(group=>group.id)).size===groups.length,`Duplicate detail group: ${exp.id}`);
  const mediaNames=new Set((exp.images??[]).map(img=>img.src.split('/').pop()));
  for(const group of groups){
    check(Boolean(group.id?.trim()&&group.label?.trim()&&group.role?.trim()),`Missing detail group heading or role: ${exp.id}`);
    check(group.sections?.length>0,`Empty detail group: ${exp.id}/${group.id}`);
    for(const part of group.sections??[])check(Boolean(part.title?.trim()&&part.items?.length&&part.items.every(item=>typeof item==='string'&&item.trim())),`Invalid structured section: ${exp.id}/${group.id}`);
    for(const part of group.sections??[])if(part.subsections?.length){
      check(part.subsections.every(sub=>sub.title?.trim()&&sub.items?.length),`Invalid work subsection: ${exp.id}/${group.id}`);
      check(JSON.stringify(part.items)===JSON.stringify(part.subsections.flatMap(sub=>sub.items)),`Work grouping lost source items: ${exp.id}/${group.id}`);
    }
    check(new Set(group.imageFiles??[]).size===(group.imageFiles??[]).length,`Duplicate group image: ${exp.id}/${group.id}`);
    for(const name of group.imageFiles??[])check(mediaNames.has(name),`Unmapped group image: ${exp.id}/${group.id}/${name}`);
  }
  if(exp.detailCollection){
    check(JSON.stringify(exp.detailCollection.experienceIds)===JSON.stringify(groups.map(group=>group.id)),`Collection tabs mismatch: ${exp.id}`);
    for(const id of exp.detailCollection.experienceIds)check(data.awards.some(award=>award.experienceId===id)&&data.experiences.some(item=>item.id===id&&item.type==='competition'),`Unawarded item in competition collection: ${id}`);
  }
}
check(JSON.stringify(data.experiences.find(exp=>exp.id==='kcci')?.detailGroups.map(group=>group.id))===JSON.stringify(['team-mate','camp','education']),'Internship activity groups do not match the confirmed structure');
check(!data.experiences.some(exp=>(exp.images??[]).some(img=>img.src.endsWith('team-mate-stage.webp')||img.src.endsWith('team-mate-logo-v10.png'))),'Replaced Team-Mate media is still referenced');
for(const award of data.awards)check(award.profile===true||ids.includes(award.experienceId),`Award has no target: ${award.title}`);
for(const row of data.journey)if(row.experienceId)check(ids.includes(row.experienceId),`Journey has no target: ${row.title}`);
async function checkPageAssets(page, directory) {
  for (const [, path] of page.matchAll(/(?:src|href)="(\.\.?\/[^"#]*)"/g)) {
    const target = path.endsWith('/') ? path + 'index.html' : path;
    check(await exists(resolve(directory,target)),`Missing HTML asset: ${directory}/${path}`);
  }
}
await checkPageAssets(html,dist);
const byId = new Map(data.experiences.map((item) => [item.id,item]));
const paths = JSON.parse(await readFile(join(root,'scripts','variant-paths.json'),'utf8'));
for (const slug of ['hrd','sales']) {
  const path = paths[slug];
  check(/^[a-z0-9]{8,}$/.test(path ?? ''),`Missing page folder: ${slug}`);
  check(!html.includes(path) && !code.includes(path),`Page folder is named in a served file: ${slug}`);
  const variant = data.variants[slug];
  const directory = join(dist,path);
  const page = await readFile(join(directory,'index.html'),'utf8');
  const competencyIds = variant.competencies.map((entry) => entry.id);
  check(competencyIds.length === 4 && new Set(competencyIds).size === 4,`Invalid competency list: ${slug}`);
  check(variant.cards.length > 0 && new Set(variant.cards.map((card) => `${card.experience}#${card.tab ?? ''}`)).size === variant.cards.length,`Invalid experience cards: ${slug}`);
  check(page.includes(`data-portfolio-variant="${slug}"`),`Wrong page variant: ${slug}`);
  check(page.includes(`https://ppack0319.github.io/${path}/`) && !page.includes('<base '),`Wrong page URL: ${slug}`);
  check(page.includes('<meta name="robots" content="noindex, nofollow">'),`Missing robots policy: ${slug}`);
  const anchors = [...page.matchAll(/href="#competency-([^"]+)"/g)].map((match) => match[1]);
  check(JSON.stringify(anchors) === JSON.stringify(competencyIds),`Hero competency links are out of order: ${slug}`);
  for (const card of variant.cards) {
    check(!card.facts || (card.facts.length === 3 && card.facts.every((row) => row.length === 2 && row.every((part) => part.trim())) && (card.keyFigures ?? []).every((key) => card.facts.some((row) => row[1].includes(key)))), `Invalid card lines: ${slug}/${card.experience}`);
    check(competencyIds.includes(card.competency),`Unmapped experience card competency: ${slug}/${card.experience}`);
    if (card.imageFile) {
      const images = byId.get(card.experience)?.images ?? [];
      check(images.some((image) => image.src.endsWith('/' + card.imageFile)),`Missing card image: ${slug}/${card.imageFile}`);
    }
  }
  for (const entry of variant.competencies) {
    check(variant.cards.some((card) => card.competency === entry.id),`Empty competency filter: ${slug}/${entry.id}`);
    if (entry.image) check(await exists(resolve(dist,entry.image.src)),`Missing competency image: ${slug}/${entry.id}`);
  }
  const links = [...variant.cards,...variant.competencies.flatMap((entry) => entry.links)];
  if (slug === 'sales') {
    links.push(...variant.highlights.filter(item => !item.section));
    for (const item of variant.highlights.filter(item => item.section)) check(page.includes(`id="${item.section}"`) && page.includes(`<a href="#${item.section}">`), 'Key figure leads nowhere: ' + item.label);
    const won = pattern => data.awards.filter(award => pattern.test(award.title)).length;
    const prizes = variant.highlights.find(item => item.section === 'awards');
    if (prizes) check(prizes.value === won(/공모전|경진대회|학술대회/) && prizes.note === `팀 공모전 ${won(/공모전|경진대회/)}회 · 학술대회 ${won(/학술대회/)}회`, 'Award count differs from the award list');
    check(variant.strengths?.length === 4 && page.includes('class="self"'), 'Missing self introduction');
    for (const [label,text] of variant.strengths) check(label?.trim() && plain(page).includes(plain(text)), 'Self introduction line missing from the page: ' + label);
    for (const entry of variant.competencies) {
      check(entry.links.length && entry.title?.trim() && Boolean(entry.stats?.[entry.keyStat]) && page.includes(`data-short="${entry.short}"`), 'Incomplete sales story: ' + entry.id);
      // The page may join words so that lines break well; compare the wording without those marks.
      const story = plain(page.split(`id="competency-${entry.id}"`)[1]?.split('</article>')[0] ?? '');
      check(JSON.stringify(entry.steps?.map(([name]) => name)) === JSON.stringify(['문제','근거','실행','결과']), 'Case steps are out of order: ' + entry.id);
      for (const [name,text] of entry.steps ?? []) check(text?.trim() && story.includes(plain(text)), `Case step missing from the page: ${entry.id}/${name}`);
      check(entry.image?.alt?.trim() && entry.image.caption?.trim() && story.includes(plain(entry.image.caption)), 'Case photo has no description: ' + entry.id);
      check(page.includes(`id="competency-${entry.id}"`), 'Missing story panel: ' + entry.id);
      check(entry.stats?.length === 3 && entry.stats.every(stat => stat.text?.trim() && stat.label?.trim() && page.includes(`<b>${stat.text}</b>`)), 'Missing print figures: ' + entry.id);
    }
    for (const item of variant.highlights) check(item.part?.trim() && item.note?.trim() && plain(page).includes(plain(item.part)), 'Key figure does not say what the person did: ' + item.label);
    const cases = [
      ['koica','koica',5],['geocup','geocup',3],['kcci','education'],['kcci','team-mate'],
      ['veterans','veterans',3],['shinhan','shinhan-insight',5],['kcci','camp',5]
    ];
    for (const [id,groupId,rowCount] of cases) {
      const group = variant.details[id]?.groups?.[groupId];
      const tab = byId.get(id)?.detailGroups.findIndex(g=>g.id===groupId);
      check(group?.sections?.length && variant.cards.some(c=>c.experience===id && (c.tab??0)===tab), `Missing sales case: ${id}/${groupId}`);
      if (rowCount) check(group?.measures?.rows?.length===rowCount, `Missing comparison rows: ${id}/${groupId}`);
    }
    const steps = variant.details.kcci.groups.education.sections.find(part=>part.flow)?.flow;
    check(steps?.length === 5 && steps.every((step,i)=>Boolean(step.byHand)===(i>=3)), 'Confirmation review and delivery must remain manual');
    const byCompetency = new Map(variant.competencies.map(entry=>[entry.id,entry]));
    const onPage = text => plain(page).includes(plain(text));
    // The survey table moved from the case to the KOICA sheet; its figures must still add up.
    const demand = variant.details.koica.groups.koica.measures;
    const surveyTotals = [124,109,99,68,71], bases = [169,41];
    for (const [i,[label,...cells]] of demand.rows.entries()) {
      const counts = cells.map(cell=>Number(cell.match(/\((\d+)건\)/)?.[1]));
      check(counts.length === 2 && counts[0] + counts[1] === surveyTotals[i], 'Incorrect survey total: ' + label);
      counts.forEach((count,k) => check(cells[k] === `${(100*count/bases[k]).toFixed(1)}% (${count}건)` && demand.headers[k+1].endsWith(` ${bases[k]}건`), 'Incorrect survey rate: ' + label));
      check(demand.note.includes(`${label} ${surveyTotals[i]}건(${(100*surveyTotals[i]/210).toFixed(1)}%)`), 'Survey note out of date: ' + label);
    }
    const retold = JSON.stringify(variant.details.koica.groups.koica.sections);
    check(retold.includes('109건 중 60건') && retold.includes('합계 66건(60.6%)'), 'Skill level finding is missing');
    const {goal,stages:managed} = byCompetency.get('analysis');
    check(goal.base === 314 && goal.target === 157 && goal.reached === 215 && page.includes('width:68.5%') && page.includes('width:50.0%'), 'Incorrect response goal');
    check(managed.length === 4 && managed.every(stage=>stage.items.every(onPage)), 'Missing performance management stages');
    const {shift} = byCompetency.get('improvement');
    check(shift.length === 4 && shift.every((row,i)=>Boolean(row.byHand)===(i===3) && onPage(row.was) && onPage(row.now)), 'Before and after of the automation is incomplete');
    const {stages:event,crowd,stats:[people]} = byCompetency.get('execution');
    const joined = crowd.reduce((sum,[,n]) => sum+n,0), program = JSON.stringify(variant.details.kcci.groups);
    check(people.text === `${joined}명` && plain(page).includes(plain(`주관행사 누적 참가인원 ${joined}명`)), 'Participant total differs from its parts');
    check(['취업캠프 5회 운영, 누적 56명','멘토·멘티 33명','4기 19명','멘토·멘티 16명'].every(text => program.includes(text)) && JSON.stringify(crowd.map(([,n]) => n)) === '[56,33,19,16]', 'Participant numbers have no source in the detail view');
    check(JSON.stringify(event.map(({name,doc})=>[name,doc])) === JSON.stringify([['기획','원품의'],['실행','진행 및 사회'],['결과보고','지출품의']]) && event.every(stage=>stage.items.every(onPage)), 'Ceremony stages are incomplete');
    check(variant.supplies.reduce((sum,[,n])=>sum+n,0) === 720, 'Drinks do not add up to 720');
    check(!page.includes('id="competencyStack"') && page.includes('sales.js') && page.includes('sales.css'), 'Wrong sales layout');
  } else {
    check(!page.includes('sales.js') && !page.includes('sales.css'), 'Sales layout loaded on another variant');
  }
  for (const {experience,tab} of links) {
    const item = byId.get(experience);
    check(Boolean(item),`Invalid experience link: ${slug}/${experience}`);
    if (tab !== undefined) check(Number.isInteger(tab) && Boolean(item?.detailGroups[tab]),`Invalid experience tab: ${slug}/${experience}/${tab}`);
  }
  for (const [id,own] of Object.entries(variant.details ?? {})) {
    const item = byId.get(id);
    check(Boolean(item),`Own wording has no experience: ${slug}/${id}`);
    const names = new Set((item?.images ?? []).map((image) => image.src.split('/').pop()));
    for (const [groupId,group] of Object.entries(own.groups ?? {})) {
      check(Boolean(item?.detailGroups.some((entry) => entry.id === groupId)),`Own wording has no tab: ${slug}/${id}/${groupId}`);
      check(group.role === undefined || Boolean(group.role.trim()),`Empty role: ${slug}/${id}/${groupId}`);
      check(group.sections === undefined || group.sections.length > 0,`Empty detail group: ${slug}/${id}/${groupId}`);
      if (group.measures) {
        const {caption,headers,rows,note} = group.measures;
        const complete = row => row?.length===3 && row.every(x=>x.trim());
        check(caption?.trim() && note?.trim() && complete(headers) && rows?.length && rows.every(complete), `Incomplete measurement table: ${slug}/${id}/${groupId}`);
      }
      for (const part of group.sections ?? []) check(Boolean(part.title?.trim() && part.items?.length && part.items.every((text) => typeof text === 'string' && text.trim())),`Invalid structured section: ${slug}/${id}/${groupId}`);
      for (const name of group.imageFiles ?? []) check(names.has(name),`Unmapped group image: ${slug}/${id}/${groupId}/${name}`);
    }
  }
  for (const id of Object.keys(variant.journey ?? {})) check(data.journey.some((row) => row.experienceId === id),`Own history line has no row: ${slug}/${id}`);
  for (const [from,to] of Object.entries(variant.movedAnchors ?? {})) check(!competencyIds.includes(from.replace('competency-','')) && competencyIds.includes(to.replace('competency-','')),`Moved anchor leads nowhere: ${slug}/${from}`);
  if (variant.heroLines) check(variant.heroLines.every((line) => page.includes(`>${line}</span></span>`)),`Wrong page title line: ${slug}`);
  await checkPageAssets(page,directory);
}
const walk=async(dir)=>{const files=[];for(const e of await readdir(dir,{withFileTypes:true})){const path=join(dir,e.name);if(e.isDirectory())files.push(...await walk(path));else files.push(path);}return files;};
const files=await walk(dist);
const restrictedMedia=['geocup-proposal.webp','gwangjin-context.webp','gwangjin-result.webp','gyeongnam-context.webp','gyeongnam-map.webp','gyeongnam-method.webp','gyeongnam-presentation-photo.webp','shinhan-insight-presentation-photo.webp','shinhan-insight.webp','shinhan-promotion.webp','veterans-context.webp','veterans-map.webp','veterans-method.webp','veterans-presentation-photo.webp','yeongcheon-context.webp','yeongcheon-cover.webp','yeongcheon-map.webp','yeongcheon-presentation-photo.webp','yeongcheon-process.webp'];
for(const filename of restrictedMedia){
  check(!files.some(path=>path.endsWith('/'+filename)||path.endsWith('\\'+filename)),`Unredacted original in public folder: ${filename}`);
  check(!code.includes(filename),`Unredacted source still linked: ${filename}`);
}
check(!files.some(x=>/\.(pdf|docx|hwpx|hwp|xlsx|zip|sqlite|env)$/i.test(x)),'Private or source document found in dist');
check(!/01[016789][-\s]?\d{3,4}[-\s]?\d{4}/.test(code),'Private phone number found in content');
check(!/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/.test(code),'Email address found in content');
check(!/여권번호|주민등록번호|학번\s*[:：]/.test(code),'Sensitive identifier found in content');
check(!/internal_review|source_ids|download_url|file_uri/.test(code),'Internal source metadata found in public content');
const assets=files.filter(x=>x.endsWith('.woff2'));
for(const asset of assets){const b=await readFile(asset);check(b.subarray(0,4).toString()==='wOF2',`Invalid font: ${asset}`);}
if(errors.length){process.stderr.write(errors.join('\n')+'\n');process.exit(1);}
process.stdout.write(JSON.stringify({status:'passed',experiences:ids.length,awards:data.awards.length,files:files.length,fonts:assets.length,source_documents_in_dist:0},null,2)+'\n');
