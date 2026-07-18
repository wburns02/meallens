#!/usr/bin/env python3
"""MealLens Foundation Models eval scorer.

Joins fmeval's results.csv with truth.csv, computes accuracy metrics, and
prints a go/no-go verdict. Stdlib only; Python 3.9+.

Usage:
    python3 score.py --results results.csv --truth truth.csv

Join key: photo filename stem (case-insensitive, extension ignored), so
"01-chicken-rice-avocado.HEIC" in results matches
"01-chicken-rice-avocado.jpg" in truth.

Verdict bands (kcal = total-calorie abs % error per photo; macro = mean of
abs % errors on protein/carbs/fat per photo, averaged over photos):
    PASS      >=60% of photos within 20% kcal error AND mean macro error <=35%
              -> build on Foundation Models; still do one on-device spot check
    MARGINAL  >=60% of photos within 30% kcal error AND mean macro error <=45%
              -> retest with the PCC cloud model (fmeval --model cloud) once
                 the entitlement is granted
    FAIL      below MARGINAL but the model is at least identifying foods
              (item-count agreement >=50% or >=30% of photos within 30% kcal)
              -> custom/Core AI vision model route (own model, own serving)
    FAIL      otherwise -> kill the on-device angle; ship cloud LLM or kill
"""

import argparse
import csv
import os
import re
import sys


def stem(name):
    return os.path.splitext(os.path.basename(name.strip()))[0].lower()


def read_truth(path):
    truth = {}
    with open(path, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if not row.get("photo"):
                continue
            notes = (row.get("notes") or "").strip()
            m = re.match(r"^\s*(\d+)\s*items?\b", notes, re.IGNORECASE)
            truth[stem(row["photo"])] = {
                "photo": row["photo"].strip(),
                "kcal": float(row["kcal"]),
                "protein": float(row["protein"]),
                "carbs": float(row["carbs"]),
                "fat": float(row["fat"]),
                "item_count": int(m.group(1)) if m else None,
                "notes": notes,
            }
    return truth


def read_results(path):
    rows = []
    with open(path, newline="", encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if not row.get("photo"):
                continue
            rows.append(row)
    # Keep only the last row per photo (reruns append).
    latest = {}
    for row in rows:
        latest[stem(row["photo"])] = row
    return latest


def pct_err(pred, true):
    """Absolute percent error. Guards true==0: 0% if pred is ~0, else 100%."""
    if true == 0:
        return 0.0 if abs(pred) <= 5 else 100.0
    return abs(pred - true) / true * 100.0


def fmt_pct(x):
    return "%5.1f%%" % x


def main():
    ap = argparse.ArgumentParser(description="Score fmeval results against truth.")
    ap.add_argument("--results", default="results.csv")
    ap.add_argument("--truth", default="truth.csv")
    args = ap.parse_args()

    for path in (args.results, args.truth):
        if not os.path.exists(path):
            sys.exit("score.py: %s not found" % path)

    truth = read_truth(args.truth)
    results = read_results(args.results)

    scored = []      # photos with a successful prediction and a truth row
    errored = []     # photos fmeval failed on (guardrail refusal, timeout, ...)
    unmatched = []   # result photos with no truth row
    for key, row in sorted(results.items()):
        if row.get("error", "").strip():
            errored.append((row["photo"], row["error"].strip()))
            continue
        t = truth.get(key)
        if t is None:
            unmatched.append(row["photo"])
            continue
        kcal_p = float(row["total_kcal"])
        prot_p = float(row["total_protein"])
        carb_p = float(row["total_carbs"])
        fat_p = float(row["total_fat"])
        macro_errs = [
            pct_err(prot_p, t["protein"]),
            pct_err(carb_p, t["carbs"]),
            pct_err(fat_p, t["fat"]),
        ]
        scored.append({
            "photo": row["photo"],
            "kcal_true": t["kcal"], "kcal_pred": kcal_p,
            "kcal_err": pct_err(kcal_p, t["kcal"]),
            "prot_err": macro_errs[0],
            "carb_err": macro_errs[1],
            "fat_err": macro_errs[2],
            "macro_err": sum(macro_errs) / 3.0,
            "items_pred": int(row["item_count"]),
            "items_true": t["item_count"],
            "latency_ms": int(row["latency_ms"]),
        })

    missing = [t["photo"] for k, t in sorted(truth.items()) if k not in results]

    print("=" * 78)
    print("MealLens Foundation Models eval — per-photo")
    print("=" * 78)
    hdr = "%-28s %6s %6s %7s %7s %7s %7s %7s %5s" % (
        "photo", "kcalT", "kcalP", "kcal%", "prot%", "carb%", "fat%", "items", "sec")
    print(hdr)
    print("-" * len(hdr))
    for s in scored:
        items = "%d/%s" % (s["items_pred"],
                           s["items_true"] if s["items_true"] is not None else "?")
        print("%-28s %6.0f %6.0f %s %s %s %s %7s %5.1f" % (
            s["photo"], s["kcal_true"], s["kcal_pred"],
            fmt_pct(s["kcal_err"]), fmt_pct(s["prot_err"]),
            fmt_pct(s["carb_err"]), fmt_pct(s["fat_err"]),
            items, s["latency_ms"] / 1000.0))
    for photo, err in errored:
        print("%-28s MODEL ERROR: %s" % (photo, err[:60]))
    for photo in unmatched:
        print("%-28s (no truth row — check filename)" % photo)
    for photo in missing:
        print("%-28s (in truth but not in results)" % photo)

    if not scored:
        print("\nNo scoreable photos. Fix filenames or model errors and re-run.")
        sys.exit(1)

    n = len(scored)
    mean = lambda xs: sum(xs) / len(xs)
    kcal_errs = [s["kcal_err"] for s in scored]
    macro_errs = [s["macro_err"] for s in scored]
    within20 = sum(1 for e in kcal_errs if e <= 20.0) / n
    within30 = sum(1 for e in kcal_errs if e <= 30.0) / n
    with_counts = [s for s in scored if s["items_true"] is not None]
    item_agree = (sum(1 for s in with_counts if s["items_pred"] == s["items_true"])
                  / len(with_counts)) if with_counts else None
    mean_latency = mean([s["latency_ms"] for s in scored]) / 1000.0

    print()
    print("=" * 78)
    print("Aggregate (n=%d scored, %d model errors, %d missing)"
          % (n, len(errored), len(missing) + len(unmatched)))
    print("=" * 78)
    print("  mean abs %% error   kcal %s  protein %s  carbs %s  fat %s" % (
        fmt_pct(mean(kcal_errs)),
        fmt_pct(mean([s["prot_err"] for s in scored])),
        fmt_pct(mean([s["carb_err"] for s in scored])),
        fmt_pct(mean([s["fat_err"] for s in scored]))))
    print("  mean macro error (per-photo avg of P/C/F): %s" % fmt_pct(mean(macro_errs)))
    print("  photos within 20%% kcal: %d/%d (%.0f%%)   within 30%%: %d/%d (%.0f%%)" % (
        round(within20 * n), n, within20 * 100,
        round(within30 * n), n, within30 * 100))
    if item_agree is not None:
        print("  item-count agreement (exact): %.0f%%  (mean off by %.1f)" % (
            item_agree * 100,
            mean([abs(s["items_pred"] - s["items_true"]) for s in with_counts])))
    print("  mean latency: %.1fs per photo" % mean_latency)

    macro_mean = mean(macro_errs)
    if within20 >= 0.60 and macro_mean <= 35.0:
        verdict = "PASS"
        rec = ("Build on Foundation Models on-device. This ran the macOS-host "
               "model: do ONE on-device iPhone spot check (3-4 photos through "
               "the app plugin) before committing the roadmap.")
    elif within30 >= 0.60 and macro_mean <= 45.0:
        verdict = "MARGINAL"
        rec = ("Close but not there on-device. Retest with the Private Cloud "
               "Compute model (fmeval --model cloud) once the PCC entitlement "
               "is granted — see README. If cloud passes, ship with "
               "on-device-first + PCC fallback for low-confidence photos.")
    elif (item_agree is not None and item_agree >= 0.50) or within30 >= 0.30:
        verdict = "FAIL"
        rec = ("The model identifies foods but the macro numbers are not "
               "usable. Fallback: custom vision model route (own fine-tuned/"
               "Core ML model, or a served model behind an API). Re-scope "
               "cost and timeline before proceeding.")
    else:
        verdict = "FAIL"
        rec = ("The model cannot reliably even identify the foods. Kill the "
               "Apple-model angle. Either ship on a commercial cloud LLM "
               "(unit economics permitting) or kill the photo-nutrition "
               "feature.")

    print()
    print("#" * 78)
    print("  VERDICT: %s" % verdict)
    print("  criteria: PASS needs >=60%% within 20%% kcal (got %.0f%%) AND "
          "mean macro err <=35%% (got %.1f%%)" % (within20 * 100, macro_mean))
    print("  recommendation: %s" % rec)
    print("#" * 78)


if __name__ == "__main__":
    main()
