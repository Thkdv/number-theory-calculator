/**
 * Number theory engine with step-by-step working.
 *
 * A line-for-line TypeScript port of python/number_theory.py. Each solver
 * returns a Solution: the answer plus the numbered steps a student would write
 * on paper. Input that can't be solved throws InputError with a message meant
 * for the user. Integers are BigInt so large inputs stay exact.
 *
 * Both versions are checked against the same cases in shared/cases.json.
 */

export const MAX_FACTOR = 10n ** 12n; // prime test and factorization: trial division by primes up to 10^6
export const MAX_DIGITS = 18; // size limit for every other number
export const MAX_LIST = 10; // how many numbers GCD and LCM accept
const TABLE_LIMIT = 12; // longer trial-division tables are shortened in the middle
export const MINUS = "−";

export class InputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InputError";
  }
}

// ---------------------------------------------------------------- results

export type Line = { text: string; math: boolean };
export type Table = { head: string[]; rows: string[][] };
export type Step = { title: string; lines: Line[]; table?: Table; after: Line[] };
export type Solution = {
  problem: string;
  answer: string;
  ok: boolean; // false when there is no solution, or the code is not valid
  detail: string;
  steps: Step[];
  value: unknown; // the result as plain data, for tests
};

const say = (text: string): Line => ({ text, math: false });
const eq = (text: string): Line => ({ text, math: true });
const step = (title: string, lines: Line[] = [], table?: Table, after: Line[] = []): Step => ({
  title,
  lines,
  table,
  after,
});
const solution = (
  problem: string,
  answer: string,
  more: Partial<Pick<Solution, "ok" | "detail" | "steps" | "value">> = {},
): Solution => ({ problem, answer, ok: true, detail: "", steps: [], value: null, ...more });

// ---------------------------------------------------------------- bigint helpers

const abs = (n: bigint) => (n < 0n ? -n : n);
const max = (a: bigint, b: bigint) => (a > b ? a : b);
const min = (a: bigint, b: bigint) => (a < b ? a : b);

export function gcd(a: bigint, b: bigint): bigint {
  a = abs(a);
  b = abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

/** a mod m in 0..m-1, for m > 0 (Python's %). */
const mod = (a: bigint, m: bigint) => ((a % m) + m) % m;

/** Floor division and remainder for d > 0 (Python's divmod). */
function divmod(a: bigint, d: bigint): [bigint, bigint] {
  const r = mod(a, d);
  return [(a - r) / d, r];
}

// ---------------------------------------------------------------- formatting

const SUP = "⁰¹²³⁴⁵⁶⁷⁸⁹";

/** n with a real minus sign. */
export const fmt = (n: bigint) => (n < 0n ? MINUS + (-n).toString() : n.toString());

/** n in brackets when negative, for use inside a product. */
const par = (n: bigint) => (n < 0n ? `(${fmt(n)})` : n.toString());

const sup = (n: number) => String(n).replace(/\d/g, (d) => SUP[Number(d)]);

/** [[2, 3], [3, 2], [5, 1]] -> '2³ × 3² × 5'. */
function powerForm(factors: Map<number, number>): string {
  if (factors.size === 0) return "1";
  return [...factors]
    .sort((x, y) => x[0] - y[0])
    .map(([p, e]) => (e === 1 ? String(p) : `${p}${sup(e)}`))
    .join(" × ");
}

/** 3, 'x' -> '3x';  1 -> 'x';  -1 -> '−x'. */
function term(c: bigint, v: string): string {
  if (c === 1n) return v;
  if (c === -1n) return MINUS + v;
  return fmt(c) + v;
}

/** The left side of ax + by = c. */
function linearEq(a: bigint, b: bigint): string {
  if (a === 0n) return term(b, "y");
  if (b === 0n) return term(a, "x");
  return `${term(a, "x")} ${b < 0n ? MINUS : "+"} ${term(abs(b), "y")}`;
}

/** c0 + m·k, written the way people write it: '4 + 11k', '−5 − 14k', '−k'. */
function linearK(c0: bigint, m: bigint): string {
  if (m === 0n) return fmt(c0);
  if (c0 === 0n) return term(m, "k");
  return `${fmt(c0)} ${m < 0n ? MINUS : "+"} ${term(abs(m), "k")}`;
}

/** [4, '252'], [-5, '198'] -> '4·252 − 5·198'. */
function combo(...pairs: [bigint, string][]): string {
  return pairs
    .map(([c, f], i) => (i === 0 ? `${fmt(c)}·${f}` : ` ${c < 0n ? MINUS : "+"} ${abs(c)}·${f}`))
    .join("");
}

// ---------------------------------------------------------------- input

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Read one whole number typed by a user. name is how errors refer to it. */
export function parseInteger(text: string, name: string): bigint {
  const t = text.trim().replaceAll(MINUS, "-");
  if (!t) throw new InputError(`Enter ${name}.`);
  if (!/^[+-]?[0-9]+$/.test(t)) throw new InputError(`${cap(name)} must be a whole number, like 42 or ${MINUS}7.`);
  if (t.replace(/^[+-]/, "").replace(/^0+/, "").length > MAX_DIGITS)
    throw new InputError(`${cap(name)} is too long: use at most ${MAX_DIGITS} digits.`);
  return BigInt(t.replace(/^\+/, ""));
}

/** Read numbers separated by commas or spaces. */
export function parseList(text: string): bigint[] {
  return text
    .trim()
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map((p) => parseInteger(p, `“${p}”`));
}

function check(n: bigint, name: string) {
  if (abs(n) >= 10n ** BigInt(MAX_DIGITS))
    throw new InputError(`${name} is too long: use at most ${MAX_DIGITS} digits.`);
}

function checkList(nums: bigint[], least = 2) {
  if (nums.length < least) throw new InputError(least === 1 ? "Enter at least one number." : "Enter at least two numbers.");
  if (nums.length > MAX_LIST) throw new InputError(`Enter at most ${MAX_LIST} numbers.`);
  for (const n of nums) check(n, "Each number");
}

// ---------------------------------------------------------------- primes

let primes: number[] = [];
let sieved = 1;

function isqrt(n: number): number {
  let r = Math.floor(Math.sqrt(n));
  while (r * r > n) r--;
  while ((r + 1) * (r + 1) <= n) r++;
  return r;
}

/** All primes p <= limit (sieve of Eratosthenes, cached). */
export function primesUpTo(limit: number): number[] {
  if (limit > sieved) {
    const composite = new Uint8Array(limit + 1);
    for (let i = 2; i * i <= limit; i++)
      if (!composite[i]) for (let j = i * i; j <= limit; j += i) composite[j] = 1;
    primes = [];
    for (let i = 2; i <= limit; i++) if (!composite[i]) primes.push(i);
    sieved = limit;
  }
  let lo = 0;
  let hi = primes.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (primes[mid] <= limit) lo = mid + 1;
    else hi = mid;
  }
  return primes.slice(0, lo);
}

/** Repeated division of n > 1: the [number, prime] divisions and the exponents. */
function ladder(n: number): { divisions: [number, number][]; factors: Map<number, number> } {
  const divisions: [number, number][] = [];
  const factors = new Map<number, number>();
  let m = n;
  for (const p of primesUpTo(isqrt(n))) {
    if (p * p > m) break;
    while (m % p === 0) {
      divisions.push([m, p]);
      factors.set(p, (factors.get(p) ?? 0) + 1);
      m /= p;
    }
  }
  if (m > 1) {
    divisions.push([m, m]);
    factors.set(m, (factors.get(m) ?? 0) + 1);
  }
  return { divisions, factors };
}

function trialRow(n: number, p: number): string[] {
  const r = n % p;
  return [String(p), `${n} = ${p} · ${(n - r) / p} + ${r}`, String(r)];
}

/** 1. Is n prime or composite? Trial division by the primes up to √n. */
export function primeCheck(input: bigint): Solution {
  if (input < 0n || input > MAX_FACTOR) throw new InputError("Enter a whole number from 0 to 1,000,000,000,000.");
  const n = Number(input);
  const problem = `Is ${n} prime or composite?`;
  if (n < 2) {
    return solution(problem, `${n} is neither prime nor composite`, {
      detail: "Only integers greater than 1 are prime or composite.",
      steps: [
        step("Use the definitions", [
          say("A prime is an integer p > 1 whose only positive divisors are 1 and p."),
          say("A composite is an integer greater than 1 that is not prime."),
          say(`${n} is not greater than 1, so it is neither.`),
        ]),
      ],
      value: { prime: null, factor: null },
    });
  }

  const limit = isqrt(n);
  const root = limit * limit === n ? `√${n} = ${limit}` : `√${n} ≈ ${Math.sqrt(n).toFixed(2)}`;
  const steps = [
    step("Find how far to test", [
      say(`If ${n} is composite, it has a prime divisor p ≤ √${n}.`),
      eq(root),
      say(
        limit >= 2
          ? `So only the primes up to ${limit} need testing.`
          : "No prime is that small, so there is nothing to test.",
      ),
    ]),
  ];

  const tested: number[] = [];
  let factor: number | null = null;
  for (const p of primesUpTo(limit)) {
    tested.push(p);
    if (n % p === 0) {
      factor = p;
      break;
    }
  }

  if (tested.length) {
    const rows =
      tested.length <= TABLE_LIMIT
        ? tested.map((p) => trialRow(n, p))
        : [
            ...tested.slice(0, 6).map((p) => trialRow(n, p)),
            ["⋮", `${tested.length - 9} more primes, none of them divide ${n}`, "⋮"],
            ...tested.slice(-3).map((p) => trialRow(n, p)),
          ];
    steps.push(
      step("Divide by each prime in turn", [say("Stop as soon as a prime leaves remainder 0.")], {
        head: ["p", `${n} = p · q + r`, "r"],
        rows,
      }),
    );
  }

  if (factor) {
    const q = n / factor;
    steps.push(
      step("Conclusion", [
        eq(`${n} = ${factor} × ${q}`),
        say(`${factor} divides ${n}, so ${n} has a divisor other than 1 and itself: it is composite.`),
      ]),
    );
    return solution(problem, `${n} is composite`, {
      detail: `Smallest prime factor: ${factor}  (${n} = ${factor} × ${q})`,
      steps,
      value: { prime: false, factor },
    });
  }

  steps.push(
    step("Conclusion", [
      say(tested.length ? `No prime p ≤ ${limit} divides ${n}.` : `There is no prime p ≤ √${n} to test.`),
      say(`So ${n} is prime: its only positive divisors are 1 and ${n}.`),
    ]),
  );
  return solution(problem, `${n} is prime`, {
    detail: `Its only positive divisors are 1 and ${n}.`,
    steps,
    value: { prime: true, factor: null },
  });
}

/** 2. Write n as a product of primes, by repeated division. */
export function primeFactorization(input: bigint): Solution {
  if (input < 2n || input > MAX_FACTOR) throw new InputError("Enter a whole number from 2 to 1,000,000,000,000.");
  const n = Number(input);
  const { divisions, factors } = ladder(n);
  const pf = powerForm(factors);
  const steps = [
    step(
      "Divide by primes, smallest first",
      [
        say("Divide by 2 as many times as you can, then by 3, then 5, and so on."),
        say("Once p² is bigger than what is left, what is left is itself prime."),
      ],
      { head: ["Number", "÷ prime", "= quotient"], rows: divisions.map(([m, p]) => [String(m), String(p), String(m / p)]) },
    ),
  ];
  const sorted = [...factors.keys()].sort((x, y) => x - y);
  let detail: string;
  if (divisions.length === 1) {
    steps.push(step("Conclusion", [say(`${n} is prime, so its factorization is just ${n}.`)]));
    detail = `${n} is prime.`;
  } else {
    steps.push(step("Multiply the primes back together", [eq(`${n} = ` + divisions.map(([, p]) => p).join(" × "))]));
    if ([...factors.values()].some((e) => e > 1)) steps.push(step("Group repeated primes with exponents", [eq(`${n} = ${pf}`)]));
    detail = "Distinct prime factors: " + sorted.join(", ");
  }
  return solution(`Prime factorization of ${n}`, `${n} = ${pf}`, {
    detail,
    steps,
    value: sorted.map((p) => [p, factors.get(p)]),
  });
}

// ---------------------------------------------------------------- Euclid

type Division = [bigint, bigint, bigint, bigint]; // a = b·q + r

/** For a >= b >= 0: the divisions a = b·q + r, until r = 0. */
function euclidRows(a: bigint, b: bigint): Division[] {
  const rows: Division[] = [];
  while (b) {
    const q = a / b;
    const r = a % b;
    rows.push([a, b, q, r]);
    [a, b] = [b, r];
  }
  return rows;
}

/** The Euclidean algorithm for a >= b >= 0 (not both 0), as equations. */
function euclidLines(a: bigint, b: bigint, conclude = true): Line[] {
  if (b === 0n) return [say(`gcd(${a}, 0) = ${a}, because every integer divides 0.`)];
  const rows = euclidRows(a, b);
  const lines = rows.map(([x, y, q, r]) => eq(`${x} = ${y} · ${q} + ${r}`));
  if (conclude) {
    const d = rows[rows.length - 1][1];
    lines.push(
      rows.length === 1
        ? say(`${b} divides ${a} exactly, so gcd(${a}, ${b}) = ${d}.`)
        : say(`The last non-zero remainder is ${d}, so gcd(${a}, ${b}) = ${d}.`),
    );
  }
  return lines;
}

/** For x >= y > 0: s and t with s·x + t·y = gcd(x, y), and the working. */
export function backSubstitute(x: bigint, y: bigint): [bigint, bigint, Line[]] {
  const rows = euclidRows(x, y);
  const d = rows[rows.length - 1][1];
  if (rows.length === 1) return [0n, 1n, [say(`${y} divides ${x}, so`), eq(`${d} = 0·${x} + 1·${y}`)]];
  const lines = [
    say("Rewrite each division except the last so it isolates the remainder:"),
    ...rows.slice(0, -1).map(([p, s, q, r]) => eq(`${r} = ${p} ${MINUS} ${q}·${s}`)),
    say("Start from the last of these and substitute upward:"),
  ];
  const [p0, s0, q0] = rows[rows.length - 2];
  let [cu, cv, u, v] = [1n, -q0, p0, s0]; // d = cu·u + cv·v
  lines.push(eq(`${d} = ${combo([cu, String(u)], [cv, String(v)])}`));
  for (const [p, s, q] of rows.slice(0, -2).reverse()) {
    // v is this row's remainder: v = p − q·s, and u == s
    lines.push(eq(`= ${combo([cu, String(u)], [cv, `(${p} ${MINUS} ${q}·${s})`])}`));
    [cu, cv, u, v] = [cv, cu - cv * q, p, s];
    lines.push(eq(`= ${combo([cu, String(u)], [cv, String(v)])}`));
  }
  return [cu, cv, lines];
}

/** 5. gcd(a, b) by the Euclidean algorithm, every division shown. */
export function euclideanAlgorithm(a: bigint, b: bigint): Solution {
  check(a, "a");
  check(b, "b");
  if (a === 0n && b === 0n) throw new InputError("gcd(0, 0) is undefined: enter at least one non-zero number.");
  const label = `gcd(${fmt(a)}, ${fmt(b)})`;
  let [x, y] = [abs(a), abs(b)];
  const steps: Step[] = [];
  const setup: Line[] = [];
  if (a < 0n || b < 0n)
    setup.push(say("Signs don't change divisors, so use absolute values."), eq(`${label} = gcd(${x}, ${y})`));
  if (x < y) {
    setup.push(say("Put the larger number first."), eq(`gcd(${x}, ${y}) = gcd(${y}, ${x})`));
    [x, y] = [y, x];
  }
  if (setup.length) steps.push(step("Set up", setup));

  if (y === 0n) {
    steps.push(step("Divide", [say(`The second number is 0, and every integer divides 0, so gcd(${x}, 0) = ${x}.`)]));
    return solution(`${label} by the Euclidean algorithm`, `${label} = ${x}`, {
      detail: "No division needed.",
      steps,
      value: { gcd: x, quotients: [] },
    });
  }

  const rows = euclidRows(x, y);
  const d = rows[rows.length - 1][1];
  steps.push(
    step(
      "Divide, then divide the divisor by the remainder",
      [say("Write a = b · q + r with 0 ≤ r < b. Repeat with b and r until the remainder is 0.")],
      {
        head: ["Step", "a = b · q + r", "q", "r"],
        rows: rows.map(([p, s, q, r], i) => [String(i + 1), `${p} = ${s} · ${q} + ${r}`, String(q), String(r)]),
      },
    ),
  );
  const chain = [...rows.map(([p, s]) => `gcd(${p}, ${s})`), `gcd(${d}, 0)`, String(d)].join(" = ");
  steps.push(
    step("Read off the GCD", [
      say("Each division keeps the GCD the same, because gcd(a, b) = gcd(b, r):"),
      eq(chain),
      say(
        rows.length > 1
          ? `The last non-zero remainder is ${d}, so the GCD is ${d}.`
          : `${y} divides ${x} exactly, so the GCD is ${d}.`,
      ),
    ]),
  );
  const n = rows.length;
  return solution(`${label} by the Euclidean algorithm`, `${label} = ${d}`, {
    detail: `Found in ${n} division${n !== 1 ? "s" : ""}.`,
    steps,
    value: { gcd: d, quotients: rows.map(([, , q]) => q) },
  });
}

// ---------------------------------------------------------------- GCD and LCM

function factorTable(vals: bigint[]): [Map<number, number>[], Table] {
  const facts = vals.map((v) => (v > 1n ? ladder(Number(v)).factors : new Map<number, number>()));
  return [facts, { head: ["Number", "Prime factorization"], rows: vals.map((v, i) => [String(v), powerForm(facts[i])]) }];
}

/** 3. GCD of one or more integers: Euclid pair by pair, checked by prime factorization. */
export function gcdMany(nums: bigint[]): Solution {
  checkList(nums, 1);
  if (nums.every((n) => n === 0n))
    throw new InputError("The GCD of zeros is undefined: enter at least one non-zero number.");
  const label = `gcd(${nums.map(fmt).join(", ")})`;
  let vals = nums.map(abs);
  const steps: Step[] = [];

  if (nums.length === 1) {
    const [n, v] = [nums[0], vals[0]];
    const lines: Line[] = [];
    if (n < 0n) lines.push(say("Signs don't change divisors, so use the absolute value."), eq(`${label} = gcd(${v})`));
    lines.push(say(`With one number, the greatest common divisor is its largest divisor: ${v} itself.`));
    return solution(label, `${label} = ${v}`, {
      detail: `${v} is the largest integer that divides ${fmt(n)}.`,
      steps: [step("Only one number", lines)],
      value: v,
    });
  }

  const simplify: Line[] = [];
  if (nums.some((n) => n < 0n)) simplify.push(say("Signs don't change divisors, so use absolute values."));
  if (vals.includes(0n)) {
    simplify.push(say("Every integer divides 0, so gcd(a, 0) = a: drop the zeros."));
    vals = vals.filter((v) => v !== 0n);
  }
  if (simplify.length) {
    const rest = vals.length === 1 ? String(vals[0]) : `gcd(${vals.join(", ")})`;
    simplify.push(eq(`${label} = ${rest}`));
    steps.push(step("Simplify", simplify));
  }
  if (vals.length === 1) return solution(label, `${label} = ${vals[0]}`, { steps, value: vals[0] });

  if (vals.length > 2)
    steps.push(
      step("Work two numbers at a time", [
        say("Find the GCD of the first two numbers, then combine it with the next number, and so on:"),
        eq("gcd(a, b, c) = gcd(gcd(a, b), c)"),
      ]),
    );
  let g = vals[0];
  for (let i = 1; i < vals.length; i++) {
    const v = vals[i];
    const [x, y] = [max(g, v), min(g, v)];
    const lines = g < v ? [say(`Put the larger number first: gcd(${g}, ${v}) = gcd(${x}, ${y}).`)] : [];
    lines.push(...euclidLines(x, y));
    g = gcd(x, y);
    steps.push(step(`Euclidean algorithm: gcd(${x}, ${y})`, lines));
    if (g === 1n && i + 1 < vals.length) {
      steps.push(
        step("Stop early", [
          say("The GCD so far is 1, and gcd(1, n) = 1 for every n, so the other numbers can't change it."),
        ]),
      );
      break;
    }
  }

  if (vals.every((v) => v <= MAX_FACTOR)) {
    const [facts, table] = factorTable(vals);
    const common = new Map<number, number>();
    for (const p of facts[0].keys())
      if (facts.every((f) => f.has(p))) common.set(p, Math.min(...facts.map((f) => f.get(p)!)));
    const after = [say("Keep the primes that appear in every number, each with its smallest exponent.")];
    if (common.size) {
      const form = powerForm(common);
      after.push(eq(form === String(g) ? `gcd = ${form}` : `gcd = ${form} = ${g}`));
    } else {
      after.push(say("No prime appears in all of them, so the GCD is 1."));
    }
    steps.push(step("Check with prime factorization", [], table, after));
  }

  const detail =
    g === 1n
      ? vals.length === 2
        ? "They are relatively prime."
        : "No integer greater than 1 divides all of them."
      : `${g} is the largest integer that divides all of them.`;
  return solution(label, `${label} = ${g}`, { detail, steps, value: g });
}

/** 4. LCM of two or more non-zero integers: a·b ÷ gcd(a, b) pair by pair, checked by factorization. */
export function lcmMany(nums: bigint[]): Solution {
  checkList(nums);
  if (nums.includes(0n)) throw new InputError("The LCM is only defined for non-zero numbers: remove the 0.");
  const label = `lcm(${nums.map(fmt).join(", ")})`;
  const vals = nums.map(abs);
  const steps: Step[] = [];
  if (nums.some((n) => n < 0n))
    steps.push(
      step("Simplify", [
        say("Signs don't change multiples, so use absolute values."),
        eq(`${label} = lcm(${vals.join(", ")})`),
      ]),
    );
  if (vals.length > 2)
    steps.push(
      step("Work two numbers at a time", [
        say("Find the LCM of the first two numbers, then combine it with the next number, and so on:"),
        eq("lcm(a, b, c) = lcm(lcm(a, b), c)"),
      ]),
    );
  const lines = [
    say("For two numbers, lcm(a, b) = a × b ÷ gcd(a, b). Each GCD comes from the Euclidean algorithm."),
  ];
  let l = vals[0];
  for (const v of vals.slice(1)) {
    const g = gcd(l, v);
    const next = (l * v) / g;
    lines.push(eq(`lcm(${l}, ${v}) = ${l} × ${v} ÷ gcd(${l}, ${v}) = ${l * v} ÷ ${g} = ${next}`));
    l = next;
  }
  steps.push(step("Use lcm(a, b) = a × b ÷ gcd(a, b)", lines));

  if (vals.every((v) => v <= MAX_FACTOR)) {
    const [facts, table] = factorTable(vals);
    const most = new Map<number, number>();
    for (const f of facts) for (const [p, e] of f) most.set(p, Math.max(most.get(p) ?? 0, e));
    const form = powerForm(most);
    steps.push(
      step("Check with prime factorization", [], table, [
        say("Take every prime that appears, each with its largest exponent."),
        eq(form === String(l) ? `lcm = ${form}` : `lcm = ${form} = ${l}`),
      ]),
    );
  }
  return solution(label, `${label} = ${l}`, {
    detail: `${l} is the smallest positive integer that all of them divide.`,
    steps,
    value: l,
  });
}

// ---------------------------------------------------------------- equations

/** 6. All integer solutions of ax + by = c, if there are any. */
export function linearDiophantine(a: bigint, b: bigint, c: bigint): Solution {
  check(a, "a");
  check(b, "b");
  check(c, "c");
  if (a === 0n && b === 0n) throw new InputError("a and b can't both be 0.");
  const problem = `Solve ${linearEq(a, b)} = ${fmt(c)} in integers`;
  const [x, y] = [abs(a), abs(b)];
  const [big, small] = [max(x, y), min(x, y)];
  const d = gcd(x, y);
  const steps: Step[] = [];

  let lines: Line[] = [];
  if (a < 0n || b < 0n) lines.push(say(`Work with |a| = ${x} and |b| = ${y}; the signs come back in step 3.`));
  lines.push(...euclidLines(big, small));
  steps.push(step(`Find d = gcd(${x}, ${y})`, lines));

  const [q, r] = divmod(c, d);
  if (r) {
    steps.push(
      step("Check that d divides c", [
        say(`ax + by is always a multiple of d = ${d}, so c has to be one too.`),
        eq(`${fmt(c)} = ${d} · ${par(q)} + ${r}`),
        say(`The remainder is ${r}, so ${d} ∤ ${fmt(c)}: there are no integer solutions.`),
      ]),
    );
    return solution(problem, "No integer solutions", {
      ok: false,
      detail: `gcd(${x}, ${y}) = ${d} does not divide ${fmt(c)}.`,
      steps,
      value: null,
    });
  }
  steps.push(
    step("Check that d divides c", [eq(`${fmt(c)} = ${d} · ${par(q)}`), say(`${d} | ${fmt(c)}, so integer solutions exist.`)]),
  );

  let sBig: bigint;
  let tSmall: bigint;
  if (small === 0n) {
    [sBig, tSmall] = [1n, 0n];
    lines = [say(`One coefficient is 0, so d = ${big} directly:`), eq(`${d} = 1·${big} + 0·0`)];
  } else {
    [sBig, tSmall, lines] = backSubstitute(big, small);
  }
  const [sx, sy] = x >= y ? [sBig, tSmall] : [tSmall, sBig];
  const u = a >= 0n ? sx : -sx;
  const v = b >= 0n ? sy : -sy;
  if (a < 0n || b < 0n) lines.push(say("Put the signs back: a negative coefficient flips the sign of its multiplier."));
  lines.push(say("So:"), eq(`${d} = ${par(a)}·${par(u)} + ${par(b)}·${par(v)}`));
  steps.push(step(`Write ${d} as a combination of ${x} and ${y} (back-substitution)`, lines));

  const k = c / d;
  const [x0, y0] = [u * k, v * k];
  steps.push(
    step(`Multiply by c ÷ d = ${fmt(k)}`, [
      say("Scaling both multipliers by c ÷ d gives one solution:"),
      eq(`x₀ = ${par(u)} · ${par(k)} = ${fmt(x0)}`),
      eq(`y₀ = ${par(v)} · ${par(k)} = ${fmt(y0)}`),
      say("Check:"),
      eq(`${par(a)}·${par(x0)} + ${par(b)}·${par(y0)} = ${fmt(a * x0)} + ${par(b * y0)} = ${fmt(c)} ✓`),
    ]),
  );

  const [dx, dy] = [b / d, -(a / d)];
  const [gx, gy] = [linearK(x0, dx), linearK(y0, dy)];
  steps.push(
    step(
      "Write every solution",
      [
        say("Adding b/d to x and subtracting a/d from y keeps ax + by the same, so all solutions are"),
        eq(`x = x₀ + (b/d)·k = ${gx}`),
        eq(`y = y₀ ${MINUS} (a/d)·k = ${gy}`),
        say("for any integer k. A few of them:"),
      ],
      {
        head: ["k", "x", "y"],
        rows: [-2n, -1n, 0n, 1n, 2n].map((t) => [fmt(t), fmt(x0 + dx * t), fmt(y0 + dy * t)]),
      },
    ),
  );
  return solution(problem, `x = ${gx},  y = ${gy}`, {
    detail: `k is any integer. For k = 0: x = ${fmt(x0)}, y = ${fmt(y0)}.`,
    steps,
    value: { d, x0, y0, dx, dy },
  });
}

/** 7. Solve ax ≡ b (mod m) for x. */
export function linearCongruence(a: bigint, b: bigint, m: bigint): Solution {
  check(a, "a");
  check(b, "b");
  check(m, "m");
  if (m < 2n) throw new InputError("The modulus m must be 2 or more.");
  const problem = `Solve ${term(a, "x")} ≡ ${fmt(b)} (mod ${m})`;
  const steps: Step[] = [];

  const [a1, b1] = [mod(a, m), mod(b, m)];
  if (a1 !== a || b1 !== b) {
    const lines = [say("Replace a and b by their remainders mod m. This doesn't change the solutions.")];
    if (a1 !== a) lines.push(eq(`${fmt(a)} ≡ ${a1} (mod ${m})`));
    if (b1 !== b) lines.push(eq(`${fmt(b)} ≡ ${b1} (mod ${m})`));
    lines.push(eq(`${term(a1, "x")} ≡ ${b1} (mod ${m})`));
    steps.push(step("Reduce a and b modulo m", lines));
  }

  if (a1 === 0n) {
    if (b1 === 0n) {
      steps.push(
        step("The x term vanishes", [say(`0·x ≡ 0 for every x, and b ≡ 0, so 0 ≡ 0 (mod ${m}) always holds.`)]),
      );
      return solution(problem, "Every integer x is a solution", {
        detail: `All ${m} residues 0, 1, …, ${m - 1n} work.`,
        steps,
        value: { d: m, x0: 0n, modulus: 1n },
      });
    }
    steps.push(step("The x term vanishes", [say(`0·x ≡ 0 for every x, but b ≡ ${b1}, and 0 ≢ ${b1} (mod ${m}).`)]));
    return solution(problem, "No solution", {
      ok: false,
      detail: `The left side is always 0 (mod ${m}).`,
      steps,
      value: null,
    });
  }

  const d = gcd(a1, m);
  steps.push(step(`Find d = gcd(${a1}, ${m})`, euclidLines(m, a1)));
  const gcdStep = steps.length;

  if (b1 % d) {
    steps.push(
      step("Check that d divides b", [
        say("ax ≡ b (mod m) has a solution only when d divides b."),
        eq(`${b1} = ${d} · ${b1 / d} + ${b1 % d}`),
        say(`${d} ∤ ${b1}, so there is no solution.`),
      ]),
    );
    return solution(problem, "No solution", {
      ok: false,
      detail: `gcd(${a1}, ${m}) = ${d} does not divide ${b1}.`,
      steps,
      value: null,
    });
  }
  steps.push(
    d === 1n
      ? step("Check that d divides b", [say(`d = 1 divides every b, so there is exactly one solution modulo ${m}.`)])
      : step("Check that d divides b", [
          eq(`${b1} = ${d} · ${b1 / d}`),
          say(`${d} | ${b1}, so there are exactly ${d} solutions modulo ${m}.`),
        ]),
  );

  const [a2, b2, m2] = [a1 / d, b1 / d, m / d];
  if (d > 1n)
    steps.push(
      step("Divide a, b and m by d", [eq(`${term(a1, "x")} ≡ ${b1} (mod ${m})  →  ${term(a2, "x")} ≡ ${b2} (mod ${m2})`)]),
    );

  let x0: bigint;
  if (a2 === 1n) {
    x0 = b2;
    steps.push(step("Solve", [say("The coefficient of x is already 1:"), eq(`x ≡ ${b2} (mod ${m2})`)]));
  } else {
    const [, t, back] = backSubstitute(m2, a2);
    const inv = mod(t, m2);
    const head =
      d > 1n
        ? [say(`Euclidean algorithm for gcd(${m2}, ${a2}) = 1:`), ...euclidLines(m2, a2, false)]
        : [say(`Use the divisions from step ${gcdStep}.`)];
    const tail = [say(`The multiple of ${m2} is 0 mod ${m2}, so ${fmt(t)}·${a2} ≡ 1 (mod ${m2}).`)];
    if (inv !== t) tail.push(eq(`${fmt(t)} ≡ ${inv} (mod ${m2})`));
    tail.push(eq(`${a2}⁻¹ ≡ ${inv} (mod ${m2})`), eq(`Check: ${a2} · ${inv} = ${a2 * inv} ≡ 1 (mod ${m2}) ✓`));
    steps.push(step(`Find the inverse of ${a2} modulo ${m2}`, [...head, ...back, ...tail]));
    x0 = (inv * b2) % m2;
    steps.push(step("Multiply both sides by the inverse", [eq(`x ≡ ${inv} · ${b2} = ${inv * b2} ≡ ${x0} (mod ${m2})`)]));
  }

  const count = d < 12n ? Number(d) : 12;
  const shown =
    Array.from({ length: count }, (_, i) => String(x0 + BigInt(i) * m2)).join(", ") + (d > 12n ? ", …" : "");
  if (d > 1n)
    steps.push(
      step(`List the ${d} solutions modulo ${m}`, [
        say(`Add ${m2} again and again to get every solution from 0 to ${m - 1n}:`),
        eq(`x ≡ ${shown} (mod ${m})`),
      ]),
    );
  const q = (a1 * x0) / m;
  steps.push(step("Check", [eq(`${a1} · ${x0} = ${a1 * x0} = ${m} · ${q} + ${b1} ≡ ${b1} (mod ${m}) ✓`)]));

  const detail =
    d === 1n
      ? `The only solution modulo ${m}.`
      : d <= 12n
        ? `${d} solutions modulo ${m}: x ≡ ${shown}`
        : `${d} solutions modulo ${m}: x = ${x0} + ${m2}k`;
  return solution(problem, `x ≡ ${x0} (mod ${m2})`, { detail, steps, value: { d, x0, modulus: m2 } });
}

// ---------------------------------------------------------------- check digits

export type CodeKind = "upc" | "isbn10" | "isbn13" | "card";

export const CODES: Record<CodeKind, { name: string; length: number; mod: number }> = {
  upc: { name: "UPC-A", length: 12, mod: 10 },
  isbn10: { name: "ISBN-10", length: 10, mod: 11 },
  isbn13: { name: "ISBN-13", length: 13, mod: 10 },
  card: { name: "credit card number", length: 0, mod: 10 }, // Luhn; any length from 2 to 19
};

const RULES: Record<CodeKind, Line[]> = {
  upc: [
    eq("3x₁ + x₂ + 3x₃ + x₄ + ⋯ + 3x₁₁ + x₁₂ ≡ 0 (mod 10)"),
    say("Odd positions have weight 3, even positions weight 1."),
  ],
  isbn10: [
    eq("1x₁ + 2x₂ + 3x₃ + ⋯ + 10x₁₀ ≡ 0 (mod 11)"),
    say("Position i has weight i. A check digit of 10 is written X."),
  ],
  isbn13: [
    eq("x₁ + 3x₂ + x₃ + 3x₄ + ⋯ + 3x₁₂ + x₁₃ ≡ 0 (mod 10)"),
    say("Odd positions have weight 1, even positions weight 3."),
  ],
  card: [
    say(
      "Luhn rule: starting from the rightmost digit (the check digit), double every second digit, " +
        "and subtract 9 from any double above 9. Then add everything up:",
    ),
    eq("total ≡ 0 (mod 10)"),
  ],
};

function weights(kind: CodeKind, n: number): number[] {
  if (kind === "upc") return Array.from({ length: n }, (_, i) => (i % 2 === 0 ? 3 : 1));
  if (kind === "isbn13") return Array.from({ length: n }, (_, i) => (i % 2 === 0 ? 1 : 3));
  return Array.from({ length: n }, (_, i) => i + 1); // isbn10
}

/** Luhn: is digit i (0-based from the left) in a doubled position? */
const doubled = (n: number, i: number) => (n - i) % 2 === 0;
const luhn = (digit: number) => (digit < 5 ? 2 * digit : 2 * digit - 9);
const nmod = (a: number, m: number) => ((a % m) + m) % m;
const termN = (c: number, v: string) => term(BigInt(c), v);

/** 7 (application). Validate a UPC, ISBN or card number, or find its one missing digit (?). */
export function checkDigit(kind: CodeKind, code: string): Solution {
  if (!(kind in CODES)) throw new InputError("Choose UPC-A, ISBN-10, ISBN-13 or credit card.");
  const { name, length, mod: M } = CODES[kind];
  const raw = code.replace(/[\s-]/g, "").toUpperCase();
  if (!raw) throw new InputError("Enter the code's digits.");
  const stray = raw.replace(/[0-9?X]/g, "");
  if (stray) throw new InputError(`Use digits only, and ? for a missing digit (found “${stray[0]}”).`);
  if (raw.includes("X") && !(kind === "isbn10" && raw.indexOf("X") === raw.length - 1))
    throw new InputError("X is only allowed as the last character of an ISBN-10.");
  if (raw.split("?").length - 1 > 1) throw new InputError("Only one digit can be missing: use a single ?.");
  if (length && raw.length !== length) {
    const article = name.startsWith("I") ? "An" : "A";
    throw new InputError(`${article} ${name} has ${length} digits; you entered ${raw.length}.`);
  }
  if (!length && !(raw.length >= 2 && raw.length <= 19))
    throw new InputError("A card number has between 2 and 19 digits.");

  const digits = [...raw].map((ch) => (ch === "?" ? null : ch === "X" ? 10 : Number(ch)));
  const n = digits.length;
  const missing = raw.indexOf("?");
  const problem = missing >= 0 ? `Find the missing digit: ${name} ${raw}` : `Is ${raw} a valid ${name}?`;
  const rule = [...RULES[kind]];
  if (missing >= 0) rule.push(say(`Call the missing digit x (position ${missing + 1}).`));
  const steps = [step("Write the check-digit rule", rule)];

  let total = 0;
  const rows: string[][] = [];
  let head: string[];
  if (kind === "card") {
    head = ["Position", "Digit", "Doubled?", "Value"];
    digits.forEach((dg, i) => {
      const dbl = doubled(n, i);
      if (dg === null) {
        rows.push([String(i + 1), "x", dbl ? "yes" : "no", dbl ? "f(x)" : "x"]);
        return;
      }
      const val = dbl ? luhn(dg) : dg;
      const shown = dbl ? (dg < 5 ? `2·${dg} = ${val}` : `2·${dg} ${MINUS} 9 = ${val}`) : String(dg);
      total += val;
      rows.push([String(i + 1), String(dg), dbl ? "yes" : "no", shown]);
    });
  } else {
    head = ["Position", "Digit", "Weight", "Value"];
    const w = weights(kind, n);
    digits.forEach((dg, i) => {
      if (dg === null) {
        rows.push([String(i + 1), "x", String(w[i]), termN(w[i], "x")]);
        return;
      }
      total += w[i] * dg;
      rows.push([
        String(i + 1),
        dg === 10 ? "X = 10" : String(dg),
        String(w[i]),
        w[i] === 1 ? String(dg) : `${w[i]}·${dg} = ${w[i] * dg}`,
      ]);
    });
  }
  steps.push(
    step(missing >= 0 ? "Add up the known values" : "Add up the values", [], { head, rows }, [
      eq(missing >= 0 ? `S = ${total}` : `total = ${total}`),
    ]),
  );

  if (missing < 0) {
    const valid = total % M === 0;
    const lines = [eq(`${total} ≡ ${total % M} (mod ${M})`)];
    let expect: string | null = null;
    if (valid) {
      lines.push(say(`The total is a multiple of ${M}, so this is a valid ${name}.`));
    } else {
      lines.push(say(`The total is not a multiple of ${M}, so this is not a valid ${name}.`));
      expect = (checkDigit(kind, raw.slice(0, -1) + "?").value as { digit: string }).digit;
      lines.push(say(`With the same first ${n - 1} digits, the check digit should be ${expect}.`));
    }
    steps.push(step("Check the total", lines));
    return solution(problem, valid ? `Valid ${name}` : `Not a valid ${name}`, {
      ok: valid,
      detail: valid ? `${total} ≡ 0 (mod ${M})` : `The check digit should be ${expect}.`,
      steps,
      value: { valid, digit: expect },
    });
  }

  const r = nmod(-total, M);
  let x: number;
  let added: number;
  if (kind === "card" && doubled(n, missing)) {
    steps.push(
      step("Set up the congruence", [
        say(`x is in a doubled position, so its value is f(x) = 2x when x ≤ 4, and 2x ${MINUS} 9 when x ≥ 5.`),
        eq(`f(x) + ${total} ≡ 0 (mod 10)`),
        eq(`f(x) ≡ ${MINUS}${total} ≡ ${r} (mod 10)`),
      ]),
    );
    const r9 = (r + 9) % 10;
    const low = [say("Case x ≤ 4, where f(x) = 2x:"), eq(`2x ≡ ${r} (mod 10)`)];
    const high = [say(`Case x ≥ 5, where f(x) = 2x ${MINUS} 9:`), eq(`2x ≡ ${r} + 9 ≡ ${r9} (mod 10)`)];
    if (r % 2 === 0) {
      x = r / 2;
      low.push(say(`gcd(2, 10) = 2 divides ${r}. Dividing by 2: x ≡ ${x} (mod 5), so x = ${x}.`));
      high.push(say(`gcd(2, 10) = 2 does not divide ${r9}: no solution in this case.`));
    } else {
      x = r9 / 2 + 5;
      low.push(say(`gcd(2, 10) = 2 does not divide ${r}: no solution in this case.`));
      high.push(
        say(`gcd(2, 10) = 2 divides ${r9}. Dividing by 2: x ≡ ${r9 / 2} (mod 5), and the digit ≥ 5 is x = ${x}.`),
      );
    }
    steps.push(step("Solve for x, one case at a time", [...low, ...high]));
    added = luhn(x);
  } else {
    const w = kind === "card" ? 1 : weights(kind, n)[missing];
    const wx = termN(w, "x");
    steps.push(
      step("Set up the linear congruence", [
        eq(`${wx} + ${total} ≡ 0 (mod ${M})`),
        eq(`${wx} ≡ ${MINUS}${total} ≡ ${r} (mod ${M})`),
      ]),
    );
    if (w === 1) {
      x = r;
      steps.push(step("Solve for x", [eq(`x ≡ ${r} (mod ${M})`)]));
    } else {
      let inv = 1;
      while ((w * inv) % M !== 1) inv++;
      x = (inv * r) % M;
      steps.push(
        step("Solve for x", [
          say(`gcd(${w}, ${M}) = 1, so ${w} has an inverse modulo ${M}:`),
          eq(`${w} · ${inv} = ${w * inv} ≡ 1 (mod ${M}), so ${w}⁻¹ ≡ ${inv}`),
          say("Multiply both sides by the inverse:"),
          eq(`x ≡ ${inv} · ${r} = ${inv * r} ≡ ${x} (mod ${M})`),
        ]),
      );
    }
    added = w * x;
  }

  let char: string;
  if (x === 10) {
    // only possible for ISBN-10
    if (missing !== n - 1) {
      steps.push(
        step("Conclusion", [
          say(`x would have to be 10, which isn't a single digit, so no digit fits position ${missing + 1}.`),
        ]),
      );
      return solution(problem, "No digit fits", {
        ok: false,
        detail: "The congruence needs x = 10, and only the check digit may be X.",
        steps,
        value: { valid: false, digit: null },
      });
    }
    char = "X";
  } else {
    char = String(x);
  }
  const full = raw.replace("?", char);
  steps.push(
    step("Answer", [
      say(char !== "X" ? `The missing digit is ${char}:` : "x = 10, written X:"),
      eq(full),
      say("Check:"),
      eq(`${total} + ${added} = ${total + added} ≡ 0 (mod ${M}) ✓`),
    ]),
  );
  return solution(problem, `Missing digit: ${char}`, {
    detail: `Full ${name}: ${full}`,
    steps,
    value: { valid: true, digit: char },
  });
}
