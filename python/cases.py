"""Shared test cases for the Python engine and its TypeScript port.

shared/cases.json lists inputs and the results the engine must give. Both test
suites (pytest and vitest) run every case and compare. After a deliberate
change to the engine, refill the expected results with:  python cases.py
"""

import json
import pathlib

import number_theory as nt

PATH = pathlib.Path(__file__).resolve().parents[1] / "shared" / "cases.json"


def run(tool: str, inp: dict) -> nt.Solution:
    def i(key: str) -> int:
        return int(inp[key])

    if tool == "prime":
        return nt.prime_check(i("n"))
    if tool == "factor":
        return nt.prime_factorization(i("n"))
    if tool == "gcd":
        return nt.gcd_many([int(n) for n in inp["numbers"]])
    if tool == "lcm":
        return nt.lcm_many([int(n) for n in inp["numbers"]])
    if tool == "euclid":
        return nt.euclidean_algorithm(i("a"), i("b"))
    if tool == "diophantine":
        return nt.linear_diophantine(i("a"), i("b"), i("c"))
    if tool == "congruence":
        return nt.linear_congruence(i("a"), i("b"), i("m"))
    if tool == "check":
        return nt.check_digit(inp["kind"], inp["code"])
    raise KeyError(tool)


def canon(v):
    """Plain JSON with every integer as a string, so big numbers survive JavaScript."""
    if v is None or isinstance(v, bool):
        return v
    if isinstance(v, int):
        return str(v)
    if isinstance(v, list):
        return [canon(x) for x in v]
    if isinstance(v, dict):
        return {k: canon(x) for k, x in v.items()}
    return v


def outcome(tool: str, inp: dict) -> dict:
    try:
        sol = run(tool, inp)
    except nt.InputError as error:
        return {"error": str(error)}
    return {
        "answer": sol.answer,
        "detail": sol.detail,
        "ok": sol.ok,
        "steps": [s.title for s in sol.steps],
        "value": canon(sol.value),
    }


def load() -> list[dict]:
    return json.loads(PATH.read_text(encoding="utf-8"))


if __name__ == "__main__":
    cases = load()
    for case in cases:
        case["expect"] = outcome(case["tool"], case["input"])
    PATH.write_text(json.dumps(cases, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Wrote {len(cases)} cases to {PATH}")
