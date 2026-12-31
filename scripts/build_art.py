"""Tạo web/js/art.js từ bộ hình Fluent Emoji (Microsoft, giấy phép MIT).
Cách dùng: npm pack @iconify-json/fluent-emoji-flat, giải nén, rồi
python3 scripts/build_art.py <thư mục>/package/icons.json"""
import json, pathlib, re, sys
root = pathlib.Path(__file__).resolve().parent.parent
icons = json.load(open(sys.argv[1]))["icons"]
used = "\n".join((root / "web/js" / f).read_text() for f in ("pics.js", "play.js", "lesson.js"))
names = sorted(n for n in set(re.findall(r"'([a-z][a-z0-9-]*)'", used)) if n in icons)
out = "// Hình từ Fluent Emoji của Microsoft, giấy phép MIT: https://github.com/microsoft/fluentui-emoji\n// Tệp do scripts/build_art.py tạo ra, không sửa tay.\nexport const ART = {\n"
out += ",\n".join(f"  {json.dumps(n)}: {json.dumps(icons[n]['body'])}" for n in names) + "\n};\n"
(root / "web/js/art.js").write_text(out)
print(len(names), "hình,", len(out) // 1024, "KB")
