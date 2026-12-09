# 박중훈 포트폴리오

정적 웹사이트입니다. 전체 포트폴리오는 `dist/index.html`을 브라우저로 열면 바로 볼 수 있습니다.

인사·HRD(`/hrd/`)와 영업·영업관리(`/sales/`) 페이지는 `dist/index.html`을 템플릿으로 사용합니다. 직무별 소개, 역량, 대표 경험은 `dist/content.js`의 `variants`에서 편집합니다.

`node scripts/build-variants.mjs`를 실행하면 직무별 페이지를 만듭니다. `dist`를 정적 서버로 열거나 생성된 `dist/hrd/index.html`, `dist/sales/index.html`을 브라우저에서 열어 볼 수 있습니다. `node scripts/check.mjs`는 공개 파일과 생성 결과를 검사합니다.

`main` 브랜치에 올리면 GitHub Actions가 직무별 페이지를 생성하고 공개 파일을 점검한 뒤 GitHub Pages에 배포합니다.
