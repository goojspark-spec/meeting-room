# 14층 회의실 예약

팀 구성원이 함께 사용하는 회의실 예약 앱입니다. GitHub Pages에 정적 사이트를 배포하고, Supabase Auth와 PostgreSQL을 통해 로그인 및 예약 공유를 처리합니다.

## 1. Supabase 프로젝트 설정

1. 본인 계정으로 [Supabase](https://supabase.com/)에서 프로젝트를 만듭니다.
2. Supabase Dashboard의 **SQL Editor**에서 `supabase/schema.sql` 전체를 실행합니다. 예약 테이블의 RLS가 활성화되며, 로그인한 사용자만 예약을 조회하거나 생성할 수 있습니다. 예약 생성 시 로그인 사용자의 ID가 기록되고, 예약 취소는 작성자 본인만 가능합니다. 겹치는 예약은 데이터베이스에서도 차단되며, 일정 변경은 로그인한 구성원 화면에 실시간 반영됩니다.
3. **Authentication**에서 이메일 로그인을 활성화하고, 공개 회원가입은 끕니다. **Users** 메뉴에서 사용할 팀 계정을 직접 추가하고, 초기 비밀번호는 안전한 경로로 각 사용자에게 전달합니다. 비밀번호를 잊은 사용자는 관리자가 Supabase에서 재설정해야 합니다. 서비스 키나 관리자 키를 브라우저에 넣지 마세요.
4. **Project Settings → API**에서 Project URL과 publishable key(또는 legacy anon key)를 확인합니다. 이 두 값은 브라우저 앱 설정값이며, 예약 데이터 보호는 키의 비밀성에 의존하지 않고 RLS로 처리합니다.

## 2. 로컬 실행

Node.js 22 이상을 설치한 다음 저장소 루트에서 실행합니다.

```powershell
Copy-Item .env.example .env.local
```

`.env.local`에 Supabase Project URL과 publishable/anon key를 입력하고:

```powershell
npm ci
npm run dev
```

`.env.local`은 Git에 포함되지 않습니다. 설정이 없으면 앱은 예약 기능을 열지 않고 설정 안내만 표시합니다.

## 3. GitHub Pages 배포

1. GitHub 저장소의 **Settings → Secrets and variables → Actions → Variables**에서 다음 Repository variable 두 개를 추가합니다.
   - `VITE_SUPABASE_URL`: Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY`: Supabase publishable key 또는 legacy anon key
2. 저장소의 **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 설정합니다.
3. 변경 사항을 `main` 브랜치에 push하거나 Actions 탭에서 **Deploy to GitHub Pages** workflow를 실행합니다. 성공하면 workflow의 deployment 페이지에 사이트 주소가 표시됩니다.

이 앱은 브라우저에서 Supabase에 직접 연결하므로 이 두 `VITE_` 값은 배포된 JavaScript에서도 확인할 수 있습니다. **`service_role` 또는 secret key는 입력하지 마세요.** RLS를 끄거나 익명 사용자에게 쓰기 권한을 주지 마세요. Supabase 프로젝트 생성과 GitHub 계정 설정은 저장소 소유자가 직접 해야 합니다.

기존 버전의 브라우저별 `localStorage` 예약은 자동 이전되지 않습니다. 이전할 예약 데이터가 있으면 팀 공유 앱을 사용하기 전에 별도로 이관하세요.
