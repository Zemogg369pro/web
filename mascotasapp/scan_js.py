"""Thorough scan of app.js for common compilation problems."""
import re

with open('static/js/app.js', 'r', encoding='utf-8') as f:
    lines = f.readlines()

issues = []

for i, line in enumerate(lines, 1):
    stripped = line.strip()
    
    # Skip comments
    if stripped.startswith('//') or stripped.startswith('*') or stripped.startswith('/*'):
        continue
    
    # 1. Empty function params: foo(, bar) or foo(bar, )
    if re.search(r'\(\s*,', stripped):
        issues.append((i, 'EMPTY_FIRST_PARAM', stripped[:100]))
    if re.search(r',\s*\)', stripped) and 'join(' not in stripped:
        issues.append((i, 'TRAILING_COMMA_PAREN', stripped[:100]))
    
    # 2. Double commas: foo(a,, b) 
    if ',,' in stripped and stripped.count(',,') and '//' not in stripped:
        issues.append((i, 'DOUBLE_COMMA', stripped[:100]))
    
    # 3. Empty variable declarations: let  = or const  =
    if re.search(r'(let|const|var)\s+=', stripped):
        issues.append((i, 'EMPTY_VAR_NAME', stripped[:100]))
    
    # 4. Broken arrow functions: => without proper params
    if re.search(r'=>\s*$', stripped) and '{' not in stripped and '`' not in stripped:
        issues.append((i, 'DANGLING_ARROW', stripped[:100]))
    
    # 5. TypeScript artifacts that shouldn't be there
    if re.search(r'\b(interface|type|enum|namespace|declare|implements|readonly)\b', stripped):
        if 'class=' not in stripped and 'Content-Type' not in stripped and '//' not in stripped:
            # But 'type' can be valid in JS (e.g., type: 'submit')
            word = re.search(r'\b(interface|enum|namespace|declare|implements|readonly)\b', stripped)
            if word:
                issues.append((i, 'TS_KEYWORD', stripped[:100]))
    
    # 6. Orphaned type annotations: something : SomeType without being in object literal
    # This is tricky, just check obvious patterns
    
    # 7. Broken optional chaining from bad regex
    if re.search(r'\w\s+\.', stripped) and not re.search(r'(return|throw|new|typeof|void|delete|await)\s+\.', stripped):
        # word followed by space then dot - could be broken optional chain
        pass  # Too many false positives
    
    # 8. Function with type params still present: function foo<Type>
    if re.search(r'function\s+\w+\s*<', stripped):
        issues.append((i, 'TS_GENERIC_FUNC', stripped[:100]))
    
    # 9. "as any" or "as SomeType" still present
    if re.search(r'\bas\s+(any|string|number|boolean|unknown)\b', stripped):
        issues.append((i, 'TS_AS_CAST', stripped[:100]))
    
    # 10. Empty catch/if/else blocks that lost their content
    
    # 11. Check for lines that are just a type name (orphaned from removal)
    if re.match(r'^\s*(string|number|boolean|void|any)\s*$', stripped):
        issues.append((i, 'ORPHANED_TYPE', stripped[:100]))
    
    # 12. Check for broken JSON.stringify patterns
    if 'JSON.stringif' in stripped and 'JSON.stringify' not in stripped:
        issues.append((i, 'BROKEN_STRINGIFY', stripped[:100]))
    
    # 13. Missing function params entirely: function foo() where it should have params
    # Can't easily detect this without the original

    # 14. Check for (window). pattern - valid but unusual, should be window.
    if '(window).' in stripped:
        issues.append((i, 'WINDOW_PAREN', stripped[:100]))

if issues:
    print(f'Found {len(issues)} potential issues:\n')
    for ln, kind, txt in issues:
        print(f'  L{ln} [{kind}]: {txt}')
else:
    print('No obvious issues found!')

# Also check: does the file parse with proper counting?
with open('static/js/app.js', 'r', encoding='utf-8') as f:
    content = f.read()

# Count specific patterns
print(f'\n--- Stats ---')
print(f'Total lines: {len(lines)}')
print(f'Functions: {len(re.findall(r"function ", content))}')
print(f'Async functions: {len(re.findall(r"async function", content))}')
print(f'Arrow functions: {len(re.findall(r"=>", content))}')
print(f'Template literals: {content.count("`")} backticks')

# Check for unmatched function openings
func_defs = re.findall(r'(async\s+)?function\s+(\w+)', content)
print(f'\nDefined functions ({len(func_defs)}):')
for async_kw, name in func_defs:
    prefix = 'async ' if async_kw else ''
    print(f'  {prefix}{name}')
