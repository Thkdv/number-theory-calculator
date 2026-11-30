import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as nt from "../src/engine/numberTheory";

type Input = Record<string, string> & { numbers?: string[] };
type Case = { tool: string; input: Input; expect: Record<string, unknown> };

const cases: Case[] = JSON.parse(readFileSync(new URL("../../shared/cases.json", import.meta.url), "utf8"));

function run(tool: string, input: Input): nt.Solution {
  const i = (key: string) => BigInt(input[key]);
  switch (tool) {
    case "prime":
      return nt.primeCheck(i("n"));
    case "factor":
      return nt.primeFactorization(i("n"));
    case "gcd":
      return nt.gcdMany(input.numbers!.map((n) => BigInt(n)));
    case "lcm":
      return nt.lcmMany(input.numbers!.map((n) => BigInt(n)));
    case "euclid":
      return nt.euclideanAlgorithm(i("a"), i("b"));
    case "diophantine":
      return nt.linearDiophantine(i("a"), i("b"), i("c"));
    case "congruence":
      return nt.linearCongruence(i("a"), i("b"), i("m"));
    case "check":
      return nt.checkDigit(input.kind as nt.CodeKind, input.code);
  }
  throw new Error(tool);
}

/** Same shape as python/cases.py: integers become strings. */
function canon(v: unknown): unknown {
  if (typeof v === "bigint" || typeof v === "number") return String(v);
  if (Array.isArray(v)) return v.map(canon);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, canon(x)]));
  return v;
}

function outcome(tool: string, input: Input) {
  try {
    const sol = run(tool, input);
    return {
      answer: sol.answer,
      detail: sol.detail,
      ok: sol.ok,
      steps: sol.steps.map((s) => s.title),
      value: canon(sol.value),
    };
  } catch (error) {
    if (error instanceof nt.InputError) return { error: error.message };
    throw error;
  }
}

/** Small seeded random numbers, so failures can be reproduced. */
function rng(seed: number) {
  return (lo: number, hi: number) => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    const r = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    return lo + Math.floor(r * (hi - lo));
  };
}

const isPrime = (n: number) => {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) return false;
  return true;
};
const big = (n: number) => BigInt(n);
const gcdN = (a: number, b: number): number => (b ? gcdN(b, a % b) : Math.abs(a));
const pmod = (a: number, m: number) => ((a % m) + m) % m;

describe("matches the Python engine on every shared case", () => {
  it.each(cases.map((c) => [`${c.tool} ${JSON.stringify(c.input)}`, c] as const))("%s", (_, c) => {
    expect(outcome(c.tool, c.input)).toEqual(c.expect);
  });
});

describe("1. prime or composite", () => {
  it("matches brute force", () => {
    for (let n = 0; n < 600; n++) {
      const v = nt.primeCheck(big(n)).value as { prime: boolean | null; factor: number | null };
      if (n < 2) expect(v.prime).toBeNull();
      else expect(v.prime).toBe(isPrime(n));
    }
  });
  it("handles twelve-digit numbers", () => {
    expect((nt.primeCheck(999_999_999_989n).value as { prime: boolean }).prime).toBe(true);
    expect(nt.primeCheck(999_983n * 1_000_003n).value).toEqual({ prime: false, factor: 999_983 });
  });
  it("rejects numbers out of range", () => {
    expect(() => nt.primeCheck(-1n)).toThrow(nt.InputError);
    expect(() => nt.primeCheck(10n ** 12n + 1n)).toThrow(nt.InputError);
  });
});

describe("2. prime factorization", () => {
  it("writes exponents", () => {
    expect(nt.primeFactorization(360n).answer).toBe("360 = 2³ × 3² × 5");
  });
  it("multiplies back to n", () => {
    const r = rng(1);
    for (let k = 0; k < 300; k++) {
      const n = r(2, 1e9);
      const f = nt.primeFactorization(big(n)).value as [number, number][];
      expect(f.reduce((acc, [p, e]) => acc * p ** e, 1)).toBe(n);
    }
  });
});

describe("3–5. GCD, LCM and the Euclidean algorithm", () => {
  it("GCD and LCM match brute force", () => {
    const r = rng(2);
    for (let k = 0; k < 400; k++) {
      const nums = Array.from({ length: r(2, 6) }, () => r(-500, 501));
      const g = nums.reduce(gcdN);
      if (g) expect(nt.gcdMany(nums.map(big)).value).toBe(big(g));
      if (!nums.includes(0)) {
        const l = nums.reduce((a, b) => Math.abs(a * b) / gcdN(a, b));
        expect(nt.lcmMany(nums.map(big)).value).toBe(big(l));
      }
    }
  });
  it("GCD takes a single number, and any pair of single digits", () => {
    expect(nt.gcdMany([8n]).value).toBe(8n);
    expect(nt.gcdMany([-12n]).answer).toBe("gcd(−12) = 12");
    expect(() => nt.gcdMany([])).toThrow(nt.InputError);
    for (let a = 0; a < 10; a++)
      for (let b = 0; b < 10; b++) if (a || b) expect(nt.gcdMany([big(a), big(b)]).value).toBe(big(gcdN(a, b)));
  });
  it("shows the Euclidean algorithm's quotients", () => {
    expect(nt.euclideanAlgorithm(414n, 662n).value).toEqual({ gcd: 2n, quotients: [1n, 1n, 1n, 2n, 41n] });
  });
  it("back-substitution gives gcd = s·x + t·y", () => {
    const r = rng(3);
    for (let k = 0; k < 300; k++) {
      const x = r(1, 1e6);
      const y = r(1, x + 1);
      const [s, t] = nt.backSubstitute(big(x), big(y));
      expect(s * big(x) + t * big(y)).toBe(big(gcdN(x, y)));
    }
  });
});

describe("6. linear Diophantine equations", () => {
  it("every reported solution works, and no solution is missed", () => {
    const r = rng(4);
    for (let k = 0; k < 500; k++) {
      const [a, b, c] = [r(-60, 61), r(-60, 61), r(-60, 61)];
      if (a === 0 && b === 0) continue;
      const v = nt.linearDiophantine(big(a), big(b), big(c)).value as Record<string, bigint> | null;
      let exists = b === 0 ? c % a === 0 : false;
      for (let x = 0; b !== 0 && x <= Math.abs(b); x++) if ((c - a * x) % b === 0) exists = true;
      if (!exists) {
        expect(v).toBeNull();
        continue;
      }
      expect(big(a) * v!.x0 + big(b) * v!.y0).toBe(big(c));
      expect(big(a) * v!.dx + big(b) * v!.dy).toBe(0n);
    }
  });
});

describe("7. linear congruences", () => {
  it("matches brute force", () => {
    const r = rng(5);
    for (let k = 0; k < 600; k++) {
      const m = r(2, 40);
      const [a, b] = [r(-80, 80), r(-80, 80)];
      const sols = Array.from({ length: m }, (_, x) => x).filter((x) => pmod(a * x - b, m) === 0);
      const v = nt.linearCongruence(big(a), big(b), big(m)).value as Record<string, bigint> | null;
      if (!sols.length) {
        expect(v).toBeNull();
        continue;
      }
      expect(Number(v!.x0)).toBe(sols[0]);
      expect(Number(v!.d)).toBe(sols.length);
    }
  });
});

describe("check digits", () => {
  const ok = (kind: nt.CodeKind, code: string) => (nt.checkDigit(kind, code).value as { valid: boolean }).valid;

  it.each([
    ["upc", 12],
    ["isbn10", 10],
    ["isbn13", 13],
    ["card", 16],
    ["card", 11],
  ] as const)("%s (%i digits): the missing digit matches brute force", (kind, length) => {
    const r = rng(length);
    for (let k = 0; k < 120; k++) {
      const code = Array.from({ length }, () => String(r(0, 10)));
      const pos = r(0, length);
      const candidates = [..."0123456789"].concat(kind === "isbn10" && pos === length - 1 ? ["X"] : []);
      const fits = candidates.filter((ch) => {
        code[pos] = ch;
        return ok(kind, code.join(""));
      });
      code[pos] = "?";
      const v = nt.checkDigit(kind, code.join("")).value as { digit: string | null };
      expect(fits.length).toBeLessThanOrEqual(1);
      expect(v.digit).toBe(fits[0] ?? null);
    }
  });
});

describe("reading input", () => {
  it("parses numbers and lists", () => {
    expect(nt.parseInteger(" −42 ", "a")).toBe(-42n);
    expect(nt.parseInteger("+7", "a")).toBe(7n);
    expect(nt.parseList("48, 180  300;12")).toEqual([48n, 180n, 300n, 12n]);
  });
  it.each(["", "4.5", "12a", "1".repeat(19)])("rejects %j", (bad) => {
    expect(() => nt.parseInteger(bad, "a")).toThrow(nt.InputError);
  });
});
