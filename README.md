# HackNyang DFC

**Data Recovery & Digital Forensics Center · v0.3.0**

HackNyang DFC는 디스크 이미지 복구, 디지털 포렌식 분석, 실습을 한 작업공간에서 제공하는 Ubuntu용 도구입니다. 브라우저에서 사건을 만들고 증거를 등록한 뒤, 해시와 분석 엔진 정보를 확인하고 결과를 타임라인 또는 보고서로 정리할 수 있습니다. 인터페이스와 학습 콘텐츠는 한국어와 영어를 지원합니다.

![합성 훈련 사건이 표시된 HackNyang DFC 작업대](docs/screenshots/bench.png)

## 주요 기능

| 영역 | 할 수 있는 작업 |
| --- | --- |
| 사건과 증거 | 사건별 증거 등록, MD5·SHA-1·SHA-256 계산 및 재검증, 인수인계 기록과 메모, 타임라인 탐색, HTML·JSON·CSV 내보내기 |
| 데이터 복구 | RAW·E01 이미지의 파티션·파일시스템·섹터 탐색, FAT·NTFS·ext4 실습 이미지의 삭제 파일 분석, 복구 가능성 등급과 근거 표시, 시그니처 카빙 |
| 디스크 이미징 | RAW 복제와 불량 섹터 기록, 손실 파티션의 읽기 전용 미리보기, 선택 엔진을 통한 ddrescue·E01 작업 |
| 포렌식 | Windows EVTX·레지스트리·LNK·Prefetch, Linux 인증·계정·저널, 브라우저 기록과 EXIF, PCAP과 메모리 분석 |
| 교육 | 개념 학습, 단계별 복구, 시각 시뮬레이션, 정답이 있는 실습 이미지, 사건 조사 시나리오, 역량 평가 |

![합성 디스크의 삭제 파일과 복구 가능성 등급](docs/screenshots/deleted.png)

![Practice Lab의 실습 목록](docs/screenshots/practice.png)

위 화면은 합성 실습 데이터로 촬영했습니다.

## Ubuntu에 설치하기

Python 3.12 이상과 Node.js 22.12 이상 또는 20.19 이상인 20.x, npm이 필요합니다. 아래 명령은 기본 Python이 3.12인 Ubuntu 24.04 기준입니다. Ubuntu 22.04에서는 [설치 가이드](docs/ADMIN_INSTALL.md)에 따라 DFC 전용 Python 3.12를 지정하세요.

깨끗한 Ubuntu에서 선행 패키지를 준비합니다. Node.js는 요구 버전을 충족하는 사용자별 설치를 사용할 수 있습니다. 자세한 패키지와 엔진별 기능은 [설치 가이드](docs/ADMIN_INSTALL.md)에 있습니다.

```bash
sudo apt-get update
sudo apt-get install -y git ca-certificates python3 python3-venv python3-dev build-essential

git clone https://github.com/hacknyang-back/data-recovery-forensics-center.git
cd data-recovery-forensics-center
./scripts/install.sh
./scripts/run.sh
```

브라우저에서 **http://127.0.0.1:8760**을 열고 **Practice Lab**에서 FAT 실습을 시작하면 실제 증거 없이 디스크 탐색과 삭제 파일 분석을 해 볼 수 있습니다. **엔진 상태**에서 선택 기능의 사용 가능 여부를 확인할 수 있습니다.

```bash
# 별도 포트와 저장소로 실행
DFC_PORT=8761 DFC_DATA_DIR="$PWD/data" ./scripts/run.sh

# 선택 엔진 설치 후 전체 회귀 테스트와 복구 정확도 측정
./scripts/test.sh
```

기본 데이터 디렉터리 `./data`에는 사건 DB, 증거 경로, 실습 이미지, 결과물 등이 저장됩니다. 운영 데이터 디렉터리는 접근 권한을 제한하고 별도로 백업하세요. 보고서와 내보내기에는 사건 정보, 증거 경로, 분석 결과가 들어갈 수 있습니다.

## 원본 보호와 사용 범위

증거를 읽기 전용으로 열고 복구 데이터와 이미징 결과는 별도 경로에 기록합니다. 손실 파티션은 메모리 오버레이로 미리 확인합니다. 실제 매체를 다룰 때에는 하드웨어 쓰기 방지 장치를 사용하고 검증한 작업 복제본에서 분석하세요. 결과는 전용 대상 디스크 또는 별도 디렉터리에 저장하세요.

DFC는 인증이 없는 단일 사용자 로컬 도구입니다. 루프백 주소에서 일반 사용자 권한으로 실행하고, 포트 포워딩과 공용 네트워크 노출을 피하세요. 선택 엔진이 설치되어 있어야 관련 기능을 사용할 수 있습니다. 10 GB 이상 이미지, 실제 장치, Linux 메모리 분석은 이번 공개 검수 범위 밖입니다.

[테스트 보고서](docs/TEST_REPORT.md) · [엔진 및 라이선스](docs/ENGINES.md) · [아키텍처](docs/ARCHITECTURE.md) · [변경 이력](CHANGELOG.md)
