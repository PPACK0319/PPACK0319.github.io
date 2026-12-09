# 박중훈 포트폴리오

정적 웹사이트입니다. 전체 포트폴리오는 `dist/index.html`을 브라우저로 열면 바로 볼 수 있습니다.

직무별 페이지는 `dist/index.html`을 템플릿으로 만들며, 내용은 `dist/content.js`의 `variants`, 폴더 이름은 `scripts/variant-paths.json`에 있습니다. `node scripts/build-variants.mjs`로 만들고 `node scripts/check.mjs`로 검사합니다.

`main` 브랜치에 올리면 GitHub Actions가 직무별 페이지를 생성하고 공개 파일을 점검한 뒤 GitHub Pages에 배포합니다.
