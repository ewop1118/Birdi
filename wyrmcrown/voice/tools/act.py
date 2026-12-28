"""Records the lines with Pocket TTS, which copies the sound of a real person from a few seconds of their speech.

    python voice/tools/act.py POCKET_DIR LISTEN_DIR REFS_DIR [--jobs 4] [--only elsie,nan] [--limit 50] [--slice 0/4] [--out DIR] [--redo]

POCKET_DIR: sherpa-onnx-pocket-tts-int8. LISTEN_DIR: sherpa-onnx-moonshine-base-en-int8, which writes down what it hears.
REFS_DIR: one wav for each name in voice/tools/refs.json. Needs: pip install sherpa-onnx soundfile numpy, and ffmpeg.
Nobody trusts a take: each one is listened to, and said again if the words are not the words. The best of them is kept,
and what was heard is written to act-report.json.
TRIES=30 SEED=5000 in front tries harder, for the few that would not come right. Afterwards: python voice/tools/record.py x --index
"""
import argparse, difflib, json, os, re, subprocess, sys, time
import multiprocessing as mp
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from record import ROOT, OUT, FX, words
# how loud, and how much is left to chance: a frightened person is less even than a bored one
HEAT = {"plain": .7, "dry": .6, "tired": .55, "cold": .5, "hush": .6, "order": .75, "warm": .75, "sad": .7, "doubt": .75, "joy": .9, "anger": .9, "fear": .9, "shout": .95, "grief": .85, "shock": .9, "sly": .75}
flat = lambda t: re.sub(r"[^a-z0-9 ]", "", t.lower().replace("-", " ")).replace("  ", " ").strip()
def near(a, b): return difflib.SequenceMatcher(None, flat(a).replace(" ", ""), flat(b).replace(" ", ""), autojunk=False).ratio()

def start(pocket, listen, refs, cast, table, out):
    global so, np, T, H, C, REF, TAB, DST
    import numpy, sherpa_onnx, soundfile as sf; so, np, C, TAB, DST = sherpa_onnx, numpy, cast, table, out; p = lambda f: os.path.join(pocket, f); l = lambda f: os.path.join(listen, f)
    T = so.OfflineTts(so.OfflineTtsConfig(model=so.OfflineTtsModelConfig(num_threads=1, pocket=so.OfflineTtsPocketModelConfig(lm_flow=p("lm_flow.int8.onnx"), lm_main=p("lm_main.int8.onnx"), encoder=p("encoder.onnx"), decoder=p("decoder.int8.onnx"), text_conditioner=p("text_conditioner.onnx"), vocab_json=p("vocab.json"), token_scores_json=p("token_scores.json")))))
    H = so.OfflineRecognizer.from_moonshine(preprocessor=l("preprocess.onnx"), encoder=l("encode.int8.onnx"), uncached_decoder=l("uncached_decode.int8.onnx"), cached_decoder=l("cached_decode.int8.onnx"), tokens=l("tokens.txt"), num_threads=1)
    REF = {}
    for n in {x["ref"] for x in table.values()}:
        a, sr = sf.read(os.path.join(refs, n + ".wav"), dtype="float32"); a = a if a.ndim == 1 else a.mean(1); REF[n] = ((a[: sr * 10] * (0.7 / max(.05, float(abs(a).max())))).tolist(), sr)

def hear(a, sr):
    s = H.create_stream(); s.accept_waveform(sr, np.concatenate([np.zeros(int(sr * .3), "float32"), a, np.zeros(int(sr * .3), "float32")])); H.decode_stream(s); return s.result.text

def trim(a, sr):
    n = int(sr * .01); e = np.sqrt(np.convolve(a * a, np.ones(n) / n, "same")); k = np.where(e > max(.006, .02 * float(e.max())))[0]
    if not len(k): return a
    a = a[max(0, k[0] - int(sr * .04)): k[-1] + int(sr * .12)].copy(); f = int(sr * .03); a[-f:] *= np.linspace(1, 0, f); return a

def take(t, v, m, seed):
    g = so.GenerationConfig(); g.reference_audio, g.reference_sample_rate = REF[TAB[v]["ref"]]; g.num_steps = 6; g.extra = {"temperature": str(HEAT.get(m, .7)), "seed": str(seed), "max_frames": str(int(40 + len(t) * 1.6)), "frames_after_eos": "2" if len(t) < 30 else "3"}
    o = T.generate(t, g); return trim(np.array(o.samples, "float32"), o.sample_rate), o.sample_rate

LEAD = ["I will tell you what I think about that.", "Listen to me for a moment, please.", "There is something that I have to say."]
def after(w, v, m, seed, i):
    """a word or two alone is where it goes wrong. So it is said after a whole sentence, like a person would, and the sentence is cut off at the breath"""
    a, sr = take(LEAD[i % 3] + " " + w, v, m, seed); n = int(sr * .02); e = np.array([np.sqrt(np.mean(a[j: j + n] ** 2)) for j in range(0, len(a) - n, n)]); q = e < .06 * e.max(); best = None; j = 0
    while j < len(q):
        if q[j]:
            z = j
            while z < len(q) and q[z]: z += 1
            if z - j >= 6 and j > 25 and len(q) - z > 6 and (best is None or z - j > best[1] - best[0]): best = (j, z)
            j = z
        j += 1
    return (trim(a[int((best[1] - 2) * n):], sr), sr) if best else (a[:0], sr)

def one(line):
    k, v, m, t, _ = line; P = TAB[v]; M = C["MOOD"].get(m) or C["MOOD"]["plain"]; w = words(t); f = os.path.join(DST, k[:2], k + ".mp3"); best = None
    try:
        for i in range(int(os.environ.get("TRIES", 11 if len(w) < 30 else 6))):
            seed = int(os.environ.get("SEED", 100)) + i * 7 + sum(map(ord, k)) % 97; a, sr = after(w, v, m, seed, i) if len(w) < 30 and i % 2 == (0 if len(w) < 16 else 1) else take(w, v, m, seed); d = len(a) / sr
            if d < .15: continue
            h = hear(a, sr); s = near(w, h); lim = (.55 if len(w) < 12 else .9) + len(w) * .115
            if d > lim: s -= min(.5, (d - lim) * .3)
            if best is None or s > best[0]: best = (s, a, sr, h, d)
            if s >= (.93 if len(w) > 25 else .9): break
        if not best: return k, 0, 0, "", "empty"
        s, a, sr, h, d = best; r = 2 ** (P.get("p", 0) / 12); pace = P.get("s", 1) * (1 + (M["s"] - 1) * .5); fx = (FX[C["V"][v]["fx"]].replace("{r}", "24000") + ",") if C["V"][v].get("fx") else ""
        tempo = max(.6, min(1.6, pace / r)); loud = 0.9 * min(1.0, 0.72 * M["g"])
        flt = f"aresample=24000,highpass=f={55 if fx else 70},{fx}" + (f"atempo={tempo:.3f}," if abs(tempo - 1) > .02 else "") + f"alimiter=limit={loud:.2f}:level=0"
        q = float(np.sqrt(np.mean(a * a))); a = a * min(.13 / max(q, .005), 1.6 / float(abs(a).max())); os.makedirs(os.path.dirname(f), exist_ok=True)
        p = subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(int(sr * r)), "-ac", "1", "-i", "-", "-af", flt, "-ar", "24000", "-ac", "1", "-c:a", "libmp3lame", "-q:a", "5", "-map_metadata", "-1", f], input=a.astype("float32").tobytes(), capture_output=True)
        return k, d / r / tempo, round(s, 3), h, p.stderr.decode()[:120]
    except Exception as e: return k, 0, 0, "", repr(e)[:160]

if __name__ == "__main__":
    ap = argparse.ArgumentParser(); [ap.add_argument(x) for x in ("pocket", "listen", "refs")]; ap.add_argument("--jobs", type=int, default=4); ap.add_argument("--only", default=""); ap.add_argument("--limit", type=int, default=0); ap.add_argument("--out", default=OUT); ap.add_argument("--report", default="act-report.json"); ap.add_argument("--sample", type=int, default=0); ap.add_argument("--short", type=int, default=0); ap.add_argument("--table", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "refs.json")); A = ap.parse_args()
    cast = json.loads(subprocess.run(["node", "-e", "const vm=require('vm'),fs=require('fs');vm.runInThisContext(fs.readFileSync('js/cast.js','utf8'));const C=WY.Cast;console.log(JSON.stringify({V:C.V,MOOD:C.MOOD}))"], cwd=ROOT, capture_output=True, text=True, check=True).stdout)
    table = json.load(open(A.table)); rep = json.load(open(A.report)) if os.path.exists(A.report) else {}; L = [l for l in json.load(open(os.path.join(OUT, "lines.json"))) if l[1] in table and (not A.only or l[1] in A.only.split(","))]
    if A.short: L = [l for l in L if len(l[3]) < A.short]
    if A.sample: L = L[:: max(1, len(L) // A.sample)]
    todo = [l for l in L if l[0] not in rep]; todo = todo[: A.limit] if A.limit else todo; t0 = time.time(); by = {l[0]: l for l in todo}; sec = 0
    with mp.get_context("spawn").Pool(A.jobs, start, (A.pocket, A.listen, A.refs, cast, table, A.out)) as pool:
        for i, (k, d, s, h, e) in enumerate(pool.imap_unordered(one, todo, 2)):
            sec += d; rep[k] = {"d": round(d, 2), "s": s, "h": h, **({"e": e} if e else {})}
            if e or s < .8: print(s, by[k][1], "|", by[k][3], "|", h, "|", e, flush=True)
            if i % 40 == 39 or i == len(todo) - 1: json.dump(rep, open(A.report, "w"), indent=0); print(f"{i + 1} of {len(todo)}, {round(sec)}s of speech in {round(time.time() - t0)}s", flush=True)
