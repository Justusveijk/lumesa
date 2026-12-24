import subprocess as s, time, base64, io
from PIL import Image
def adb(*a): return s.run(["adb",*a],capture_output=True).stdout
def shot(i,name):
    print(f"SCREEN {i} {name} PID {adb('shell','pidof app.numinalabs.lumesa').decode().strip() or 'NOT RUNNING'}")
    im=Image.open(io.BytesIO(adb("exec-out","screencap","-p"))).convert("RGB"); im.thumbnail((360,800))
    b=io.BytesIO(); im.save(b,"JPEG",quality=60); d=base64.b64encode(b.getvalue()).decode()
    for k in range(0,len(d),4000): print(f"IMG{i} {d[k:k+4000]}")
adb("shell","input tap 540 2180"); time.sleep(8); shot(0,"after skip")
for i,p in enumerate(["email","scan","you","settings","to-try","how","friends"],1):
    adb("shell",f"am start -a android.intent.action.VIEW -d lumesa:///{p} app.numinalabs.lumesa"); time.sleep(6); shot(i,p)
