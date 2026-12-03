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

| 직업 | 특화 도구 | 활동 | 보너스 |
| --- | --- | --- | --- |
| 🔨 대장장이 | 망치 | 광석 채굴 (강화석·철·미스릴) | **강화 성공률 +10%p**, 도구 제작, **대장간 상점 구매 전용** |
| 🎣 낚시꾼 | 낚싯대 | 낚시 (황금 잉어·심해 참치·보물상자) | 도구 등급↑ → 희귀 어종 확률↑ |
| 🌾 농부 | 호미 | 수확 (황금 사과·만드라고라) | 도구 등급↑ → 고급 작물 확률↑ |
| ⚔️ 용사 | 검 | 사냥 (슬라임~드래곤) | 도구 등급↑ → 상위 몬스터·광석·**용의 비늘** 드랍 |

- 가입 시 **500 코인**과 직업 도구 +0 지급, 닉네임 + 4자리 PIN 로그인(토큰은 localStorage).
- 활동은 2초 쿨다운(서버 강제), 접속자는 최근 2분 기준으로 표시.
- 강화는 +1~+10, 단계마다 성공/유지/하락/파괴 확률과 비용(코인+강화석)이 다르다.
  파괴 시 +0으로 떨어지며, **보호 부적**을 함께 쓰면 파괴가 '유지'로 바뀐다.
- **망치는 +4강부터 다른 직업의 자원을 함께 요구한다** (송어·호박 → 황금 잉어·황금 사과 →
  심해 참치·만드라고라·용의 비늘). 대장장이 혼자서는 고강화를 못 하니 의뢰·장터로 모아야 한다.
- NPC 대장간 상점의 **구매는 대장장이만** 할 수 있고, 물고기/작물 **판매는 모든 직업**이 할 수 있다.
- 유저 장터: 아이템·도구(강화 등급 그대로)를 코인으로 등록/구매, 24시간 시세 표시.
- **의뢰 게시판(에스크로)**: 의뢰금을 걸고 의뢰 → 납품 신청 → 의뢰자 승인/거절.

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
npm test     # node --test, 47개 (가입/로그인, 활동, 강화, 망치 타 직업 재료, 장터, 의뢰 승인·거절, HTTP API)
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
├── schema.sql             # D1 스키마 (원격/로컬 적용)
├── src/
│   ├── index.js           # Worker 엔트리 · 라우터 (/api/*)
│   ├── game.js            # 게임 서비스 로직 (모든 쓰기는 batch + 가드)
│   ├── db.js              # D1 헬퍼, tx_guard, PIN 해시
│   └── catalog.js         # 직업/아이템/강화 확률/드랍 테이블 (순수 데이터)
├── public/
│   ├── index.html         # 모바일 퍼스트 화면
│   ├── style.css          # 픽셀 도트 UI (각진 테두리, 도트 그림자, 스캔라인)
│   ├── app.js             # 화면 렌더링 + 픽셀 SVG 아이콘 생성
│   └── favicon.svg
├── test/
│   ├── d1-shim.js         # node:sqlite 기반 D1 호환 어댑터
│   └── game.test.js       # 38개 테스트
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
| GET | `/api/config` | 직업·아이템·강화 확률표·상점 가격 |
| POST | `/api/register` | 닉네임·PIN·직업으로 가입 → 토큰 |
| POST | `/api/login` | 로그인 |
| GET | `/api/me` | 내 정보(도구·가방·쿨다운·접속자 수) |
| POST | `/api/action` | 활동 1회 (2초 쿨다운) |
| POST | `/api/enhance` | 도구 강화 (부적 사용 선택) |
| POST | `/api/craft` | 대장장이 도구 제작 |
| POST | `/api/job` | 전직 (2,000코인) |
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
