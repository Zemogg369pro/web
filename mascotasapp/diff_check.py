import re, difflib

with open('src/scripts/app.ts', 'r', encoding='utf-8') as f:
    ts_lines = f.readlines()
with open('static/js/app.js', 'r', encoding='utf-8') as f:
    js_lines = f.readlines()

print(f'TS lines: {len(ts_lines)}')
print(f'JS lines: {len(js_lines)}')
print(f'Difference: {len(ts_lines) - len(js_lines)} lines removed')

# Find lines with union type params in TS
print('\n--- TS lines with union types ---')
for i, line in enumerate(ts_lines, 1):
    s = line.strip()
    if "producto" in s and "servicio" in s and "|" in s:
        print(f'  TS L{i}: {s[:120]}')

# Find TS interface blocks
print('\n--- TS interface blocks ---')
for i, line in enumerate(ts_lines, 1):
    s = line.strip()
    if s.startswith('interface '):
        print(f'  TS L{i}: {s[:120]}')

# Find TS-specific lines that should be removed
print('\n--- TS lines with complex types ---')
for i, line in enumerate(ts_lines, 1):
    s = line.strip()
    # Variables with complex type annotations
    if re.search(r':\s*\{[^}]*\}\s*[=;]', s):
        print(f'  TS L{i}: {s[:120]}')

# Check if any const/let declarations lost their names
print('\n--- JS lines with potentially broken declarations ---')
for i, line in enumerate(js_lines, 1):
    s = line.strip()
    if re.match(r'(let|const|var)\s*=', s):
        print(f'  JS L{i}: {s[:120]}')
    # Empty params
    if re.search(r'\(\s*,', s):
        print(f'  JS L{i} [empty_first_param]: {s[:120]}')
    if re.match(r'^\s*,', s) and not s.startswith('//'):
        print(f'  JS L{i} [orphan_comma]: {s[:120]}')
