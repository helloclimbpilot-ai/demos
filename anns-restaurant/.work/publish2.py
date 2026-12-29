#!/usr/bin/env python3
import base64, json, subprocess, os, sys
os.chdir(os.path.expanduser("~/workspace/round7-staging/anns-restaurant"))
REPO="helloclimbpilot-ai/demos"; SLUG="anns-restaurant"
def gh(*args, inp=None):
    return subprocess.run(["gh","api"]+list(args), input=inp, capture_output=True, text=True)
def put(file):
    path=f"demos/{SLUG}/{file}"
    sha=None
    r=gh(f"repos/{REPO}/contents/{path}", "--jq", ".sha")
    if r.returncode==0 and r.stdout.strip() and r.stdout.strip()!="null":
        sha=r.stdout.strip()
    body={"message":f"Round 7 Wave 3: {SLUG} {file}", "content":base64.b64encode(open(file,'rb').read()).decode()}
    if sha: body["sha"]=sha
    jf=f".work/body.json"
    open(jf,'w').write(json.dumps(body))
    r=gh(f"repos/{REPO}/contents/{path}", "-X", "PUT", "--input", jf)
    print(("PUT(update) " if sha else "PUT ")+file if r.returncode==0 else f"FAIL {file}: {r.stderr.strip()[:200]}")
    return r.returncode==0
files=["style.css","tiktok-anns.mp4","tiktok-anns-poster.jpg"]
imgdir="assets/img"
have={"interior-counter-collage.jpg","logo.png","omelette-toast.jpg","wall-tradition-sign.jpg"}
for f in sorted(os.listdir(imgdir)):
    if f not in have: files.append(f"{imgdir}/{f}")
ok=True
for f in files:
    if not put(f): ok=False
print("DONE", ok)
