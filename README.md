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
npm test     # node --test, 61개 (가입/로그인, 4직업 활동·소모 자원, 미니게임 판정, 농장, 강화, 순환 재료, 장터, 의뢰, HTTP API)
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
│   ├── db.js              # D1 헬퍼, tx_guard, PIN 해시
│   └── catalog.js         # 직업/아이템/강화/드랍/농장/몬스터 데이터
├── public/
│   ├── index.html         # 모바일 퍼스트 화면
│   ├── style.css          # 픽셀 도트 UI + 직업별 테마/미니게임 스타일
│   ├── app.js             # 화면 렌더링 + 4직업 미니게임 + 픽셀 SVG 아이콘
│   └── favicon.svg
├── test/
│   ├── d1-shim.js         # node:sqlite 기반 D1 호환 어댑터
│   └── game.test.js       # 61개 테스트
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
| GET | `/api/rankings` · `/api/online` | 코인/강화 랭킹, 접속자 |

모든 인증 요청은 `Authorization: Bearer <token>`.

---

## 6. 참고

- 4자리 PIN은 게임용 간이 인증이다. PIN 해시는 SHA-256(솔트 + `PIN_PEPPER`)이며,
  Workers 무료 플랜의 CPU 한도(10ms) 안에서 돌도록 PBKDF2 대신 단일 해시를 쓴다.
  중요한 계정 비밀번호로 재사용하지 말 것.
- D1 무료 한도(스토리지 5GB, 읽기 500만/일)는 이 게임 규모에서 충분하다.
- 데이터 백업: `npx wrangler d1 export coin-forge-db --remote --output backup.sql`
