"""Render the reel to MP4: step the GSAP timeline frame by frame in headless Chromium and pipe to ffmpeg.

    python branding/reel/music.py                      # first: out/music.wav
    python branding/reel/render.py                     # out/job-goblin-reel.mp4 (1920x1080, 60 fps)
    python branding/reel/render.py --stills 4.1,12.2   # PNG stills at those times, for review

Run from the repo's virtualenv (it uses the Playwright Chromium the app already installs).
"""
from __future__ import annotations

import argparse
import asyncio
import base64
import functools
import http.server
import pathlib
import subprocess
import threading

from playwright.async_api import async_playwright

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[1]
OUT = HERE / "out"


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve() -> int:
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd.server_address[1]


async def main(stills: list[float] | None, fps_override: int | None) -> None:
    port = serve()
    OUT.mkdir(exist_ok=True)
    async with async_playwright() as p:
        browser = await p.chromium.launch(args=["--force-color-profile=srgb", "--disable-lcd-text"])
        page = await browser.new_page(viewport={"width": 1920, "height": 1080}, device_scale_factor=1)
        errors: list[str] = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.on("console", lambda m: m.type == "error" and errors.append(m.text))
        await page.goto(f"http://127.0.0.1:{port}/branding/reel/index.html?render=1")
        await page.wait_for_function("window.READY === true", timeout=30000)
        if errors:
            raise SystemExit("page errors:\n" + "\n".join(errors))
        fps = fps_override or await page.evaluate("window.FPS")
        duration = await page.evaluate("window.DURATION")
        total = round(duration * fps)
        cdp = await page.context.new_cdp_session(page)

        async def grab(fmt: str) -> bytes:
            shot = await cdp.send("Page.captureScreenshot", {"format": fmt, "quality": 95} if fmt == "jpeg" else {"format": fmt})
            return base64.b64decode(shot["data"])

        if stills:
            targets = sorted(stills)
            f = 0
            for t in targets:
                goal = round(t * fps)
                while f <= goal:
                    await page.evaluate(f"window.seek({f / fps})")
                    f += 1
                (OUT / "stills").mkdir(exist_ok=True)
                (OUT / "stills" / f"t{t:05.2f}.png").write_bytes(await grab("png"))
            print("stills written to", OUT / "stills")
        else:
            music = OUT / "music.wav"
            dest = OUT / "job-goblin-reel.mp4"
            ff = subprocess.Popen(
                ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
                 "-f", "image2pipe", "-framerate", str(fps), "-c:v", "mjpeg", "-i", "-",
                 "-i", str(music),
                 "-map", "0:v", "-map", "1:a",
                 "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p",
                 "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
                 "-c:a", "aac", "-b:a", "256k", "-t", str(duration), "-movflags", "+faststart", str(dest)],
                stdin=subprocess.PIPE)
            for f in range(total):
                await page.evaluate(f"window.seek({f / fps})")
                ff.stdin.write(await grab("jpeg"))
                if f % (fps * 2) == 0:
                    print(f"frame {f}/{total}", flush=True)
            ff.stdin.close()
            if ff.wait():
                raise SystemExit("ffmpeg failed")
            print("wrote", dest)
        if errors:
            print("page errors during render:\n" + "\n".join(errors))
        await browser.close()


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--stills", help="comma-separated times in seconds")
    ap.add_argument("--fps", type=int, help="override fps (e.g. 30 for a quick draft)")
    a = ap.parse_args()
    asyncio.run(main([float(x) for x in a.stills.split(",")] if a.stills else None, a.fps))
