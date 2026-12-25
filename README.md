# 소원의 하늘

[작품 열기](https://lotus-lantern-psi.vercel.app/) · [체험판](https://lotus-lantern-psi.vercel.app/demo)

![연꽃등이 떠 있는 밤하늘과 소원의 하늘 제목](public/garden/cover.jpg)

## 제작 의도

내가 바라는 일을 모르는 누군가도 함께 빌어 준다면 어떤 기분일까요? ‘소원의 하늘’은 소원을 연등에 적어 띄우고 서로의 바람을 응원하는 참여형 3D 웹 작품입니다.

응원이 전해지는 과정을 움직임으로 표현했습니다. 누군가 연등에 빛을 보태면 가까운 연등부터 차례로 흔들립니다. 작성자는 다시 보고 싶은 날짜를 정할 수 있고, 소원이 이루어지면 연등을 별로 남길 수 있습니다. 별을 누르면 처음 썼던 소원을 다시 읽을 수 있습니다.

## 시연 순서

1. [체험판](https://lotus-lantern-psi.vercel.app/demo)에서 연등 하나를 눌러 소원을 읽은 뒤 빛을 보탭니다.
2. 연등 밝히기에서 색과 닉네임을 정하고 소원을 적습니다. 다시 볼 날짜를 선택해 하늘에 띄웁니다.
3. 내 연등에서 ‘이뤘어요’를 선택해 별로 남깁니다. 별을 누르면 소원이 다시 열립니다.
4. 공유 하늘에서는 다른 브라우저로 개별 링크를 열어 빛을 보태고, 작성자 화면에서 받은 빛을 확인할 수 있습니다.

## 접속 주소

| 경로 | 화면 |
| --- | --- |
| `/` 또는 `/sky` | 함께 연등을 띄우는 소원의 하늘 |
| `/demo` | 예시 연등 56개가 있는 체험판 |
| `/studio` | 연등 한 개를 편집하는 작업실 (Next.js) |

기존 `/garden`과 `/garden/index.html` 링크는 쿼리 문자열을 유지한 채 `/`로 이동합니다.

검색용 사이트맵에는 메인과 편집실만 포함합니다. `/sky`의 대표 주소는 `/`입니다. 체험판과 개별 연등 링크는 검색에서 제외하도록 설정했습니다. 운영 도메인이 바뀌면 `public/garden/index.html`, `app/layout.jsx`, `public/robots.txt`, `public/sitemap.xml`의 주소도 함께 수정하세요.

## 로컬에서 빠르게 실행하기

Node.js 24 이상에서 아래 명령을 실행하세요. 기본 연등 모델과 브라우저용 스크립트가 포함되어 있어 체험판과 로컬 SQLite 모드는 패키지 설치 없이 실행할 수 있습니다.

```sh
git clone https://github.com/barleymilk/lotus-lantern.git
cd lotus-lantern
node scripts/garden.mjs
```

- [체험 하늘](http://localhost:3000/demo)에서 예시 연등 56개를 볼 수 있습니다. 체험용 연등과 문구는 같은 탭에서 새로고침해도 유지되며 탭을 닫으면 사라집니다. 브라우저의 탭 저장소를 사용할 수 있어야 합니다.
- [공유 하늘](http://localhost:3000/)에서 같은 서버에 접속한 사람들과 연등을 띄울 수 있습니다.
- 같은 와이파이의 다른 기기에서 접속하려면 서버를 `HOST=0.0.0.0 PORT=3218 node scripts/garden.mjs`로 시작하고, 컴퓨터의 사설 IP와 포트로 접속합니다. 예를 들어 IP가 192.168.0.12라면 http://192.168.0.12:3218/ 을 엽니다. 같은 네트워크의 기기 간 연결이 허용되어 있어야 합니다.

## Supabase 공유 모드

1. Node.js 24 이상에서 `npm ci`를 실행합니다.
2. `.env.example`을 `.env.local`로 복사합니다. Supabase 프로젝트 URL을 `NEXT_PUBLIC_SUPABASE_URL`에, 공개용 Publishable key를 `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`에 넣습니다. 두 값은 브라우저에 전달됩니다. 관리자 키와 DB 비밀번호를 사용하지 마세요.
3. 새 Supabase 프로젝트라면 익명 로그인을 활성화하고 `supabase/migrations`의 SQL을 순서대로 적용합니다. 이미 연결된 프로젝트에 적용한 파일은 재실행하지 않습니다.
4. `npm run dev`로 실행한 뒤 [공유 하늘](http://localhost:3000/)을 엽니다. 운영 빌드로 테스트하려면 `npm run build` 다음 `npm start`를 실행합니다.

이 저장소는 main에 새로 올라온 마이그레이션을 Supabase 운영 DB에 자동 반영하도록 설정했습니다. 변경 사항은 새 타임스탬프의 파일로 추가하고 푸시 전 테스트하세요. GitHub의 Supabase 검사 결과에서 반영 여부를 확인할 수 있습니다. 웹 배포는 별도입니다.

- 둘러볼 때는 계정을 만들지 않습니다. 처음 연등을 띄우거나 빛을 보탤 때 익명 로그인하며, 로그인 세션을 지우면 기존 비공개 문구와 내 연등 목록을 복구할 수 없습니다.
- `public.lanterns`는 연등 번호, 색, 공개 닉네임과 소원, 생성 시각, 보탠 빛의 수와 소원이 이루어진 시각을 담습니다. 새 연등과 변경 사항을 실시간으로 구독합니다. 재연결 시 마지막 번호 이후의 데이터를 다시 조회합니다.
- `lotus_private.owners`에는 소유자, 중복 등록 방지 값, 비공개 글을 저장합니다. 작성자는 `my_lanterns`와 행 수준 보안(RLS)을 통해 자신의 소원만 읽습니다.
- 글은 30자까지 허용합니다. 같은 사용자는 새 연등을 3초 간격으로 등록할 수 있습니다. 같은 요청을 재전송해도 연등은 한 번만 등록됩니다.
- 환경 변수 두 개를 모두 비워 두면 로컬에서는 SQLite를 사용합니다. `node scripts/garden.mjs`는 기본적으로 `.env.local`을 읽지 않습니다. `/demo`와 `/?demo`는 어떤 설정에서도 DB에 연결하지 않습니다.
- 공개 운영 전에는 익명 가입의 자동화 방지, 게시물 신고와 삭제 절차를 준비하세요.

## 작품 조작

- 밤과 낮을 전환하거나 드래그로 둘러보세요. 휠 또는 두 손가락으로 시점을 조절합니다. 오른쪽 아래의 바람 버튼으로 연등들을 흔들 수 있습니다.
- 연등이나 아래 종이를 선택하면 카메라가 다가갑니다. 글귀 확대를 누르면 종이를 크게 볼 수 있습니다. 글은 오른쪽 열부터 세로로 읽습니다.
- 좌우 방향키로 다른 소원을 읽고 Esc로 하늘에 돌아갑니다. 한 화면은 최대 64개로 구성하며 다음 하늘로 이동할 수 있습니다.
- 연등 밝히기에서 개별 3D 연등을 돌려 보고 꽃잎 색을 고르고 닉네임과 소원을 적습니다. 다시 볼 날짜는 작성할 때 선택할 수 있습니다.
- SQLite 공유 하늘에서는 기본 연등과 함께 약 3초마다 새 연등을 확인합니다. 입력한 닉네임과 소원은 공개됩니다. 같은 브라우저의 같은 사이트에서 밝힌 연등 번호를 모두 보관합니다. 이전 버전에서 마지막으로 저장한 번호도 읽습니다.
- 연등을 두 개 이상 밝히고 전체 보기에서 내 연등을 선택하면 최신순으로 목록이 열립니다. 목록에서 선택하거나 새 연등을 띄운 직후에는 좌우 버튼으로 내 연등만 순환합니다. 하늘에서 직접 선택하면 모든 연등을 둘러볼 수 있습니다.
- 다른 사람의 연등에 빛을 보태고, 내 연등은 공유하거나 소원이 이루어졌을 때 별로 남길 수 있습니다. 체험판에서는 내 소원 문구만 공유합니다.
- 날짜 없이 띄운 내 연등에서도 ‘날짜 지정’으로 다시 볼 날을 정할 수 있습니다. ‘예약 확인’에서 날짜를 변경하거나 예약을 해제할 수 있고, 공유 하늘에서는 캘린더 파일도 받을 수 있습니다. 예약한 날부터 같은 브라우저로 다시 방문하면 소원을 확인할 수 있습니다.
- 배경음과 효과음은 기본으로 켜져 있습니다. 자동 재생이 차단되면 첫 터치나 클릭, 키 입력으로 음악이 시작됩니다. 소리 버튼으로 바꾼 설정은 같은 브라우저에 저장되며 체험판에서는 현재 탭에서만 유지됩니다. 연등의 춤은 별도 버튼으로 켜고 끌 수 있습니다. 각 기기에서 연등의 움직임과 시점을 따로 계산합니다.

## 신고 처리와 삭제

신고한 연등은 신고자의 브라우저에서 숨겨집니다. 신고 횟수만으로 다른 사람의 글이 삭제되지는 않습니다. 본인은 내 연등이나 별을 열어 삭제할 수 있습니다. 삭제하면 해당 소원과 연결된 빛, 소유 기록, 신고가 함께 삭제됩니다. 체험판에서는 신고가 전송되지 않습니다.

운영자는 Supabase SQL Editor에서 아래 쿼리로 신고를 검토합니다. 운영 DB에 접근할 수 있는 관리자만 실행합니다. 신고자 식별자는 조회할 필요가 없습니다.

```sql
select l.id, l.nickname, l.wish, r.reason, count(*) as reports, max(r.reported_at) as latest
from lotus_private.wish_reports r join public.lanterns l on l.id=r.lantern_id
group by l.id,r.reason order by latest desc;
```

검토를 마친 뒤 아래 두 문장 중 하나만 선택합니다. 0을 확인한 연등 번호로 바꿉니다. 두 문장 모두 기본 상태에서는 실행되지 않습니다.

```sql
-- 신고 기각
-- delete from lotus_private.wish_reports where lantern_id=0;
-- 위반이 확인된 연등 삭제
-- delete from public.lanterns l where l.id=0 and exists(select 1 from lotus_private.wish_reports r where r.lantern_id=l.id) returning l.id;
```

## 개발 환경

```sh
npm ci
npm run dev
```

개발 서버에서 `/`는 공유 하늘로 연결됩니다. `/studio`에서는 연등 하나를 편집할 수 있습니다. 기본 DB 경로는 `.lanterns/garden.sqlite`입니다. `LANTERN_DIR` 환경 변수로 저장 폴더를 변경할 수 있습니다.

## 테스트와 빌드

```sh
npm run test:garden
npm run test:cloud
npm run check
npm run build
npm run preview
```

- `npm run test:garden`은 임시 DB에 연등 78개를 등록하고 중복 요청, 비공개 처리, 여러 화면 비율에서의 움직임을 검사합니다.
- `npm run test:cloud`는 로컬 PostgreSQL(PGlite)에서 권한과 마이그레이션을 검증하고, 외부 요청을 모의해 API를 테스트합니다. 운영 DB를 변경하지 않습니다.
- `npm run check`는 기본 GLB 모델과 원본의 73개 자세를 비교합니다.
- `npm run build`는 브라우저용 스크립트와 Next.js 앱을 빌드합니다.
- `npm run preview`는 브라우저에서 바로 열 수 있는 단일 파일 `yeon-preview.html`을 생성합니다.

## 주요 코드

- `lib/flock.mjs`에서 거리별 움직임, 속도 정렬과 충돌 완화, 빛이 전달되는 시간을 계산합니다.
- `lib/sky.mjs`는 Three.js로 연등을 그리고 카메라를 제어합니다. 소원을 읽을 때 정밀 모델로 전환합니다. WebGL 2를 쓸 수 없는 환경에서는 CPU 렌더러를 사용합니다.
- `lib/lantern.mjs`와 `lib/paper.mjs`는 연등 구조, 관절 애니메이션, 소원 종이를 담당합니다. `public/lanel.glb`는 기본 연등 모델입니다.
- `lib/board.mjs`에서 입력을 검사하고 데이터 저장 방식을 선택합니다. Supabase 요청은 `lib/cloud-api.mjs`, 익명 인증 및 구독은 `lib/cloud-client.mjs`가 담당합니다.
- `lib`의 화면 코드를 수정하면 `npm run build:editor`로 `public/garden/editor.js`를 다시 생성하세요.
