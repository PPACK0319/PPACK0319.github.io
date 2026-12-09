import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';

const dist = new URL('../dist/', import.meta.url);
const template = await readFile(new URL('index.html', dist), 'utf8');
const context = {window: {}};
runInNewContext(await readFile(new URL('content.js', dist), 'utf8'), context, {timeout: 1000});
const {variants} = context.window.PORTFOLIO_CONTENT;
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

  const title = escape(`박중훈 포트폴리오 | ${variant.role}`);
  const lead = escape(variant.lead);
  const skills = variant.competencies.map(({id, name}) =>
    `<li><a href="#competency-${escape(id)}">${escape(name)}</a></li>`).join('');
  const substitutions = [
    [/<html lang="ko">/, `<html lang="ko" data-portfolio-variant="${slug}">`],
    [/<title>[^<]*<\/title>/, `<title>${title}</title>`],
    [/<link rel="icon" href="[^"]*" type="image\/svg\+xml">/, `<link rel="icon" href="${escape(variant.favicon ?? './assets/favicon-jh.svg')}" type="image/svg+xml">`],
    [/<meta name="description" content="[^"]*">/, `<meta name="description" content="${lead}">`],
    [/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${title}">`],
    [/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${lead}">`],
    [/<meta property="og:url" content="([^"]*)">/, `<meta property="og:url" content="https://ppack0319.github.io/${path}/">`],
    [/<p class="hero-kicker" data-reveal>[^<]*<\/p>/, `<p class="hero-kicker" data-reveal>박중훈 · 희망 직무 ${escape(variant.role)}</p>`],
    [/<p class="hero-lead" data-reveal>[^<]*<\/p>/, `<p class="hero-lead" data-reveal>${lead}</p>`],
    [/<ol class="hero-skills" id="heroSkills"[^>]*>.*?<\/ol>/, `<ol class="hero-skills" id="heroSkills" aria-label="네 가지 역량" data-reveal>${skills}</ol>`],
  ];
  const html = substitutions.reduce((page, [pattern, replacement]) => substitute(page, pattern, replacement), template)
    .replace(/\b(src|href)="\.\//g, '$1="../');

  const directory = new URL(`${path}/`, dist);
  await mkdir(directory, {recursive: true});
  await writeFile(new URL('index.html', directory), html);
}
