import re

def compile_ts(input_path: str, output_path: str) -> None:
    print(f"Compiling {input_path} to {output_path}...")
    with open(input_path, 'r', encoding='utf-8') as f:
        content = f.read()

    # === STEP 1: Split content into code vs template-literal segments ===
    # We process ONLY code segments, leaving template literals untouched.
    segments: list[tuple[str, str]] = []
    in_template = False
    depth = 0
    i = 0
    current: list[str] = []

    while i < len(content):
        ch = content[i]

        if not in_template:
            if ch == '`':
                segments.append(('code', ''.join(current)))
                current = ['`']
                in_template = True
                depth = 0
                i += 1
            else:
                current.append(ch)
                i += 1
        else:
            if ch == '\\':
                current.append(ch)
                if i + 1 < len(content):
                    current.append(content[i + 1])
                    i += 2
                else:
                    i += 1
            elif ch == '`' and depth == 0:
                current.append('`')
                segments.append(('template', ''.join(current)))
                current = []
                in_template = False
                i += 1
            elif ch == '$' and i + 1 < len(content) and content[i + 1] == '{':
                current.append('${')
                depth += 1
                i += 2
            elif ch == '{' and depth > 0:
                current.append('{')
                depth += 1
                i += 1
            elif ch == '}' and depth > 0:
                current.append('}')
                depth -= 1
                i += 1
            else:
                current.append(ch)
                i += 1

    if current:
        segments.append(('code' if not in_template else 'template', ''.join(current)))

    # === STEP 2: Process only code segments ===
    known_types = [
        'string', 'number', 'boolean', 'any', 'void',
        'User', 'Client', 'Pet', 'Product', 'Service', 'Appointment', 'CartItem',
        'HTMLElement', 'HTMLInputElement', 'HTMLSelectElement', 'HTMLTextAreaElement',
        'Response', 'Event'
    ]
    type_atom = r'(?:' + '|'.join(known_types) + r')(?:\[\])?'
    union_type = type_atom + r'(?:\s*\|\s*' + type_atom + r')*'

    processed: list[str] = []
    for seg_type, seg_content in segments:
        if seg_type == 'template':
            processed.append(seg_content)
            continue

        code = seg_content

        # 1. Remove interface blocks
        code = re.sub(r'interface\s+\w+\s*\{[^}]*\}', '', code)

        # 2. Remove 'as any' and 'as SomeType' assertions
        # Handle (window as any).prop -> window.prop
        code = re.sub(r'\((\w+)\s+as\s+any\)', r'\1', code)
        code = re.sub(r'\s+as\s+any', '', code)
        code = re.sub(r'\s+as\s+[A-Z]\w*(?:\[\])?', '', code)

        # 3. Remove function return types: ): ReturnType { or ): Type<Generic> {
        code = re.sub(r'\)\s*:\s*[A-Z]\w*(?:<[^>]*>)?\s*\{', ') {', code)
        code = re.sub(r'\)\s*:\s*(?:string|number|boolean|void)\s*\{', ') {', code)

        # 3b. Remove catch (e: any) / catch (error: any) type annotations
        code = re.sub(r'catch\s*\((\w+)\s*:\s*\w+\)', r'catch (\1)', code)

        # 4. Specific complex inline type annotations
        code = re.sub(r"tipo\s*:\s*'producto'\s*\|\s*'servicio'", 'tipo', code)

        # 5. Remove ": Type" annotations on variables/params
        code = re.sub(r':\s*' + union_type, '', code)
        # Also strip "| null" and "| undefined" ONLY when they follow other type tokens
        # (to avoid breaking ternary ? val : null expressions)
        code = re.sub(r'(?<=[a-zA-Z\[\]])\s*\|\s*(?:null|undefined)(?=\s*[,;)\s=])', '', code)

        # 6. Handle optional properties "prop?: Type" -> "prop"
        code = re.sub(r'(\w)\?\s*:\s*' + union_type, r'\1', code)
        code = re.sub(r'(\w)\?\s*:', r'\1:', code)

        # 7. Remove TypeScript generics ONLY for known type names
        for t in known_types:
            code = code.replace(f'<{t}>', '')
            code = code.replace(f'<{t}[]>', '')

        processed.append(code)

    output = ''.join(processed)

    with open(output_path, 'w', encoding='utf-8') as f:
        f.write(output)
    print("Compilation complete.")

if __name__ == '__main__':
    compile_ts('src/scripts/app.ts', 'static/js/app.js')
