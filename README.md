# 법무사사무소 도견 (道見) 홈페이지

> 길을 보는 사람 — 대표 법무사 유현호 · 서울 종로3가

🌐 **사이트 주소:** https://jungyongj.github.io/dogyeon/

## 구성

| 경로 | 설명 |
|---|---|
| `index.html` | 메인 페이지 (모든 섹션) |
| `css/style.css` | 디자인 (숲·한지·금빛 컬러 시스템) |
| `js/intro.js` | 첫 화면 인트로 — 메타세쿼이아 길에서 道見 로고가 붓으로 칠해진 뒤 헤더 로고 자리로 날아가 찍힘 |
| `js/main.js` | 메뉴, 스크롤 애니메이션, 명함 뒤집기 등 |
| `assets/images/` | 프로필 사진, 파비콘, 공유용 이미지 |
| `assets/yuhyunho.vcf` | "연락처 저장" 버튼용 전자 명함 |
| `404.html` | 없는 주소로 들어왔을 때 보이는 페이지 |

빌드 과정이 없는 순수 HTML/CSS/JS라서 파일을 고치고 올리기만 하면 됩니다.

## Visual Studio 2022에서 열기

1. **파일 → 열기 → 폴더** 에서 이 폴더를 선택
2. `index.html` 우클릭 → **브라우저에서 보기**
3. 인트로 없이 바로 확인하려면 주소 끝에 `?nointro` 를 붙입니다.

## 자주 고칠 곳

- **경력 추가:** `index.html`에서 `걸어온 길` 검색 → `<li>` 하나를 복사해 추가
- **상담 시간:** `index.html`에서 `상담 시간` 검색
- **업무 분야:** `index.html`에서 `service-card` 검색
- **색상:** `css/style.css` 맨 위 `:root` 의 변수

## 배포 (GitHub Pages)

```powershell
git add .
git commit -m "내용 수정"
git push
```
푸시 후 1~2분 뒤 사이트에 반영됩니다.

## 개인정보 주의

등록증·사업자등록증·명함 **원본 사진(`KakaoTalk_*.jpg`)은 `.gitignore`로 업로드에서 제외**되어 있습니다. 생년월일 등이 담긴 원본은 공개 저장소에 올리지 마세요.
