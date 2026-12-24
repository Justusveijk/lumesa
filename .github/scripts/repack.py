# The emulator is an Intel phone that translates ARM code. React Native's loader then looks in
# lib/x86_64, so list the same ARM libraries there too. Everything else in the file is unchanged.
import sys, zipfile
a, b = sys.argv[1:]
with zipfile.ZipFile(a) as i, zipfile.ZipFile(b, "w") as o:
    for f in i.infolist():
        if f.filename.startswith("META-INF/") and f.filename.endswith((".SF", ".RSA", ".MF")): continue
        d = i.read(f); o.writestr(f, d, f.compress_type)
        if f.filename.startswith("lib/arm64-v8a/"):
            o.writestr(f.filename.replace("arm64-v8a", "x86_64"), d, zipfile.ZIP_STORED)
