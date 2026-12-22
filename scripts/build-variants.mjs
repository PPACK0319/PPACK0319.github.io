import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {salesPage} from './sales-page.mjs';

const dist = new URL('../dist/', import.meta.url);
const template = await readFile(new URL('index.html', dist), 'utf8');
const context = {window: {}};
runInNewContext(await readFile(new URL('content.js', dist), 'utf8'), context, {timeout: 1000});
const content = context.window.PORTFOLIO_CONTENT;
const {variants} = content;
// Job pages live at hard-to-guess folders listed outside dist, so the served files never name them.
const paths = JSON.parse(await readFile(new URL('variant-paths.json', import.meta.url), 'utf8'));
const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[char]));

function substitute(html, pattern, replacement) {
  if (!pattern.test(html)) throw new Error(`Template element not found: ${pattern}`);
  return html.replace(pattern, () => replacement);
}

for (const slug of ['hrd', 'sales']) {
  const variant = variants?.[slug];
  const path = paths[slug];
  if (!/^[a-z0-9]{8,}$/.test(path ?? '')) throw new Error(`Missing page folder: ${slug}`);
  if (!variant?.role || !variant.lead || !variant.competencies?.length) {
    throw new Error(`Missing portfolio variant: ${slug}`);
  }

  const title = escape(`박중훈 포트폴리오 | ${variant.kicker ?? variant.role}`);
  const lead = escape(variant.lead);
  const skills = variant.competencies.map(({id, name}) =>
    `<li><a href="#competency-${escape(id)}">${escape(name)}</a></li>`).join('');
  const substitutions = [
    [/<html lang="ko">/, `<html lang="ko" data-portfolio-variant="${slug}">`],
    [/<title>[^<]*<\/title>/, `<title>${title}</title>`],
    [/<link rel="icon" href="[^"]*" type="image\/svg\+xml">/, `<link rel="icon" href="${escape(variant.favicon ?? './assets/favicon-jh.svg')}" type="image/svg+xml">`],
    [/<meta name="description" content="[^"]*">/, `<meta name="description" content="${lead.replaceAll('\n', ' ')}">`],
    [/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${title}">`],
    [/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${lead.replaceAll('\n', ' ')}">`],
    [/<meta property="og:url" content="([^"]*)">/, `<meta property="og:url" content="https://ppack0319.github.io/${path}/">`],
    [/<p class="hero-kicker" data-reveal>[^<]*<\/p>/, `<p class="hero-kicker" data-reveal>${escape(variant.kicker ?? variant.role)}</p>`],
    [/<p class="hero-lead" data-reveal>[^<]*<\/p>/, `<p class="hero-lead" data-reveal>${lead}</p>`],
    [/<ol class="hero-skills" id="heroSkills"[^>]*>.*?<\/ol>/, `<ol class="hero-skills" id="heroSkills" aria-labelledby="heroSkillsLabel" data-reveal>${skills}</ol>`],
  ];
  // A version may bring its own title, one line per entry; otherwise the shared two-line title stays.
  if (variant.heroLines?.length) {
    const lines = variant.heroLines.map((line, index, all) =>
      `<span class="hero-line"${index ? ` style="--line:${index}"` : ''}><span${index === all.length - 1 ? ' class="hero-accent"' : ''}>${escape(line)}</span></span>`).join('');
    substitutions.push([/<h1 class="hero-title" id="heroTitle"[^>]*>.*?<\/h1>/, `<h1 class="hero-title is-sentence" id="heroTitle" aria-label="${escape(variant.heroLines.join(' '))}">${lines}</h1>`]);
  }
  // The certificate tags are in the page before any script runs, so a version's own list goes in here too.
  if (variant.certifications?.length) {
    const tags = variant.certifications.map(({name}) => `<li>${escape(name.replace('정보기술자격 ITQ', 'ITQ'))}</li>`).join('');
    substitutions.push([/<ul class="tag-list" id="profileCertifications">.*?<\/ul>/, `<ul class="tag-list" id="profileCertifications">${tags}</ul>`]);
  }
  // A version may bring its own intro paragraphs; otherwise it keeps the shared one.
  if (variant.intro?.length) {
    const paragraphs = variant.intro.map((text) => `<p>${escape(text)}</p>`).join('');
    substitutions.push([/<div class="profile-intro"><h3>소개<\/h3>.*?<\/div>/, `<div class="profile-intro"><h3>소개</h3>${paragraphs}</div>`]);
  }
  // Each version's key figures are written into the page, so the first paint already shows them.
  if (variant.highlights?.length) {
    const figures = variant.highlights.map(({value, suffix, label, note}) =>
      `<li class="highlight"><span class="highlight-value"><span data-count="${Number(value)}">${String(Number(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ',')}</span><small>${escape(suffix)}</small></span><span class="highlight-label">${escape(label)}</span><span class="highlight-note">${escape(note)}</span></li>`).join('');
    substitutions.push([/<ul class="highlight-list" id="highlightList"[^>]*>.*?<\/ul>/, `<ul class="highlight-list" id="highlightList" aria-label="숫자로 보는 활동" data-reveal>${figures}</ul>`]);
  }
  const common = substitutions.reduce((page, [pattern, replacement]) => substitute(page, pattern, replacement), template);
  let html = (slug === 'sales' ? salesPage(common, variant, escape, substitute, content) : common)
    .replace(/\b(src|href)="\.\//g, '$1="../');
  // For a local file:// preview Chromium blocks the cross-file font request.
  // Keep the font cacheable on GitHub Pages and inline it only on request.
  if (slug === 'sales' && process.argv.includes('--inline-font')) {
    const font = await readFile(new URL('assets/fonts/PJHSans-Variable.woff2',dist));
    const style = `<style>@font-face{font-family:PJHPreview;src:url("data:font/woff2;base64,${font.toString('base64')}") format("woff2");font-weight:45 920}html:root{font-family:PJHPreview,Pretendard,sans-serif}</style>`;
    html = substitute(html, /<link rel="preload" [^>]*as="font"[^>]*>/, style);
  }

  const directory = new URL(`${path}/`, dist);
  await mkdir(directory, {recursive: true});
  await writeFile(new URL('index.html', directory), html);
}
