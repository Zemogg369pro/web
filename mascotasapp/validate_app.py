"""End-to-end validation of the app.js file.
Tests:
1. Syntax check via acorn-like bracket validation
2. All key functions are defined
3. All event bindings in DOMContentLoaded
4. All window exports
5. No TS artifacts
6. HTML element IDs referenced in JS exist in HTML
"""
import re

# Read files
with open('static/js/app.js', 'r', encoding='utf-8') as f:
    js = f.read()
with open('templates/index.html', 'r', encoding='utf-8') as f:
    html = f.read()

errors: list[str] = []
warnings: list[str] = []

# 1. Balance check
b = js.count('{') - js.count('}')
p = js.count('(') - js.count(')')
s = js.count('[') - js.count(']')
if b != 0: errors.append(f'Brace imbalance: {b}')
if p != 0: errors.append(f'Paren imbalance: {p}')
if s != 0: errors.append(f'Bracket imbalance: {s}')

# 2. Key functions must be defined
required_functions = [
    'handleLogin', 'handleRegister', 'handleLogout',
    'showLoginForm', 'showRegisterForm', 'showDashboard', 'showTab',
    'showError', 'showNotification',
    'loadPets', 'savePet', 'editPet', 'deletePet', 'showAddPetModal', 'showPetDetails',
    'loadAppointments', 'saveAppointment', 'cancelAppointment', 'showAddAppointmentModal',
    'loadProducts', 'saveProduct', 'editProduct', 'deleteProduct', 'showAddProductModal',
    'loadServices', 'saveService', 'editService', 'deleteService', 'showAddServiceModal',
    'addToCart', 'removeFromCart', 'updateCartQuantity', 'checkout',
    'closeModal'
]
for func in required_functions:
    if f'function {func}' not in js:
        errors.append(f'Missing function: {func}')

# 3. Event bindings for key buttons
required_bindings = [
    "getElementById('btn-login')",
    "getElementById('btn-register')",
    "getElementById('btn-show-register')",
    "getElementById('btn-show-login')",
    "getElementById('btn-logout')",
]
for binding in required_bindings:
    if binding not in js:
        errors.append(f'Missing binding: {binding}')

# 4. Window exports
required_exports = [
    'window.handleLogin', 'window.handleRegister', 'window.handleLogout',
    'window.showTab', 'window.addToCart', 'window.closeModal',
    'window.loadPets', 'window.loadAppointments', 'window.loadProducts', 'window.loadServices',
]
for export in required_exports:
    if export not in js:
        errors.append(f'Missing window export: {export}')

# 5. No TS artifacts
ts_patterns = [
    (r'\binterface\s+\w+\s*\{', 'TS interface'),
    (r'\bas\s+any\b', 'as any cast'),
    (r':\s*string\b(?!\s*[=,\)\}\]])', 'TS string type'),
    (r':\s*number\b(?!\s*[=,\)\}\]])', 'TS number type'),
    (r':\s*boolean\b(?!\s*[=,\)\}\]])', 'TS boolean type'),
]
for pattern, desc in ts_patterns:
    matches = re.findall(pattern, js)
    if matches:
        warnings.append(f'Possible TS artifact ({desc}): {len(matches)} occurrences')

# 6. HTML IDs referenced in JS should exist in HTML
js_ids = re.findall(r"getElementById\('([^']+)'\)", js)
unique_js_ids = set(js_ids)
for eid in sorted(unique_js_ids):
    if f'id="{eid}"' not in html and f"id='{eid}'" not in html:
        # Check if it's a dynamic ID
        if not any(c in eid for c in ['$', '`', '{']):
            warnings.append(f'ID "{eid}" used in JS but not found in HTML (may be dynamic)')

# 7. Check for (window). pattern  
if '(window).' in js:
    warnings.append('Found (window). pattern - should be window.')

# Report
print('=== APP.JS VALIDATION REPORT ===\n')
if errors:
    print(f'ERRORS ({len(errors)}):')
    for e in errors:
        print(f'  ❌ {e}')
else:
    print('✅ No errors found!')

if warnings:
    print(f'\nWARNINGS ({len(warnings)}):')
    for w in warnings:
        print(f'  ⚠️  {w}')
else:
    print('✅ No warnings!')

print(f'\n--- Summary ---')
print(f'JS file: {len(js.splitlines())} lines, {len(js)} chars')
print(f'Functions defined: {len(re.findall(r"function ", js))}')
print(f'API_URL: {"found" if "API_URL" in js else "MISSING"}')
print(f'DOMContentLoaded: {"found" if "DOMContentLoaded" in js else "MISSING"}')
