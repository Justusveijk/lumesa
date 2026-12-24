import subprocess as s, re, time, base64, io
from PIL import Image
def adb(*a): return s.run(["adb",*a],capture_output=True).stdout
for i in range(5):
    x=""
    for _ in range(3):
        adb("shell","uiautomator dump /sdcard/u.xml"); x=adb("exec-out","cat","/sdcard/u.xml").decode()
        if "<node" in x: break
        time.sleep(3)
    print(f"SCREEN {i} PID {adb('shell','pidof app.numinalabs.lumesa').decode().strip() or 'NOT RUNNING'}")
    print("TEXT", re.findall(r'(?:text|content-desc)="([^"]+)"',x)[:60])
    im=Image.open(io.BytesIO(adb("exec-out","screencap","-p"))).convert("RGB"); im.thumbnail((540,1200))
    b=io.BytesIO(); im.save(b,"JPEG",quality=60); d=base64.b64encode(b.getvalue()).decode()
    for k in range(0,len(d),4000): print(f"IMG{i} {d[k:k+4000]}")
    n=[m for m in re.findall(r"<node[^>]*>",x) if 'clickable="true"' in m and 'package="app.numinalabs.lumesa"' in m or 'permissioncontroller' in m and 'clickable="true"' in m]
    if not n: print("nothing to tap"); break
    big=max(n,key=lambda m:(lambda a:(a[2]-a[0])*min(a[3]-a[1],200))(list(map(int,re.findall(r"\d+",re.search(r'bounds="([^"]+)"',m)[1])))))
    a=list(map(int,re.findall(r"\d+",re.search(r'bounds="([^"]+)"',big)[1])))
    print("TAP",a,re.findall(r'(?:text|content-desc)="([^"]+)"',big))
    adb("shell",f"input tap {(a[0]+a[2])//2} {(a[1]+a[3])//2}"); time.sleep(6)
