# 프로젝트 지침 (이 폴더에만 적용)

## 프로젝트 개요
- 「법무사사무소 도견(道見)」 홈페이지. 대표 법무사 유현호, 서울 종로구 종로 123, 608호.
- 순수 정적 사이트(HTML/CSS/JS, 빌드 없음). GitHub Pages로 배포: https://jungyongj.github.io/dogyeon/
- 컨셉: 道見 = "길을 보는 사람". 숲·나무(초록), 한지(미색), 금빛 포인트. 첫 화면은 메타세쿼이아 길 인트로(js/intro.js): 로고가 붓으로 칠해진 뒤 헤더 로고 자리로 날아가 찍힌다.

## 폴더 구조
- index.html / 404.html
- css/style.css — 색상 변수는 :root
- js/intro.js(인트로 Canvas + 로고 붓 칠하기·비행), js/main.js(인터랙션)
- 로고: index.html 의 `<symbol id="logo-dogyeon">`(도견 로고 PDF 원본 벡터, 획마다 data-part). 붓 경로는 intro.js 의 BRUSH
- assets/images, assets/yuhyunho.vcf

## 규칙
- 원본 사진(KakaoTalk_*.jpg: 등록증·사업자등록증·명함)은 개인정보 포함 → 절대 커밋하지 않는다(.gitignore).
- 생년월일은 사이트에 게시하지 않는다.
- 법무사 광고 규정: "전문", "최고", "최초", 결과 보장 표현 금지. 업무 범위는 법무사법 제2조(법원·검찰청 제출 서류 등) 안에서 표현.
- 저장소: https://github.com/JungYongj/dogyeon (프로젝트 사이트, /dogyeon/ 하위 경로). 404.html은 /dogyeon/ 절대경로 사용.
- JungYongj.github.io 저장소(루트)는 별도의 개발자 포트폴리오이므로 건드리지 않는다.
- 테스트: 주소에 ?nointro 를 붙이면 인트로 생략.
