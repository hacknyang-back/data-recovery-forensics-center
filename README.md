# HackNyang DFC — Data Recovery & Digital Forensics Center

데이터 복구 · 디지털 포렌식 · 교육을 **하나의 엔진과 하나의 사건 저장소** 위에서 제공하는 플랫폼.
16개 전문 기능 + 6개 교육 센터. 요구사항 원본: [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md).

## 설치 (sudo 불필요)
```bash
scripts/install.sh      # .venv + Python 엔진(pytsk3, pyewf, volatility3, yara …) + UI 빌드
scripts/run.sh          # http://127.0.0.1:8760
scripts/test.sh         # pytest + 타입 검사 + 실습 이미지 정확도 측정
```
요구: Python 3.10+, Node 20+, gcc(pytsk3 빌드). 선택 엔진(sudo 필요): `testdisk gddrescue smartmontools libimage-exiftool-perl`.
TShark가 있으면 네트워크 포렌식이 켜진다. 없는 엔진은 화면의 **엔진 상태**에 설치 방법과 함께 표시된다.

## 포트·데이터
| 항목 | 기본값 | 변경 |
|---|---|---|
| API + UI | `127.0.0.1:8760` | `DFC_HOST`, `DFC_PORT` |
| UI 개발 서버 | `127.0.0.1:5760` (`cd frontend && npm run dev`) | vite.config.ts |
| 데이터 | `./data` (SQLite `dfc.sqlite3`, `cases/`, `labs/`) | `DFC_DATA_DIR` |

## CLI
```bash
cd backend
../.venv/bin/python -m dfc engines            # 엔진 감지
../.venv/bin/python -m dfc lab list|build ID  # 실습 이미지 생성 (같은 시드 → 같은 바이트)
../.venv/bin/python -m dfc accuracy           # 정답 매니페스트 대비 복구 정확도
```

## 원본 보호
분석은 모두 읽기 전용으로 연다. 복구 결과는 원본 디바이스/원본 경로에 저장할 수 없다(`backend/dfc/safety.py`).
파티션 복구는 원본에 쓰지 않는 오버레이로 미리 확인한다. 실제 디바이스 쓰기 기능은 이 버전에 없다.

문서: [ARCHITECTURE](docs/ARCHITECTURE.md) · [PROJECT_STATUS](docs/PROJECT_STATUS.md) · [TEST_REPORT](docs/TEST_REPORT.md) ·
[ENGINES](docs/ENGINES.md) · [CONTENT_GUIDE](docs/CONTENT_GUIDE.md) · [CHANGELOG](CHANGELOG.md)
