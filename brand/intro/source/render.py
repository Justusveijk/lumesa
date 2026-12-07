import sys, asyncio, base64, subprocess, os, io, math
from PIL import Image
from playwright.async_api import async_playwright
theme, out = sys.argv[1], sys.argv[2]
W, H, FPS = 1080, 1920, 30
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':W,'height':H})
        await pg.goto(f'http://127.0.0.1:8777/scene.html?theme={theme}&w={W}&h={H}')
        await pg.wait_for_function('window.ready === true', timeout=60000)
        dur = await pg.evaluate('window.DURATION'); n = round(dur*FPS)
        tmp = out.replace('.mp4', '.part.mp4')
        ff = subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate',str(FPS),'-c:v','png','-i','-',
            '-vf','noise=alls=3:allf=t,format=yuv420p','-c:v','libx264','-crf','18','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',tmp], stdin=subprocess.PIPE)
        t4 = await pg.evaluate('window.T4')
        end = Image.open(f'/home/claude/intro/end-{theme}.png').convert('RGB')
        a0, a1 = t4 - 0.55, t4 + 0.05          # the last half second blends into the exact icon colours
        for i in range(n):
            t = i / FPS
            d = await pg.evaluate(f"(window.renderAt({t}), document.querySelector('canvas').toDataURL('image/png'))")
            png = base64.b64decode(d.split(',')[1])
            if t > a0:
                k = min(1, (t - a0) / (a1 - a0)); k = -(math.cos(math.pi * k) - 1) / 2
                fr = Image.blend(Image.open(io.BytesIO(png)).convert('RGB'), end, k)
                buf = io.BytesIO(); fr.save(buf, 'PNG', compress_level=1); png = buf.getvalue()
            ff.stdin.write(png)
        ff.stdin.close(); rc = ff.wait(); await b.close()
        if rc == 0: os.replace(tmp, out); print('ok', out, n, 'frames')
asyncio.run(main())
