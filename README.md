# 박중훈 포트폴리오

정적 웹사이트입니다. 전체 포트폴리오는 `dist/index.html`을 브라우저로 열면 바로 볼 수 있습니다.

직무별 페이지는 `dist/index.html`을 템플릿으로 만들며, 내용은 `dist/content.js`의 `variants`, 폴더 이름은 `scripts/variant-paths.json`에 있습니다. `node scripts/build-variants.mjs`로 만들고 `node scripts/check.mjs`로 검사합니다.

`main` 브랜치에 올리면 GitHub Actions가 직무별 페이지를 생성하고 공개 파일을 점검한 뒤 GitHub Pages에 배포합니다.

영업·사업관리판의 대표 사례와 첫 화면 자기소개는 `variants.sales`에서 관리합니다. 자기소개는 `intro`와 `strengths`에 적습니다. 대표 사례는 `competencies[].steps`의 문제, 근거, 실행, 결과 순서로 적고, 아래 도식은 `goal`(목표와 실제), `stages`(업무 순서), `shift`(기존 방식과 현재 방식), `crowd`(누적 참가인원의 행사별 내역, 화면에는 합계만 표시)에 적습니다. 색은 `dist/sales.css` 맨 위의 변수에서 바꾸고, 작은 화면의 사례 바로가기 이름은 `competencies[].short`에 적습니다. `scripts/sales-page.mjs`가 이 페이지의 HTML을 만들고 `dist/sales.css`, `dist/sales.js`는 이 페이지에서만 불러옵니다. 로컬 파일을 직접 열 때 브라우저가 글꼴을 차단하면 `node scripts/build-variants.mjs --inline-font`로 영업·사업관리판에 글꼴을 포함할 수 있습니다.
