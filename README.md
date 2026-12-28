# 오늘의 한 문장

따뜻한 감성형 명언 기록 웹사이트. 누구나 공개 기록을 읽을 수 있고, 관리자만 기록을 작성·수정·삭제할 수 있습니다.

## 구성
- Cloudflare Workers + Static Assets: 웹사이트와 API
- Cloudflare D1: 날짜별 명언 데이터베이스
- GitHub: 소스코드 저장 및 자동 배포
- 관리자 인증: Cloudflare Worker secret 기반 비밀번호 + 서명된 HttpOnly 세션 쿠키

## 1. GitHub에 올리기
1. GitHub에서 `daily-quote`라는 새 저장소를 만듭니다.
2. 이 폴더 안의 파일을 저장소 루트에 업로드합니다.
3. 저장소는 공개 사이트의 소스코드가 공개되어도 괜찮다면 Public, 코드 공개를 원하지 않으면 Private로 설정합니다. 웹사이트 공개 여부와 저장소 공개 여부는 별개입니다.

## 2. Cloudflare D1 만들기
Cloudflare 대시보드에서 Workers & Pages → D1 SQL Database → Create database를 선택하고 이름을 `daily-quote-db`로 만듭니다.
생성된 Database ID를 `wrangler.jsonc`의 `database_id`에 입력하고 GitHub에 커밋합니다.

## 3. Cloudflare Worker 연결
Cloudflare 대시보드 → Workers & Pages → Create → Connect to Git 선택 → GitHub 저장소 `daily-quote`를 연결합니다.
Build command는 비워두고 배포 설정을 저장합니다. 프로젝트는 `wrangler.jsonc`를 사용합니다.

## 4. 관리자 비밀번호와 세션 비밀키 설정
프로젝트 폴더에서 터미널을 열고 아래 명령을 실행합니다.

```bash
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put SESSION_SECRET
```

첫 번째에는 충분히 길고 추측하기 어려운 관리자 비밀번호를 입력합니다. 두 번째에는 32바이트 이상의 무작위 비밀 문자열을 입력합니다. 이 값들은 절대 GitHub 코드에 넣지 마세요.

## 5. D1 테이블 생성
터미널에서 실행합니다.

```bash
npm install
npx wrangler d1 migrations apply daily-quote-db --remote
```

## 6. 확인
배포된 `https://프로젝트이름.<계정>.workers.dev` 주소로 접속합니다.
- 방문자: 달력과 기록 열람
- 관리자: 상단 관리자 버튼 → 비밀번호 입력 → 기록 작성

## 보안 및 운영 메모
- 공개 사이트이므로 작성한 명언, 작가, 나의 생각은 누구나 볼 수 있습니다. 개인적인 일기나 민감한 내용은 입력하지 마세요.
- 관리자 비밀번호는 강력하게 설정하고 공유하지 마세요.
- `SESSION_SECRET`은 별도로 보관하고 외부에 공개하지 마세요.
- 운영 전에는 Cloudflare 대시보드에서 도메인, 백업, 요청 제한 설정을 점검하세요.
- 이 초기 버전은 관리자 단일 비밀번호 방식입니다. 여러 명의 작성자, 계정별 권한, 비밀번호 재설정이 필요하면 별도 인증 체계로 확장해야 합니다.
- 공개 API에 대한 스팸/과도한 요청 방지를 위해 운영 규모가 커지면 Cloudflare WAF/Rate Limiting을 추가하세요.

## 로컬 개발
```bash
npm install
npx wrangler d1 migrations apply daily-quote-db --local
npm run dev
```
로컬에서는 `ADMIN_PASSWORD`와 `SESSION_SECRET`을 `.dev.vars`에 넣어 테스트할 수 있습니다. `.dev.vars`는 절대 GitHub에 올리지 마세요.

## 공개 작성 기능 업데이트
- 메인 화면에서 누구나 명언을 등록할 수 있습니다.
- 날짜별 여러 기록을 허용하도록 D1 데이터베이스 마이그레이션이 필요합니다.
- 기존 기록은 마이그레이션 시 보존됩니다.
- 공개 작성은 비밀번호 없이 작동하므로 스팸이나 부적절한 입력이 들어올 수 있습니다.
