#!/usr/bin/env python3
"""Static sanity checks for Reels Factory Pro's single-file UI (ui/index.html).

Usage: python3 -I scripts/check_dom_ids.py <path-to-index.html>

Reports:
  1. element ids referenced from JS ($("id") / getElementById / querySelector('#id'))
     that are defined nowhere (neither in the static HTML nor in JS string templates).
  2. Top-level (load-time) `$("<id>").on* =` bindings on such missing ids — these throw
     at startup in a browser and abort every binding that follows.
"""
import re
import sys
from collections import defaultdict

path = sys.argv[1]
src = open(path, encoding="utf-8").read()

script_m = list(re.finditer(r"<script>(.*?)</script>", src, re.S))
html = src
for m in script_m:
    html = html.replace(m.group(0), "")
js = "\n".join(m.group(1) for m in script_m)

static_ids = set(re.findall(r"""\bid=["']([^"'<>{}$]+)["']""", html))
# ids created dynamically from JS template strings (may contain ${...})
dyn_ids = set(re.findall(r"""\bid=\\?["']([^"'<>{}$\\]+)""", js))

refs = defaultdict(list)  # id -> [(line, kind)]
pat = re.compile(r"""(?:\$\(|getElementById\(|querySelector\(\s*['"]#|querySelectorAll\(\s*['"]#)([^"'()#]+)""")
for m in pat.finditer(js):
    line = js.count("\n", 0, m.start()) + 1 + (script_m[0].start(1) and src[: script_m[0].start(1)].count("\n") + 1)
    kind = "onclick-binding" if re.match(r"\s*\)\s*\.\s*on\w+\s*=", js[m.end(): m.end() + 14]) else "ref"
    refs[m.group(1)].append((line, kind))

missing = {k: v for k, v in refs.items() if k not in static_ids and k not in dyn_ids}
print(f"static ids: {len(static_ids)}  dynamic ids: {len(dyn_ids)}  referenced ids: {len(refs)}")
if not missing:
    print("OK: every referenced id is defined (statically or dynamically).")
else:
    print(f"MISSING ids referenced from JS: {len(missing)}")
    for k, v in sorted(missing.items(), key=lambda kv: kv[1][0][0]):
        print(f"  {k!r:28s} first at html line {v[0][0]}  ({', '.join(sorted({t for _, t in v}))})")

# Is each missing id used in an immediately-executed binding (crash risk) vs inside a function?
print("\nLoad-time binding on missing id (startup crash risk):")
hits = 0
for k, v in missing.items():
    for line, kind in v:
        if kind == "onclick-binding":
            print(f"  line {line}: $(\"{k}\").on… = …")
            hits += 1
if not hits:
    print("  none")
