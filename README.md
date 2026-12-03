# ⚒️ COIN FORGE — 직업 선택형 강화·의뢰 게임

모바일 웹에서 URL 하나로 접속해 즐기는 픽셀 도트 RPG 스타일 생활 게임.
직업을 골라 채집·사냥으로 돈을 벌고, 도구를 +10강까지 강화하고, 유저끼리 장터와
**의뢰 게시판**으로 거래한다.

- **호스팅**: Cloudflare Workers + D1 (완전 무료 플랜, 슬립 없음)
- **프론트엔드**: 빌드 없는 정적 HTML/CSS/JS (`public/`) — Workers Static Assets가 서빙
- **백엔드**: Worker 한 개(`src/index.js`)가 `/api/*` JSON API 담당
- **DB**: Cloudflare D1 (SQLite). 대화형 트랜잭션 대신 `batch()` + `tx_guard`로 원자성 확보

---

## 1. 게임 요약

| 직업 | 특화 도구 | 활동(미니게임) | 보너스 |
| --- | --- | --- | --- |
| 🔨 대장장이 | 망치 | 광석 채굴 — **타이밍 게이지**(PERFECT/GOOD/MISS) | **도구 제작·강화·상점 전용**. 강화 성공률 +10%p |
| 🎣 낚시꾼 | 낚싯대 | 낚시 — **줄다리기 3라운드**(반대 방향 누르기) | 3/3이면 대어 보너스·희귀 확률↑ |
| 🌾 농부 | 호미 | **방치형 농장** (밭 2~6칸, 작물 4종, 밭 확장·작물 해금) | 작물로 **포션 양조**, 미끼 드랍 |
| ⚔️ 용사 | 검 | **던전 클리커** (몬스터 연타, 반격·기절) | 코인·전리품 드랍 |

- 가입 시 **500 코인**과 직업 도구 +0, 해당 직업 소모품 **5개 스타터** 지급. 닉네임 + 4자리 PIN 로그인.
- 활동은 2초 쿨다운(서버 강제), 접속자는 최근 2분 기준으로 표시.
- **강화는 대장장이만** 할 수 있다(다른 직업은 403). 대장장이는 네 가지 도구를 모두 강화한다.
  +1~+10, 단계마다 성공/유지/하락/파괴 확률과 비용(코인+강화석)이 다르고, 파괴 시 +0.
  **보호 부적**을 함께 쓰면 파괴가 '유지'로 바뀐다.

### 4직업 순환 경제

```
🌾 농부 수확 → 🪱 미끼  → 🎣 낚시꾼 (낚시 1회에 1개)
⚔️ 용사 사냥 → 💩 몬스터 배설물 → 🌾 농부 (밭 1칸에 비료 1개)
🌾 농부 양조 → 🧪 체력 포션 → ⚔️ 용사 (사냥 1회에 1개)
🎣🌾⚔️ 물고기·작물·전리품 → 🔨 대장장이 (도구 제작·강화 재료)
```

- 낚시꾼·농부·용사는 활동마다 자기 소모품이 1개씩 든다. 없으면 400 에러와 함께
  농부/용사에게 의뢰하거나 장터로 가라는 안내가 뜬다.
- 농부는 밀 2 + 호박 1로 포션 2개를 양조한다(농부 전용).
- **도구 제작(대장장이 전용)**: 코인 80 + 철 3 + 강화석 2 + **다른 세 직업의 재료**
  (도구별로 물고기·작물·배설물이 들어간다).
- **강화 추가 재료**: 모든 도구가 +4강부터 다른 직업의 재료를 요구한다.
  망치 ← 물고기·작물·전리품, 낚싯대 ← 작물·철·미스릴, 호미 ← 마수 뼈·용의 비늘·미스릴, 검 ← 물고기·철·미스릴.
- NPC 대장간 상점의 **구매는 대장장이만**, 물고기/작물 **판매는 모든 직업** 가능.
- 유저 장터: 아이템·도구(강화 등급 그대로)를 코인으로 등록/구매, 24시간 시세 표시.
- **의뢰 게시판(에스크로)**: 의뢰금을 걸고 의뢰 → 납품 신청 → 의뢰자 승인/거절.

### 직업별 UI

직업을 고르면 `body[data-job]` 테마(대장간=숯·불꽃, 부두=네이비·시안, 농장=이끼·라임, 던전=보라·크림슨)와
전용 스테이지·미니게임 패널이 바뀐다. 용사는 HP 100(+검 등급×10)으로 시작하고, 3타마다 몬스터가 반격하며
HP가 0이 되면 **기절**(5초)한다. 기절 중에는 몬스터가 초당 8%씩 회복되고, 포션을 마시면 즉시 일어난다.

### 4인 방 · 환생 (프레스티지)

로그인하면 **4인 방**에 들어가야 게임을 시작한다. 방 하나에 4명, 4직업(🔨🎣🌾⚔️)이 하나씩이다.

```
로비  방 만들기(6자리 코드) 또는 코드로 참가 → 대기실(빈 직업으로 변경)
     ↓ 방장이 [게임 시작!]   (4명·4직업이 다 모여야 버튼 활성)
playing  같은 방끼리만 장터·의뢰·랭킹·접속자가 격리
     ↓ 방장이 [환생 투표 올리기] → 배너에서 4명 찬성/반대
rebirth_setup  방장이 환생 코인 배분 + 다음 회차 직업 배정 (멤버끼리 맞바꾸기 가능)
     ↓ [새 회차 시작!]  코인 500 · 도구 +0 · 가방 · 농장 · 방 안 장터/의뢰 초기화
playing (ROUND 2 …)
```

- **환생 투표**: 1명이라도 반대하면 즉시 부결되어 계속 진행한다. 4명 전원 찬성이면 `rebirth_setup`.
  방장이 투표를 올릴 때 그 순간의 방 진행도로 **환생 코인 풀**을 계산한다.
- **진행도 = 도구 강화 단계 합×2 + 방 코인 합/100 + 농장(밭+해금 작물) + 활동 10회당 1
  + 거래 3건당 1 + 완료 의뢰×2** (최소 4코인).
- **배분**: 기본은 균등(나머지는 방장). 방장이 ± 버튼/입력으로 조정하고 합계가 풀과 같아야 시작된다.
- **환생 코인은 회차 초기화 대상이 아니다.** 직업별로 따로 투자해 영구 버프를 산다(최대 5Lv).

| 직업 | 환생 코인 영구 효과 (레벨당) |
| --- | --- |
| 🔨 대장장이 | 강화 성공률 **+2%p** · 강화·제작 코인 **-5%** |
| 🎣 낚시꾼 | 희귀 어종 확률 **+5%p** · 줄다리기 판정 시간 **+150ms** |
| 🌾 농부 | 작물 성장 시간 **-10%** · 수확 미끼 확률 **+6%p** |
| ⚔️ 용사 | 공격력 **+3** · 최대 HP **+20** · 배설물/용의 비늘 드랍 **+5%p** |

강화 비용은 Lv1부터 2·3·4·5·6 환생 코인. 장비 탭의 **환생 카드**에서 현재 버프 수치와 [환생 코인 강화] 버튼을 본다.

### 의뢰 흐름

```
의뢰자: 보상(의뢰금)을 직접 입력해 등록 ⟶ 보상 코인은 즉시 예치(잠금)
수행자: 조건에 맞는 아이템/도구를 내고 '납품 신청' ⟶ 아이템은 보류, 상태 pending_approval
의뢰자: ✅ 승인 ⟶ 아이템 지급 + 예치금 지급 (completed)
        ❌ 거절 ⟶ 아이템은 신청자에게 반환, 의뢰는 open으로 복귀 (재신청 가능)
의뢰자: 검토 전 취소 가능 ⟶ 예치금 전액 환불
```

---

## 2. 로컬 실행

### 2-1. wrangler로 실행 (실제 Workers 런타임 + 로컬 D1)

```bash
npm install
npx wrangler d1 execute coin-forge-db --local --file=./schema.sql   # 로컬 D1 스키마
npm run dev                                                          # http://127.0.0.1:8787
```

### 2-2. wrangler 없이 Node만으로 실행 (간이 개발 서버)

Node 22+ 내장 `node:sqlite`로 D1을 흉내 내는 어댑터(`test/d1-shim.js`)를 사용한다.

```bash
npm run dev:local        # http://localhost:8788 (DB: .local/coinforge.db)
```

`ACTION_COOLDOWN_MS=300 npm run dev:local` 처럼 쿨다운을 줄여 테스트할 수 있다.

### 2-3. 테스트

```bash
npm test     # node --test, 88개 (가입/로그인, 4직업 활동·소모 자원, 미니게임 판정, 농장, 강화, 순환 재료, 장터, 의뢰, 4인 방·환생, 대기실 봇 채우기·jsdom 화면, HTTP API)
```

D1의 `prepare/bind/first/all/run/batch`를 그대로 구현한 어댑터로 **실제 SQL과 배치 트랜잭션**을
검증한다. `tx_guard` CHECK 실패 시 배치 전체 롤백, 같은 매물 중복 결제 차단, 의뢰 승인/거절
정산까지 포함한다.

---

## 3. Cloudflare 배포

### 3-1. 최초 1회

```bash
npx wrangler login
npx wrangler d1 create coin-forge-db
#   → 출력되는 database_id 를 wrangler.toml 의 database_id 에 붙여 넣기

npm run db:init          # 원격 D1에 schema.sql 적용 (--remote)
npx wrangler secret put PIN_PEPPER   # PIN 해시에 섞는 임의 문자열 (권장)
npm run deploy           # wrangler deploy
```

> `farm_state` / `farm_plots`(농부 방치형 농장)는 Worker가 처음 농장 API를 처리할 때
> `CREATE TABLE IF NOT EXISTS`로 자동 생성한다. 이미 운영 중인 D1에 수동 SQL을 다시 적용할
> 필요가 없다(`schema.sql`에도 같은 정의가 들어 있어 `db:init`에 포함해도 된다).

`wrangler.toml`에는 이미 다음이 설정되어 있다.

```toml
name = "coin-forge"
main = "src/index.js"
compatibility_date = "2025-09-01"

[assets]
directory = "./public"
binding = "ASSETS"

[[d1_databases]]
binding = "DB"                 # Worker 코드에서 env.DB 로 접근
database_name = "coin-forge-db"
database_id = "..."            # d1 create 결과로 교체
```

### 3-2. Cloudflare 대시보드 Git 연동으로 배포

1. GitHub에 이 저장소를 push
2. Cloudflare 대시보드 → **Workers & Pages → Create → Connect to Git** → 저장소 선택
3. Build command: `npm ci` / Deploy command: `npx wrangler deploy`
4. Settings → Bindings에서 D1(`DB` → `coin-forge-db`)이 잡혀 있는지 확인
   (`wrangler.toml`에 정의되어 있으면 자동 인식)

> 무료 플랜에서는 D1이 자동으로 관리되며, Workers 무료 한도(하루 10만 요청) 안에서 슬립 없이 동작한다.
> 팀 규모가 커지면 Workers Paid + D1 유료 한도만 늘리면 된다.

---

## 4. 프로젝트 구조

```
coin-forge/
├── wrangler.toml          # Workers + D1 + Static Assets 설정
├── package.json
├── schema.sql             # D1 스키마 (farm_state·farm_plots 포함)
├── src/
│   ├── index.js           # Worker 엔트리 · 라우터 (/api/*)
│   ├── game.js            # 게임 서비스 로직 (모든 쓰기는 batch + 가드, 농장 자동 생성)
│   ├── rooms.js           # 4인 방 · 환생 투표 · 배분/재시작 · 직업별 환생 효과
│   ├── schema.js          # 운영 D1 자동 마이그레이션 DDL (방·환생·농장)
│   ├── errors.js          # 공용 GameError
│   ├── db.js              # D1 헬퍼, tx_guard, PIN 해시
│   └── catalog.js         # 직업/아이템/강화/드랍/농장/몬스터/환생 데이터
├── public/
│   ├── index.html         # 모바일 퍼스트 화면
│   ├── style.css          # 픽셀 도트 UI + 직업별 테마/미니게임 스타일
│   ├── app.js             # 화면 렌더링 + 4직업 미니게임 + 픽셀 SVG 아이콘
│   └── favicon.svg
├── test/
│   ├── d1-shim.js         # node:sqlite 기반 D1 호환 어댑터
│   └── game.test.js       # 78개 테스트 (방·환생 포함)
└── scripts/dev-server.js  # wrangler 없이 돌리는 로컬 서버
```

### 원자성 설계 (D1)

D1은 `BEGIN/COMMIT`을 허용하지 않고 `batch()`만 암묵적 트랜잭션으로 실행한다.
그래서 조건 검사는 `tx_guard(ok INTEGER NOT NULL CHECK(ok=1))`에
`INSERT ... SELECT CASE WHEN (조건) THEN 1 ELSE 0 END`로 넣고, 조건이 깨지면
CHECK 위반 → **배치 전체 롤백**이 되게 했다.

- 코인 부족·이미 팔린 매물·이미 승인된 납품 같은 경우가 여기에 걸린다.
- 같은 매물 중복 결제는 `trades(listing_id)` UNIQUE 인덱스가, 같은 의뢰 중복 납품은
  `quest_deliveries(quest_id) WHERE status='pending'` 부분 UNIQUE 인덱스가 막는다.

---

## 5. API

| Method | Path | 설명 |
| --- | --- | --- |
| GET | `/api/config` | 직업·아이템·강화 확률표·상점 가격·순환/농장/몬스터 설정 |
| POST | `/api/register` | 닉네임·PIN·직업으로 가입 → 토큰 (스타터 키트 지급) |
| POST | `/api/login` | 로그인 |
| GET | `/api/me` | 내 정보(도구·가방·소모 자원·쿨다운·접속자 수) |
| POST | `/api/action` | 직업 활동 1회 — `{grade}`(대장장이) / `{hits}`(낚시꾼) |
| POST | `/api/enhance` | 도구 강화 — **대장장이 전용** (부적 사용 선택) |
| POST | `/api/craft` | 대장장이 도구 제작 (타 직업 재료 포함) |
| POST | `/api/craft/potion` | 농부 포션 양조 |
| GET | `/api/farm` | 내 농장(밭·작물 해금·확장 비용) |
| POST | `/api/farm/plant` · `harvest` · `expand` · `unlock` | 농장 심기/수확/확장/해금 |
| POST | `/api/warrior/potion` | 용사 포션 마시기(기절 즉시 회복) |
| POST | `/api/job` | 전직 (2,000코인, 새 직업 스타터 키트 지급) |
| GET | `/api/shop` / POST `/api/shop/buy` · `sell` · `sell-all` | NPC 상점 |
| GET | `/api/market` | 장터 매물·내 매물·최근 거래·시세 |
| POST | `/api/market/list` · `buy` · `cancel` | 장터 등록/구매/취소 |
| GET | `/api/quests` | 의뢰 게시판(전체·내 의뢰·내 신청) |
| POST | `/api/quests` | 의뢰 등록 (의뢰금 예치) |
| POST | `/api/quests/claim` · `release` | 수락(찜)/수락 취소 (10분 자동 만료) |
| POST | `/api/quests/deliver` | 납품 신청 (아이템 에스크로) |
| POST | `/api/quests/approve` · `reject` | 의뢰자 승인/거절 |
| POST | `/api/quests/cancel` | 의뢰 취소·환불 |
| GET | `/api/rankings` · `/api/online` | 코인/강화 랭킹, 접속자 (방 안에서만) |
| GET | `/api/room` | 내 방 상태(멤버·투표·배분·진행도) |
| POST | `/api/rooms` | 방 만들기 — 6자리 코드, 생성자가 방장 |
| POST | `/api/rooms/join` | 코드로 참가 — `{code, job?}` (직업이 차 있으면 `available` 반환) |
| POST | `/api/rooms/fill-bots` | 방장이 빈 직업마다 봇 채우기 (대기 중, 혼자 4인 테스트용) |
| POST | `/api/rooms/job` | 대기실에서 내 직업 변경 |
| POST | `/api/rooms/leave` | 대기실에서 나가기 (방장이 나가면 위임) |
| POST | `/api/rooms/start` | 방장이 게임 시작 (4명·4직업 필요) |
| POST | `/api/rooms/vote` | 방장이 환생 투표 올리기 (진행도로 코인 풀 계산) |
| POST | `/api/rooms/vote/ballot` | `{choice:'yes'|'no'}` — 반대 시 즉시 부결 |
| POST | `/api/rooms/setup` | 방장이 `{shares, jobs}` 배분·직업 배정 |
| POST | `/api/rooms/setup/job` | 멤버가 다음 직업 직접 선택(맞바꾸기) |
| POST | `/api/rooms/restart` | 새 회차 시작 — 4명 초기화 + 환생 코인 지급 |
| POST | `/api/rebirth/upgrade` | 현재 직업의 환생 코인 영구 강화 |

모든 인증 요청은 `Authorization: Bearer <token>`.

방 밖(방에 들어가지 않은 계정)은 예전처럼 솔로로 활동할 수 있다. 다만 화면은 로비를 먼저 띄워
방 만들기/참가를 안내하고, 방 안에서는 상태가 `playing`일 때만 활동·거래·의뢰가 열린다.
운영 D1에는 `rooms`·`room_members`·`rebirth_votes`·`rebirth_ballots`·`user_rebirth` 테이블과
`market_listings/quests/trades.room_id` 컬럼이 없지만, Worker가 첫 접근 때
`CREATE TABLE IF NOT EXISTS` + `PRAGMA table_info` 확인 후 `ALTER TABLE ADD COLUMN`으로 스스로 만든다
(`src/rooms.js` · `src/schema.js`, 수동 SQL 불필요). `users.is_bot`(대기실 봇)도 같은 방식으로 붙는다.

대기실에서 방장이 **🤖 봇 채우기**를 누르면 빈 직업마다 봇(`봇(대장장이)` 등, `users.is_bot=1`)이
들어와 혼자서도 4인 방을 시작할 수 있다. 봇은 일반 멤버와 같이 초기화되고, 환생 투표가 열리면
바로 찬성표를 던진다. 그래서 방장 1명 + 봇 3명인 방은 투표를 여는 순간 `rebirth_setup`으로 넘어간다.
사람이 둘 이상이면 봇만 자동 찬성하고 남은 사람의 표를 기다린다.

---

## 6. 참고

- 4자리 PIN은 게임용 간이 인증이다. PIN 해시는 SHA-256(솔트 + `PIN_PEPPER`)이며,
  Workers 무료 플랜의 CPU 한도(10ms) 안에서 돌도록 PBKDF2 대신 단일 해시를 쓴다.
  중요한 계정 비밀번호로 재사용하지 말 것.
- D1 무료 한도(스토리지 5GB, 읽기 500만/일)는 이 게임 규모에서 충분하다.
- 데이터 백업: `npx wrangler d1 export coin-forge-db --remote --output backup.sql`
