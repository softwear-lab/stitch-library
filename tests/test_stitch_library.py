#!/usr/bin/env python3
"""
End-to-end Playwright smoke test suite for softwear-lab/stitch-library.
Verifies swatch grid rendering, category filtering, search, detail modal + visual tabs,
deep-link query params (?stitch=...), EN/PL + theme toggles, embedded mode, and
postMessage origin filtering.
"""

import http.server
import socketserver
import sys
import threading
from pathlib import Path
from playwright.sync_api import sync_playwright

APP_ROOT = Path(__file__).resolve().parent.parent


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(APP_ROOT), **kwargs)

    def log_message(self, format, *args):
        pass


def run_suite() -> int:
    httpd = socketserver.TCPServer(("127.0.0.1", 0), QuietHandler)
    port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()

    failures = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page(viewport={"width": 1280, "height": 840})
            page_errors = []
            page.on("pageerror", lambda err: page_errors.append(str(err)))

            page.goto(f"http://127.0.0.1:{port}/index.html", wait_until="domcontentloaded")
            page.wait_for_selector(".stitch-card", timeout=5000)

            # 1. All 14 stitches render in grid
            card_count = page.locator(".stitch-card").count()
            assert card_count == 14, f"Expected 14 stitch cards, got {card_count}"
            assert page.inner_text("#stitch-count-badge").strip() == "14"
            print(f"[PASS] Stitch grid rendered ({card_count} stitches)")

            # 2. Category filter pills reduce list cleanly
            page.click(".filter-pill[data-filter='double-bed']")
            double_count = page.locator(".stitch-card").count()
            assert 0 < double_count < 14, f"Expected subset for double-bed filter, got {double_count}"
            page.click(".filter-pill[data-filter='electronic']")
            chart_count = page.locator(".stitch-card").count()
            assert 0 < chart_count < 14, f"Expected subset for 1-bit charts filter, got {chart_count}"
            page.click(".filter-pill[data-filter='all']")
            assert page.locator(".stitch-card").count() == 14
            print(f"[PASS] Category filters verified (double-bed={double_count}, 1-bit={chart_count})")

            # 3. Search & empty state reset
            page.fill("#stitch-search", "waffle")
            assert page.locator(".stitch-card").count() == 1
            page.fill("#stitch-search", "nonexistent-xyz-stitch")
            assert page.is_visible("#empty-state")
            page.click("#btn-reset-filters")
            assert page.locator(".stitch-card").count() == 14
            print("[PASS] Live search, empty state & reset verified")

            # 4. Detail modal, visual tabs & keyboard navigation
            page.click(".stitch-card[data-stitch-id='waffle-stitch']")
            assert page.locator("#stitch-modal").evaluate("el => el.open"), "Modal should open"
            assert "waffle" in page.inner_text("#modal-stitch-title").lower()
            assert page.locator("#modal-guide-content").inner_text().strip() != ""
            assert page.locator("#visual-tabs .visual-tab").count() >= 2
            page.click("#btn-close-modal")
            assert not page.locator("#stitch-modal").evaluate("el => el.open"), "Modal should close"
            print("[PASS] Stitch detail modal, visual tabs & knitting guide verified")

            # 5. EN / PL language toggle & theme toggle
            page.click("#lang-toggle-btn")
            assert page.inner_text("#lang-toggle-btn").strip() == "PL"
            assert page.evaluate("() => document.documentElement.lang") == "pl"
            page.click("#lang-toggle-btn")
            assert page.inner_text("#lang-toggle-btn").strip() == "EN"

            init_theme = page.evaluate("() => document.documentElement.getAttribute('data-theme')")
            page.click("#theme-toggle-btn")
            new_theme = page.evaluate("() => document.documentElement.getAttribute('data-theme')")
            assert new_theme != init_theme
            print(f"[PASS] EN/PL toggle & theme toggle ({init_theme} -> {new_theme})")

            # 6. Deep link (?stitch=waffle-stitch) + embedded mode (?embed=1)
            page.goto(f"http://127.0.0.1:{port}/index.html?embed=1&stitch=waffle-stitch", wait_until="domcontentloaded")
            page.wait_for_selector("#stitch-modal[open]", timeout=5000)
            assert page.evaluate("() => document.documentElement.getAttribute('data-embed')") == "true"
            assert "waffle" in page.inner_text("#modal-stitch-title").lower()
            print("[PASS] Deep link (?stitch=waffle-stitch) & embedded mode (?embed=1)")

            # 7. Untrusted postMessage origin is ignored; trusted origin syncs
            cur_theme = page.evaluate("() => document.documentElement.getAttribute('data-theme')")
            other_theme = "light" if cur_theme == "dark" else "dark"
            page.evaluate(
                """(t) => window.dispatchEvent(new MessageEvent('message', {
                    origin: 'https://evil.example',
                    data: { type: 'theme-change', theme: t }
                }))""",
                other_theme,
            )
            assert page.evaluate("() => document.documentElement.getAttribute('data-theme')") == cur_theme, \
                "Untrusted postMessage origin must not change theme"
            page.evaluate(
                """(t) => window.dispatchEvent(new MessageEvent('message', {
                    origin: window.location.origin,
                    data: { type: 'theme-change', theme: t }
                }))""",
                other_theme,
            )
            assert page.evaluate("() => document.documentElement.getAttribute('data-theme')") == other_theme, \
                "Trusted postMessage origin should sync theme"
            print("[PASS] postMessage origin validation verified")

            if page_errors:
                failures.append(f"Uncaught page errors: {page_errors}")

            browser.close()
    finally:
        httpd.shutdown()

    if failures:
        print("\nFAILURES:")
        for f in failures:
            print("  -", f)
        return 1
    print("\nALL STITCH LIBRARY SMOKE TESTS PASSED!")
    return 0


if __name__ == "__main__":
    sys.exit(run_suite())
