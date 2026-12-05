"""Rebuild the offline data bundle from the dated reports, using only Python 3."""
import json
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def read_json(path):
    return json.loads(path.read_text(encoding="utf-8"))


def main():
    reports = []
    for path in sorted((ROOT / "data/reports").glob("*.json"), reverse=True):
        report = read_json(path)
        if date.fromisoformat(report["date"]).isoformat() != path.stem:
            raise ValueError(f"文件名应与日报日期一致：{path.name}")
        reports.append(report)
    payload = {"theme": read_json(ROOT / "data/theme.json"), "reports": reports}
    data = json.dumps(payload, ensure_ascii=False, indent=2)
    (ROOT / "assets/reports.js").write_text(
        f"window.literatureWorkbench = {data};\n", encoding="utf-8"
    )


if __name__ == "__main__":
    main()
