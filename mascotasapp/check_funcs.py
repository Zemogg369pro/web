import re

with open('templates/index.html', 'r', encoding='utf-8') as f:
    html = f.read()
with open('static/js/app.js', 'r', encoding='utf-8') as f:
    js = f.read()

# Find all onclick handler function names in HTML
onclick_funcs = set(re.findall(r'onclick="(\w+)\(', html))
onkeyup_funcs = set(re.findall(r'onkeyup="(\w+)\(', html))
all_funcs = onclick_funcs | onkeyup_funcs

print('Functions called from HTML event handlers:')
missing = []
not_exported = []
for func in sorted(all_funcs):
    defined = f'function {func}' in js
    exported = f'window.{func}' in js
    if not defined:
        missing.append(func)
        print(f'  MISSING: {func}')
    elif not exported:
        not_exported.append(func)
        print(f'  NOT EXPORTED: {func}')
    else:
        print(f'  OK: {func}')

if missing:
    print(f'\n!!! {len(missing)} functions are MISSING from app.js !!!')
if not_exported:
    print(f'\n!!! {len(not_exported)} functions are NOT exported to window !!!')
if not missing and not not_exported:
    print('\nAll functions defined and exported!')
