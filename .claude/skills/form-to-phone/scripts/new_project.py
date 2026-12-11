#!/usr/bin/env python3
"""Start a project for another organization's forms from this one.

    python3 -I new_project.py <this project> <new folder> --name "<name shown on the list page>" [--package <npm name>]

It copies the engine, the screens, the tests, the tooling and this skill, and leaves behind what
belongs to the forms of the project it was copied from: their definitions, their original
documents, their own tests, the screenshots and the hand-off notes. The invented example form stays,
so the new project type-checks and passes its tests before the first real form is added.

Use it when the form belongs to a different organization than the forms already here (its own
address, its own name on the page, its own recipients). Another form of the same organization is
simply added to the same project.

Standard library only.
"""
import json
import re
import shutil
import sys
from pathlib import Path

SKIP_DIRS = {'node_modules', 'dist', '.git', '.vercel', 'test-results', 'playwright-report', 'samples', '__pycache__'}
LEFT_BEHIND = ['docs/article', 'docs/screens', 'docs/handoff-prompt.md']
KEPT_FORM = 'example'

def without_forms(registry: str, forms) -> str:
    """The registry with the lines of the given forms taken out: their imports, and their entries in FORMS.
    The file is edited, not replaced, so whatever the registry has grown since stays in step."""
    names = set()
    kept = []
    for line in registry.split('\n'):
        imported = re.match(r"import \{([^}]*)\} from '\./([\w-]+)/", line)
        if imported and imported.group(2) in forms:
            names.update(name.strip() for name in imported.group(1).split(',') if name.strip())
            continue
        kept.append(line)
    return '\n'.join(line for line in kept if not (line.strip().startswith('{') and any(re.search(rf'\b{re.escape(name)}\b', line) for name in names)))


def ts_string(text: str) -> str:
    """The text as a TypeScript string in single quotes, the way site.ts is written. Hebrew names often hold a
    quote mark or an apostrophe (מתנ"ס, ג'ון): the first must stay what it is, the second must be escaped."""
    return "'" + text.replace('\\', '\\\\').replace("'", "\\'") + "'"


def option(name):
    return sys.argv[sys.argv.index(name) + 1] if name in sys.argv else None


def main():
    name, package = option('--name'), option('--package')
    taken = {value for value in (name, package) if value}
    args = [arg for arg in sys.argv[1:] if not arg.startswith('--') and arg not in taken]
    if len(args) != 2 or not name:
        sys.exit(__doc__)
    source, target = Path(args[0]).resolve(), Path(args[1]).resolve()
    if not (source / 'src' / 'engine' / 'types.ts').is_file():
        sys.exit(f'{source} is not a form-to-phone project (src/engine/types.ts is missing).')
    if target.exists() and any(target.iterdir()):
        sys.exit(f'{target} exists and is not empty. Choose a new folder.')
    if source in target.parents:
        sys.exit('The new folder must be outside the project it is copied from.')
    package = package or re.sub(r'[^a-z0-9]+', '-', target.name.lower()).strip('-') or 'forms'

    shutil.copytree(source, target, dirs_exist_ok=True,
                    ignore=lambda folder, names: [item for item in names if item in SKIP_DIRS])

    forms = sorted(folder.name for folder in (target / 'src' / 'forms').iterdir() if folder.is_dir() and folder.name != KEPT_FORM)
    removed = []
    for form in forms:
        for path in (f'src/forms/{form}', f'public/forms/{form}', f'docs/source/{form}', f'e2e/{form}.spec.ts'):
            removed.append(path)
    for path in removed + LEFT_BEHIND:
        full = target / path
        if full.is_dir():
            shutil.rmtree(full)
        elif full.is_file():
            full.unlink()

    registry = target / 'src' / 'forms' / 'registry.ts'
    registry.write_text(without_forms(registry.read_text(encoding='utf-8'), forms), encoding='utf-8')

    site = target / 'src' / 'site.ts'
    site.write_text(re.sub(r"name: '(?:[^'\\]|\\.)*'", lambda _: f'name: {ts_string(name)}', site.read_text(encoding='utf-8'), count=1), encoding='utf-8')

    for manifest in ('package.json', 'package-lock.json'):
        path = target / manifest
        if not path.is_file():
            continue
        data = json.loads(path.read_text(encoding='utf-8'))
        data['name'] = package
        if isinstance(data.get('packages', {}).get(''), dict):
            data['packages']['']['name'] = package
        path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')

    template = target / '.claude' / 'skills' / 'form-to-phone' / 'assets' / 'README.template.md'
    if template.is_file():
        (target / 'README.md').write_text(template.read_text(encoding='utf-8').replace('{name}', name).replace('{package}', package), encoding='utf-8')

    # Whatever still names a form that was left behind needs a person's eye.
    mentions = []
    for path in target.rglob('*'):
        if path.is_file() and path.suffix in {'.ts', '.tsx', '.md', '.json', '.html', '.css'} and '.claude' not in path.parts:
            text = path.read_text(encoding='utf-8', errors='ignore')
            mentions += [f'  {path.relative_to(target)} mentions "{form}"' for form in forms if form in text]

    print(f'Created {target}')
    print(f'  name on the page: {name}   npm name: {package}')
    print(f'  left behind: {", ".join(forms) if forms else "no forms"} (definitions, originals, their tests), the article and the hand-off notes')
    if mentions:
        print('Still mentioning a form that was left behind; read and fix:')
        print('\n'.join(sorted(set(mentions))))
    print('\nNext, in the new folder:')
    print('  git init && npm ci')
    print('  npm run typecheck && npm test          # the example form keeps both green')
    print('  npx playwright install chromium        # once on this machine')
    print('  npm run test:e2e')
    print('Then add the form: SKILL.md, from "1. Read the document".')


if __name__ == '__main__':
    # On Windows, output that is captured or piped is written in the machine's code page, not UTF-8: a Hebrew
    # name comes out garbled, and on a machine with no Hebrew code page the script stops when it prints it.
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding='utf-8')
        except AttributeError:
            pass
    main()
