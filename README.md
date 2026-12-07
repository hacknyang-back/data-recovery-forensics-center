<div align="center">
  <img src="docs/screenshots/banner.webp" alt="HackNyang DFC 배너. 돋보기 렌즈를 든 회색 고양이 마스코트 루페와 Data Recovery & Digital Forensics Center 제목, 그리고 Learning Center와 Visual Lab 화면이 겹쳐 있다.">
  <p>
    <img src="https://img.shields.io/badge/Ubuntu-24.04_%2F_22.04-E95420?logo=ubuntu&logoColor=white" alt="Ubuntu 24.04 / 22.04">
    <img src="https://img.shields.io/badge/Python-3.12+-3776AB?logo=python&logoColor=white" alt="Python 3.12 이상">
    <img src="https://img.shields.io/badge/FastAPI-React_%2B_Vite-009688?logo=fastapi&logoColor=white" alt="FastAPI와 React + Vite">
    <img src="https://img.shields.io/badge/한국어_%2F_English-Light_%2F_Dark-F2B233" alt="한국어와 영어, 라이트와 다크 테마">
    <img src="https://img.shields.io/badge/evidence-read--only-5B6B7C" alt="증거는 읽기 전용">
    <img src="https://img.shields.io/badge/bind-127.0.0.1%3A8760-555" alt="기본 주소 127.0.0.1:8760">
  </p>
  <p><a href="#무엇을-하나요">소개</a> · <a href="#화면-둘러보기">화면 둘러보기</a> · <a href="#원본-보호와-사용-범위">원본 보호</a> · <a href="#빠른-시작">빠른 시작</a> · <a href="#기능-전체-목록">기능 전체 목록</a></p>
</div>

## 무엇을 하나요

HackNyang DFC는 디스크 이미지 복구, 디지털 포렌식 분석, 실습을 한 작업공간에서 제공하는 Ubuntu용 로컬 웹 도구입니다. 사건을 만들고 증거를 등록한 뒤 해시와 분석 엔진 정보를 확인하고, 결과를 타임라인과 보고서로 정리합니다. 마스코트 **루페**가 Easy Center와 각 화면의 안내를 맡고, 인터페이스와 학습 콘텐츠는 한국어와 영어를 모두 지원합니다.

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🔒 원본은 건드리지 않습니다</h3>
      증거는 읽기 전용으로 열고, 복구 데이터와 이미징 결과는 원본이 아닌 별도 경로에 씁니다. 손실 파티션은 메모리 오버레이로만 미리 확인합니다. 상단 바의 <b>읽기 전용 · 원본 보호</b> 표시가 모든 화면에 남아 있습니다.
    </td>
    <td width="50%" valign="top">
      <h3>🔍 복구와 분석을 한곳에서</h3>
      RAW·E01 이미지의 파티션과 파일시스템 탐색, FAT·NTFS·ext4 삭제 파일 분석, 시그니처 카빙, Windows·Linux·브라우저·메모리·PCAP 아티팩트 분석을 사건 단위로 묶어 다룹니다.
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🎓 원리부터 실습까지</h3>
      개념 지도로 원리를 배우고, Visual Lab에서 직접 조작해 보고, 정답이 있는 실습 이미지로 복구한 뒤, 사건 시나리오와 역량 평가로 마무리하는 학습 흐름이 들어 있습니다.
    </td>
    <td width="50%" valign="top">
      <h3>🏷️ 상태를 솔직하게 표시합니다</h3>
      모든 화면 제목 옆에 <b>검증됨</b>, <b>구현</b>, <b>시뮬레이션</b> 중 하나가 붙습니다. 시뮬레이션은 "실제 디스크 아님"으로 표시하고, 설치되지 않은 엔진은 <b>엔진 상태</b>에서 설치 방법과 함께 보여 줍니다.
    </td>
  </tr>
</table>

## 화면 둘러보기

> 아래 화면은 v0.3.0을 실행해 그대로 촬영했습니다. 사건과 증거가 열려 있어야 내용이 보이는 분석 화면(디스크 탐색기, 삭제 파일 복구, 카빙, Hex, 타임라인 등)은 이번 촬영에서 제외했습니다.

### Visual Lab: 직접 조작하는 시뮬레이션

FAT 할당, 해시의 눈사태 효과, 손상 디스크 이미징 전략을 브라우저 안에서 단계별로 조작합니다. 화면마다 <code>시뮬레이션 · 실제 디스크 아님</code> 표시가 붙어 실제 분석 결과와 구분됩니다.

[![FAT 파일 생성·삭제·덮어쓰기 실험실. 세 파일을 만든 뒤 클러스터 맵, FAT 체인, 디렉터리 엔트리가 함께 바뀐 모습](docs/screenshots/visual-fat.webp)](docs/screenshots/visual-fat.webp)

| 1비트 변경과 해시 | 손상 디스크 이미징 전략 |
| --- | --- |
| [![입력 1비트를 뒤집자 SHA-256 출력 비트의 약 절반이 바뀐 것을 보여 주는 해시 시뮬레이션](docs/screenshots/visual-hash.webp)](docs/screenshots/visual-hash.webp) | [![1단계 빠른 복사와 2단계 섹터 재시도를 블록 맵 색으로 보여 주는 이미징 시뮬레이션](docs/screenshots/visual-imaging.webp)](docs/screenshots/visual-imaging.webp) |

### Practice Lab: 정답이 있는 실제 이미지

난이도별 실습은 실제 디스크 이미지를 만들어 사건으로 열고, 결과를 자동 채점합니다. 각 실습은 상황 이해 → 도구로 풀기 → 결과 검증 → 설명하기 순서로 진행됩니다.

| 실습 목록 | 실습 단계 |
| --- | --- |
| [![삭제 파일, 덮어쓰기, 파티션, 카빙, 불량 섹터 실습 카드가 난이도와 함께 놓인 Practice Lab](docs/screenshots/practice.webp)](docs/screenshots/practice.webp) | [![방금 지운 파일 되살리기 실습의 네 단계와 이어서 볼 개념 목록](docs/screenshots/practice-step.webp)](docs/screenshots/practice-step.webp) |

### Learning · Easy Center: 원리와 안내

Learning Center는 입문에서 심화까지 개념을 지도로 잇고, 각 개념에서 관련 실험실과 실습으로 바로 이동합니다. Easy Center에서는 루페가 대상 선택부터 확인까지 여섯 단계로 실제 복구를 안내합니다.

| 개념: FAT 파일시스템 구조 | Easy Center |
| --- | --- |
| [![FAT 파일시스템 구조 개념 설명과 루페의 말풍선, 이어서 볼 실험실·실습 링크](docs/screenshots/concept.webp)](docs/screenshots/concept.webp) | [![실수로 지운 사진 되살리기를 여섯 단계로 안내하는 Easy Center와 마스코트 루페](docs/screenshots/easy.webp)](docs/screenshots/easy.webp) |

### Investigation Lab · Skill Assessment: 사건으로 마무리

| 사건 시나리오 | 역량 평가 |
| --- | --- |
| [![퇴사 예정자의 설계 문서 유출 시나리오의 사건 개요, 증거 보드, 조사 질문](docs/screenshots/investigation.webp)](docs/screenshots/investigation.webp) | [![FAT 삭제, 부분 복구, 카빙 결과에 관한 객관식과 서술형 문항이 있는 Skill Assessment](docs/screenshots/assessment.webp)](docs/screenshots/assessment.webp) |

### 어디서나 찾고, 엔진을 확인하고

**Ctrl K** 명령 팔레트로 기능, 개념, 실습을 함께 검색합니다. 엔진 상태 화면은 각 엔진의 사용 가능 여부, 버전 또는 설치 방법, 라이선스와 통합 방식, 해당 엔진을 쓰는 기능을 보여 줍니다.

| 명령 팔레트 | 엔진 상태 |
| --- | --- |
| [![카빙을 검색해 파일 카빙 기능, 개념, 실습이 함께 나온 명령 팔레트](docs/screenshots/palette.webp)](docs/screenshots/palette.webp) | [![The Sleuth Kit, libewf, Volatility 3 등 사용 가능한 엔진과 설치 안내가 표시된 미설치 엔진 목록](docs/screenshots/engines.webp)](docs/screenshots/engines.webp) |

### 한국어 / English · Light / Dark

모든 화면은 한국어와 영어, 라이트와 다크 테마를 전환할 수 있습니다. 블록 맵이나 개념 지도처럼 데이터를 보여 주는 "렌즈" 패널은 두 테마 모두에서 어두운 배경을 유지합니다.

![같은 Learning Center 화면을 대각선으로 나누어 왼쪽은 한국어 라이트 테마, 오른쪽은 영어 다크 테마로 보여 주는 화면](docs/screenshots/themes.webp)

## 원본 보호와 사용 범위

- 증거는 읽기 전용으로 열고, 복구 데이터와 이미징 결과는 별도 경로에 기록합니다. 출력 경로가 원본 장치 위에 있으면 거부합니다.
- 실제 매체를 다룰 때에는 하드웨어 쓰기 방지 장치를 사용하고, 검증한 작업 복제본에서 분석하세요. 결과는 전용 대상 디스크나 별도 디렉터리에 저장하세요.
- DFC는 인증이 없는 단일 사용자 로컬 도구입니다. 루프백 주소에서 일반 사용자 권한으로 실행하고, 포트 포워딩과 공용 네트워크 노출을 피하세요.
- 선택 엔진이 설치되어 있어야 관련 기능을 사용할 수 있습니다. 10 GB 이상 이미지, 실제 장치, Linux 메모리 분석은 이번 공개 검수 범위 밖입니다.

## 빠른 시작

Python 3.12 이상과 Node.js 22.12 이상 또는 20.19 이상인 20.x, npm이 필요합니다. 아래 명령은 기본 Python이 3.12인 Ubuntu 24.04 기준입니다. Ubuntu 22.04에서는 [설치 가이드](docs/ADMIN_INSTALL.md)에 따라 DFC 전용 Python 3.12를 지정하세요.

```bash
sudo apt-get update
sudo apt-get install -y git ca-certificates python3 python3-venv python3-dev build-essential

git clone https://github.com/hacknyang-back/data-recovery-forensics-center.git
cd data-recovery-forensics-center
./scripts/install.sh
./scripts/run.sh
```

브라우저에서 **http://127.0.0.1:8760** 을 엽니다. 실제 증거 없이 시작하려면 **Practice Lab**에서 FAT 실습을 고르세요. **엔진 상태**에서 선택 기능의 사용 가능 여부를 확인할 수 있습니다.

| 할 일 | 방법 |
| --- | --- |
| 시작 | `./scripts/run.sh` |
| 종료 | 서버를 실행한 터미널에서 **Ctrl+C** |
| 포트·저장소 변경 | `DFC_PORT=8761 DFC_DATA_DIR="$PWD/data" ./scripts/run.sh` |
| 선택 엔진 (사용자 영역) | `./scripts/fetch-tools.sh` — 시스템 설치는 [설치 가이드](docs/ADMIN_INSTALL.md) |
| 회귀 테스트·복구 정확도 측정 | `./scripts/test.sh` |

기본 데이터 디렉터리 `./data`에는 사건 DB, 증거 경로, 실습 이미지, 결과물이 저장됩니다. 접근 권한을 제한하고 별도로 백업하세요. 보고서와 내보내기에는 사건 정보, 증거 경로, 분석 결과가 들어갈 수 있습니다.

## 기능 전체 목록

| 영역 | 할 수 있는 작업 |
| --- | --- |
| 사건과 증거 | 사건별 증거 등록, MD5·SHA-1·SHA-256 계산 및 재검증, 인수인계 기록과 메모, 타임라인 탐색, HTML·JSON·CSV 내보내기 |
| 데이터 복구 | RAW·E01 이미지의 파티션·파일시스템·섹터 탐색, FAT·NTFS·ext4 실습 이미지의 삭제 파일 분석, 복구 가능성 등급과 근거 표시, 시그니처 카빙 |
| 디스크 이미징 | RAW 복제와 불량 섹터 기록, 손실 파티션의 읽기 전용 미리보기, 선택 엔진을 통한 ddrescue·E01 작업 |
| 포렌식 | Windows EVTX·레지스트리·LNK·Prefetch, Linux 인증·계정·저널, 브라우저 기록과 EXIF, PCAP과 메모리 분석 |
| 교육 | Learning Center, Easy Center, Visual Lab 시뮬레이션, Practice Lab 실습 이미지, Investigation Lab 시나리오, Skill Assessment |

각 기능의 검증 범위와 결과는 [테스트 보고서](docs/TEST_REPORT.md)에 정리되어 있습니다.

<div align="center">
  <br>
  <a href="docs/TEST_REPORT.md">테스트 보고서</a> · <a href="docs/ENGINES.md">엔진 및 라이선스</a> · <a href="docs/ARCHITECTURE.md">아키텍처</a> · <a href="docs/DESIGN.md">디자인 시스템</a> · <a href="CHANGELOG.md">변경 이력</a>
  <br><br>
  <sub>by HackNyang</sub>
</div>
