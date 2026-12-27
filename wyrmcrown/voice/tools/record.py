"""Records every line in voice/lines.json that has no recording yet, and writes voice/index.json.

    python voice/tools/record.py MODEL_DIR [--jobs 4] [--only elsie,nan] [--limit 50] [--index]

MODEL_DIR holds kokoro-v1.0.onnx and voices-v1.0.bin (Kokoro-82M, Apache 2.0). Needs: pip install kokoro-onnx, and ffmpeg.
The voices are described in js/cast.js and nowhere else. A recording by a real actor wins: put NAME.mp3 where the file would
go and run --index. A file that is there is never touched again; to have one made again, delete it.
"""
import argparse, json, multiprocessing as mp, os, re, subprocess, sys
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")); OUT = os.path.join(ROOT, "voice")
SAY = [(r"\bSer\b", "Sir"), (r"\bSerjeant\b", "Sergeant"), (r"\bserjeant\b", "sergeant"), (r"\bYsolde\b", "Izolda"), (r"\bMorvagh\b", "Morva"), (r"\bOsyth('s)?\b", r"Ozith\1"), (r"\bHawise\b", "Haweez"), (r"\b[Ww]yrm", "worm"), (r"\bVarkesh\b", "Var-kesh"), (r"\bDunmarch\b", "Dun-march"), (r"\bEr\b", "Uh"), (r"\ber\b", "uh"), (r"\bHm+\b", "Hmm"), (r"\bHah\b", "Ha")]
FX = {"dragon": "asplit=3[a][b][c];[b]asetrate={r}*0.5,aresample=24000,atempo=2,volume=0.55[b2];[c]aecho=0.7:0.6:90|170:0.4|0.25,lowpass=2400,volume=0.5[c2];[a][b2][c2]amix=3:normalize=0,bass=g=5"}

def words(t):
    t = re.sub(r"\s*,?\s*~\s*(,)?", r"\1", t).strip(" ,")
    up = sum(c.isupper() for c in t) / max(1, sum(c.isalpha() for c in t))
    t = t.lower().capitalize() if up > 0.6 else re.sub(r"\b[A-Z]{2,}(?:'[A-Z]+)?\b", lambda m: m.group().lower(), t)
    for a, b in SAY: t = re.sub(a, b, t)
    t = re.sub(r"[—–]+", "... ", t).replace("’", "'"); t = re.sub(r"[,;:]$", ".", t.strip())
    return t if re.search(r"[.!?…]$", t) else t + "."

def start(d, cast):
    global K, V, NP
    import numpy as np, onnxruntime as rt; NP = np
    o = rt.SessionOptions(); o.intra_op_num_threads = 1; o.inter_op_num_threads = 1
    from kokoro_onnx import Kokoro
    K = Kokoro.from_session(rt.InferenceSession(os.path.join(d, "kokoro-v1.0.onnx"), o, providers=["CPUExecutionProvider"]), os.path.join(d, "voices-v1.0.bin")); V = cast

def one(line):
    k, v, m, t, _ = line; P = V["V"][v]; M = V["MOOD"].get(m) or V["MOOD"]["plain"]; f = os.path.join(OUT, k[:2], k + ".mp3")
    try:
        mix = dict(P["v"])
        if m == "hush" and v not in ("morvagh",): mix = {**{a: b * 0.7 for a, b in mix.items()}, "af_nicole": mix.get("af_nicole", 0) * 0.7 + 0.3} if v[0:2] in ("af", "bf") or P["p"] < 9 and any(a[1] == "f" for a in mix) else mix
        s = sum(mix.values()); style = sum(K.get_voice_style(a) * (b / s) for a, b in mix.items()); semi = P["p"] + M["p"]; r = 2 ** (semi / 12)
        a, sr = K.create(words(t), voice=style.astype(NP.float32), speed=max(0.5, min(2, P["s"] * M["s"] / r)), lang=V["TONGUE"][P["a"]]["e"])
        if len(a) < 1200: return k, 0, "empty"
        rate = int(sr * r); os.makedirs(os.path.dirname(f), exist_ok=True); fx = (FX[P["fx"]].replace("{r}", "24000") + ",") if P.get("fx") else ""
        loud = 0.9 * min(1.0, 0.72 * M["g"]); cmp = "acompressor=threshold=0.12:ratio=4:attack=4:release=90:makeup=2," if m in ("shout", "order") else "acompressor=threshold=0.2:ratio=2.5:attack=6:release=120:makeup=1.4,"
        flt = f"aresample=24000,highpass=f={60 if fx else 85},{fx}{cmp}alimiter=limit={loud:.2f}:level=0"
        p = subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(rate), "-ac", "1", "-i", "-", "-af", flt, "-ar", "24000", "-ac", "1", "-c:a", "libmp3lame", "-q:a", "6", "-map_metadata", "-1", f], input=(a * (0.8 / max(0.05, float(abs(a).max())))).astype("float32").tobytes(), capture_output=True)
        return (k, len(a) / rate, "") if p.returncode == 0 else (k, 0, p.stderr.decode()[:120])
    except Exception as e: return k, 0, repr(e)[:160]

def length(f): return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f], capture_output=True, text=True).stdout or 0)

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("model"); ap.add_argument("--jobs", type=int, default=4); ap.add_argument("--only", default=""); ap.add_argument("--limit", type=int, default=0); ap.add_argument("--index", action="store_true"); A = ap.parse_args()
    cast = json.loads(subprocess.run(["node", "-e", "const vm=require('vm'),fs=require('fs');vm.runInThisContext(fs.readFileSync('js/cast.js','utf8'));const C=WY.Cast;console.log(JSON.stringify({V:C.V,MOOD:C.MOOD,TONGUE:C.TONGUE}))"], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
    lines = json.load(open(os.path.join(OUT, "lines.json"))); fi = os.path.join(OUT, "index.json"); idx = json.load(open(fi)) if os.path.exists(fi) else {}; want = {l[0] for l in lines}; path = lambda k: os.path.join(OUT, k[:2], k + ".mp3")
    todo = [l for l in lines if not os.path.exists(path(l[0])) and (not A.only or l[1] in A.only.split(","))]; todo = todo[: A.limit] if A.limit else todo; bad = []
    if todo and not A.index:
        with mp.get_context("spawn").Pool(A.jobs, start, (A.model, cast)) as pool:
            for i, (k, d, e) in enumerate(pool.imap_unordered(one, todo, 4)):
                if e: bad.append((k, e))
                else: idx[k] = round(d * 10)
                if i % 50 == 49: print(i + 1, "of", len(todo), flush=True)
    for k in want:
        if os.path.exists(path(k)) and k not in idx: idx[k] = round(length(path(k)) * 10)
    idx = {k: idx[k] for k in sorted(idx) if k in want and os.path.exists(path(k))}; json.dump(idx, open(fi, "w"), separators=(",", ":"))
    print(len(idx), "recorded,", len(want) - len(idx), "missing,", round(sum(idx.values()) / 600), "minutes"); [print("BAD", *b) for b in bad[:20]]
