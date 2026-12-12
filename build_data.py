"""Convert the three source CSVs into the offline site's data asset."""

import argparse
import csv
import json
from pathlib import Path


def rows(path):
    with path.open(encoding="gb18030", newline="") as source:
        reader = csv.reader(source)
        next(reader)
        yield from reader


def poems(path):
    grouped = {}
    for title, line, poem_id, line_id in rows(path):
        entry = grouped.setdefault(poem_id, [title, {}])
        if title != entry[0] or line_id in entry[1]:
            raise ValueError(f"Inconsistent poem or duplicate line: {path.name} {poem_id}/{line_id}")
        entry[1][line_id] = line
    return {
        poem_id: [title, sorted(lines.items(), key=lambda entry: int(entry[0]))]
        for poem_id, (title, lines) in grouped.items()
    }


def build(source_dir):
    li = poems(source_dir / "李白.csv")
    du = poems(source_dir / "杜甫.csv")
    indexes = [{key: dict(value[1]) for key, value in group.items()} for group in (li, du)]
    pairs = []
    for row in rows(source_dir / "李白-杜甫.csv"):
        _, li_title, li_line, _, du_title, du_line, score, lp, ll, dp, dl = row
        if (li_title, li_line) != (li[lp][0], indexes[0][lp][ll]):
            raise ValueError(f"Li Bai source mismatch: {lp}/{ll}")
        if (du_title, du_line) != (du[dp][0], indexes[1][dp][dl]):
            raise ValueError(f"Du Fu source mismatch: {dp}/{dl}")
        pairs.append([lp, ll, dp, dl, int(score)])
    return {"poems": [li, du], "pairs": pairs}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source_dir", type=Path)
    args = parser.parse_args()
    data = build(args.source_dir)
    folder = Path(__file__).parent
    assets = {"data.js": "window.poetryData = { poems: [{}, {}], pairs: [] };"}
    for side, name in enumerate(("li", "du")):
        payload = json.dumps(data["poems"][side], ensure_ascii=False, separators=(",", ":"))
        assets[f"data-{name}.js"] = f"window.poetryData.poems[{side}]={payload};\n"
    for start in range(0, len(data["pairs"]), 8000):
        payload = json.dumps(data["pairs"][start:start + 8000], ensure_ascii=False, separators=(",", ":"))
        assets[f"data-pairs-{start // 8000 + 1}.js"] = f"window.poetryData.pairs.push(...{payload});\n"
    for name, content in assets.items():
        (folder / name).write_text(content, encoding="utf-8")
    html = (folder / "index.html").read_text(encoding="utf-8")
    import re
    tags = "\n".join(f'  <script src="{name}" defer></script>' for name in assets)
    html = re.sub(r'  <script src="data[^"]*\.js" defer></script>\s*', "", html)
    html = html.replace('  <script src="app.js" defer></script>', tags + '\n  <script src="app.js" defer></script>')
    (folder / "index.html").write_text(html, encoding="utf-8")
    print(f"Compiled {len(data['poems'][0])} Li Bai poems, {len(data['poems'][1])} Du Fu poems and {len(data['pairs'])} pairs.")

