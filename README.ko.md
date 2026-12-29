# Taxonomy Manager

세균 신종 기재 연구의 실무 — 다상분류 실험 계획, 체크리스트 진행 관리, 분류
정보 추적, 그리고 그 결과를 논문 표와 초안으로 옮기는 과정 — 을 한 곳에서
다루는 데스크톱 프로그램입니다.

중앙대학교 환경미생물생명공학 연구실(EMBL)에서 쓰려고 만들었고, 다른 분류학
연구실에서도 쓸 수 있도록 공개합니다.

**v1.0.0** · Electron · Windows (macOS · Linux는 소스 실행) · 한국어 · 영어

![대시보드](docs/screenshots/01_dashboard.png)

---

## 주요 기능

| | |
|---|---|
| **실험 일정** | 5개 그룹 22개 체크리스트 항목의 시작일과 결과 확인일을 달력에 등록하고, 지연·오늘 일정을 모아 보며 메일로 알림을 받습니다. |
| **체크리스트 매트릭스** | 프로젝트별·균주별 진행률을 균주 × 항목 표로 봅니다. 칸을 누를 때마다 미시작 → 진행 중 → 완료 → 해당 없음으로 바뀝니다. |
| **분류 정보** | 속·과의 LPSN 등재 현황(validly published · correct name, 하위 분류군, 최근 1년 내 발표 학명)을 기록하고, 기준 날짜를 정하면 그 이후의 변동을 빨간 상자로 알립니다. |
| **신규 논문** | [설정]의 후보 학술지에 실린 분류학 논문만 PubMed에서 찾아 매일 09:00에 갱신합니다. |
| **균주 데이터** | 균주별 표현형·배양 데이터, 사진·표·파일을 보관하고, 프로젝트 안에서 균주들을 나란히 놓고 입력합니다. |
| **논문용 표** | *Table 2. Differential phenotypic characteristics…* 를 학술지 게재 형식으로 만듭니다(결과가 같은 항목은 한 행으로, 공통 특성은 각주로, 자료 없는 칸은 na). 근연종 값은 해당 논문 PDF에서 AI가 추출하고, 근거 문구와 쪽 번호를 함께 보여 줍니다. |
| **원고 검수** | 입력한 데이터(균주 번호, accession, 기탁번호, 생장 범위, G+C)와 원고를 대조하는 규칙 검사와, 데이터–원고 불일치·논리 문제를 보는 AI 검수를 함께 제공합니다. |
| **초안 작성** | 분류 정보와 첨부한 근연종 논문을 근거로 Introduction 등을 섹션 단위로 작성하고, 인용이 필요한 자리는 `[REF]`로 남깁니다. |
| **PhycoInteract** | [PhycoInteract](#phycointeract) 결과를 프로젝트(속) 단위로 가져와, 범주별 검출 유전자 수를 균주끼리 비교하고 기능별 완성도와 유전자 목록을 봅니다. |
| **연구실 공유** | 공유 폴더(OneDrive·NAS)에 동의한 사람의 체크리스트 진행 상황과 논문 현황만 기록합니다. 실험 결과 값, 사진, 원고, AI 대화는 공유되지 않습니다. |
| **커맨드 노트** | Taxonomy 분석에 쓰는 Linux·R 명령어를 데이터 폴더에 함께 보관합니다. |
| **저널 · 링크** | 분류학 학술지의 IF, 백분위, 순위, ISSN과 자주 쓰는 DB·도구 링크를 모아 둡니다. |

<p align="center">
  <img src="docs/screenshots/02_checklist_matrix.png" width="49%">
  <img src="docs/screenshots/06_publication_table.png" width="49%">
</p>

## 설치 (Windows)

[Releases 페이지](https://github.com/jmkim2/taxonomy-manager/releases)에서 최신 설치 팩을
내려받습니다.

1. ZIP을 **전체 압축 해제**한 뒤 `install.bat`을 실행합니다.
   `%LOCALAPPDATA%\Programs\TaxonomyManager`에 복사되고 바로 가기가 생깁니다.
   관리자 권한은 필요 없습니다. 서명되지 않은 프로그램이라 "Windows의 PC 보호"
   경고가 뜨면 [추가 정보] > [실행]을 누릅니다.
2. 첫 실행 때 데이터 폴더를 정합니다. `db.json`, `attachments/`, `refs/`,
   하루 1회 `backups/`가 모두 그 폴더에 파일로 저장됩니다. OneDrive 폴더에 두면
   다른 PC에서도 같은 데이터를 열 수 있지만, 두 PC에서 동시에 열어 두고
   수정하는 것은 피하세요.

## 소스로 실행

```bash
git clone https://github.com/jmkim2/taxonomy-manager.git
cd taxonomy-manager
npm install
npm start            # Windows · macOS · Linux
npm run pack:win     # dist/TaxonomyManager-win32-x64 생성
```

Node.js 18 이상이 필요하며, Electron 33은 `npm install` 때 함께 설치됩니다.

## AI 모델 (선택)

AI 기능을 뺀 모든 기능은 키 없이 동작합니다. Gemini, Claude, OpenAI를 지원하며
키는 [설정]에서 입력하고 **그 PC에만 암호화되어** 저장됩니다(Electron
`safeStorage`, Windows DPAPI). 데이터 폴더나 공유 폴더에는 기록되지 않습니다.
AI가 작성하거나 추출한 내용은 항상 원자료와 대조해 검토해야 합니다.

## PhycoInteract

[유전체 분석] 탭은 해조류-미생물 상호작용 유전자 탐색 도구 **PhycoInteract**의
결과 폴더를 읽습니다(`pathway_summary`, `category_summary`, `gene_matrix`,
`gene_copies`, `kegg_module_summary`, `hits` TSV). 균주별 결과 폴더를 지정하면
그 파일만으로 요약을 만들며, 수치를 다시 계산하지 않습니다.

## 데이터와 보안

* 모든 연구 데이터는 사용자가 지정한 폴더 안에만 있습니다.
* 공유 폴더에는 이름, 균주 번호, 항목별 상태와 진행률, 14일 이내 예정 일정,
  (선택 시) 논문 현황만 기록됩니다.
* API 키와 메일(SMTP) 비밀번호는 PC별로 암호화되며, 데이터 폴더·공유 폴더와
  이 저장소에는 들어 있지 않습니다.
* 화면 잠금(PBKDF2)을 설정할 수 있습니다. 화면 잠금이며 파일을 암호화하지는
  않으므로 폴더 접근 권한은 따로 관리하세요.
* 공개 소스에는 예시 데이터(`renderer/seed.js`)만 들어 있고 기본 관리자 코드는
  없습니다. 관리자 확인 창에 처음 입력한 코드가 그 PC의 코드가 됩니다.

## 언어

기본은 한국어이고, 도움말 버튼 옆 KR/EN 토글로 영어로 바꿀 수 있습니다.
화면별 도움말도 함께 번역되며, 사용자가 입력한 데이터는 번역하지 않습니다.

## 제작

Taxonomy Manager — 김정민, 중앙대학교 환경미생물생명공학 연구실(전체옥 교수).
MIT 라이선스([LICENSE](LICENSE)). 내장된 Pretendard 글꼴은 SIL Open Font
License 1.1을 따릅니다(`renderer/fonts/NOTICE.txt`).

LPSN, PubMed 등 이 프로그램이 접근하는 자료는 각 제공처의 이용 약관을 따릅니다.
