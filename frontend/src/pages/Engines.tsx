import { fmtBytes, useApi, useT } from "../lib";

export default function EnginesPage() {
  const { t } = useT();
  const { data } = useApi<any>("/api/system");
  if (!data) return null;
  return (
    <>
      <h1>{t("엔진 상태", "Engines")}</h1>
      <p className="sub">{t("자동 감지한 엔진·버전·라이선스입니다. 없는 엔진은 숨기지 않고 설치 방법을 보여주며, 나머지 기능은 그대로 동작합니다.",
        "Detected engines, versions and licenses. Missing ones show how to install; everything else keeps working.")}</p>
      <p>{t("데이터 위치", "Data dir")}: <span className="mono">{data.data_dir}</span> · {t("여유 공간", "Free")} {fmtBytes(data.disk.free)} / {fmtBytes(data.disk.total)}</p>
      <div className="panel tight"><table className="t"><thead><tr><th>{t("엔진", "Engine")}</th><th>{t("상태", "Status")}</th><th>{t("버전 / 설치", "Version / install")}</th><th>{t("라이선스·통합 방식", "License & integration")}</th><th>{t("쓰는 기능", "Used by")}</th></tr></thead>
        <tbody>{data.engines.map((e: any) => <tr key={e.id}><td>{e.name}</td>
          <td>{e.available ? <span className="pill ok">{t("사용 가능", "available")}</span> : <span className="pill bad">{t("없음", "missing")}</span>}</td>
          <td className="mono">{e.available ? e.version : e.install}</td><td>{e.license}</td><td>{e.features.join(", ")}</td></tr>)}</tbody></table></div>
    </>
  );
}
