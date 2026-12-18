"""Open Gambit Tower in headless Chrome at several window sizes and report what a player would see.

For each language and size it saves a screenshot and reports whether the page scrolls,
plus any script errors, console errors and files that failed to load. The game is opened
straight from index.html (file://), the way players run it offline, so no server is needed.

Run it from anywhere with:
    uv run --no-project --with playwright python check_layout.py --out <dir>

Examples:
    check_layout.py --out shots                              # main menu, default sizes, en + uk
    check_layout.py --out shots --sizes 1366x768,390x844 --lang uk
    check_layout.py --out shots --click "#home-friend" --wait 800
    check_layout.py --out shots --save old-save.json --reduced-motion

--save loads a full save object (the JSON stored under gambit-tower-v1) before the page opens.
The game rejects a partial save and starts clean, so pass a whole one: copy it from
localStorage in a browser where the state already exists.
"""

import argparse
import json
import sys
from pathlib import Path

from playwright.sync_api import Error, sync_playwright

DEFAULT_SIZES = '2560x1440,1366x768,1264x500,1024x768,768x1024,414x896,390x844,360x740'
STORAGE_KEY = 'gambit-tower-v1'


def parse_sizes(text):
    sizes = []
    for item in text.split(','):
        width, height = item.lower().strip().split('x')
        sizes.append((int(width), int(height)))
    return sizes


def launch(playwright):
    # The installed Chrome avoids a browser download; fall back to Playwright's own Chromium.
    try:
        return playwright.chromium.launch(channel='chrome')
    except Error:
        return playwright.chromium.launch()


def switch_language(page, code):
    page.click('#home-settings')
    page.select_option('#language', code)
    page.keyboard.press('Escape')
    # Closing the dialog leaves a focus ring on the gear, which the other languages do not have.
    page.evaluate('document.activeElement?.blur()')
    page.wait_for_timeout(150)


def measure(page):
    return page.evaluate("""() => {
        const root = document.documentElement;
        return {
            lang: root.lang,
            width: innerWidth, height: innerHeight,
            scrollWidth: root.scrollWidth, scrollHeight: root.scrollHeight,
        };
    }""")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--root', type=Path, default=Path(__file__).resolve().parents[4],
                        help='Game folder with index.html (default: the repository this skill lives in)')
    parser.add_argument('--out', type=Path, required=True, help='Folder for the screenshots')
    parser.add_argument('--sizes', default=DEFAULT_SIZES, help='Comma-separated WIDTHxHEIGHT list')
    parser.add_argument('--lang', default='en,uk', help='Comma-separated language codes')
    parser.add_argument('--click', action='append', default=[],
                        help='CSS selector to click after load, in order; repeat for several steps')
    parser.add_argument('--wait', type=int, default=600, help='Milliseconds to wait after load and after each click')
    parser.add_argument('--save', type=Path, help='JSON file with a full save to load before the page opens')
    parser.add_argument('--reduced-motion', action='store_true', help='Emulate prefers-reduced-motion: reduce')
    args = parser.parse_args()

    index = (args.root / 'index.html').resolve()
    if not index.is_file():
        sys.exit(f'No index.html in {args.root}')
    args.out.mkdir(parents=True, exist_ok=True)
    seed = json.dumps(json.loads(args.save.read_text(encoding='utf-8'))) if args.save else None

    problems = 0
    with sync_playwright() as playwright:
        browser = launch(playwright)
        for code in [c.strip() for c in args.lang.split(',') if c.strip()]:
            for width, height in parse_sizes(args.sizes):
                context = browser.new_context(viewport={'width': width, 'height': height},
                                              reduced_motion='reduce' if args.reduced_motion else 'no-preference')
                if seed:
                    context.add_init_script(
                        f'try {{ localStorage.setItem({json.dumps(STORAGE_KEY)}, {json.dumps(seed)}); }} catch {{}}')
                page = context.new_page()
                errors = []
                page.on('pageerror', lambda exc, errors=errors: errors.append(f'script error: {exc}'))
                page.on('console', lambda msg, errors=errors: msg.type == 'error' and errors.append(f'console: {msg.text}'))
                page.on('requestfailed', lambda req, errors=errors: errors.append(f'failed to load: {req.url}'))

                page.goto(index.as_uri())
                page.wait_for_timeout(args.wait)
                try:
                    if page.evaluate('document.documentElement.lang') != code:
                        switch_language(page, code)
                    for selector in args.click:
                        page.click(selector, timeout=5000)
                        page.wait_for_timeout(args.wait)
                except Error as exc:
                    errors.append(f'step failed: {exc.message.splitlines()[0]}')

                m = measure(page)
                shot = args.out / f'{code}-{width}x{height}.png'
                page.screenshot(path=str(shot))
                scroll = []
                if m['scrollHeight'] > m['height']:
                    scroll.append(f"vertical +{m['scrollHeight'] - m['height']}px")
                if m['scrollWidth'] > m['width']:
                    scroll.append(f"horizontal +{m['scrollWidth'] - m['width']}px")
                lang_note = '' if m['lang'] == code else f" (page language is {m['lang']})"
                status = 'OK' if not scroll and not errors and not lang_note else 'CHECK'
                problems += status != 'OK'
                print(f"{status:5} {code} {width}x{height}{lang_note}  scroll: {', '.join(scroll) or 'none'}  {shot}")
                for line in errors:
                    print(f'      {line}')
                context.close()
        browser.close()
    print(f'{problems} view(s) to check' if problems else 'All views fit without errors')


if __name__ == '__main__':
    main()
