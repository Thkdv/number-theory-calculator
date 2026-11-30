"""Number theory engine with step-by-step working.

Each solver takes plain integers and returns a Solution: the answer plus the
numbered steps a student would write on paper. Input that can't be solved
raises InputError with a message meant for the user.

The website runs a TypeScript port of this file (web/src/engine). Both are
checked against the same cases in shared/cases.json.
"""

from __future__ import annotations

import re
from bisect import bisect_right
from dataclasses import dataclass, field
from math import gcd, isqrt, sqrt

MAX_FACTOR = 10**12  # prime test and factorization: trial division by primes up to 10^6
MAX_DIGITS = 18      # size limit for every other number
MAX_LIST = 10        # how many numbers GCD and LCM accept
TABLE_LIMIT = 12     # longer trial-division tables are shortened in the middle
MINUS = "−"


class InputError(ValueError):
    """The input can't be solved; the message says why, in plain words."""


# ---------------------------------------------------------------- results


@dataclass
class Line:
    text: str
    math: bool = False  # True for an equation (shown in a monospace font)


def say(text: str) -> Line:
    return Line(text)


def eq(text: str) -> Line:
    return Line(text, math=True)


@dataclass
class Table:
    head: list[str]
    rows: list[list[str]]


@dataclass
class Step:
    title: str
    lines: list[Line] = field(default_factory=list)
    table: Table | None = None
    after: list[Line] = field(default_factory=list)


@dataclass
class Solution:
    problem: str
    answer: str
    ok: bool = True  # False when there is no solution, or the code is not valid
    detail: str = ""
    steps: list[Step] = field(default_factory=list)
    value: object = None  # the result as plain data, for tests


# ---------------------------------------------------------------- formatting

_SUP = str.maketrans("0123456789", "⁰¹²³⁴⁵⁶⁷⁸⁹")
_SUB = str.maketrans("0123456789", "₀₁₂₃₄₅₆₇₈₉")


def fmt(n: int) -> str:
    """n with a real minus sign."""
    return f"{MINUS}{-n}" if n < 0 else str(n)


def par(n: int) -> str:
    """n in brackets when negative, for use inside a product."""
    return f"({fmt(n)})" if n < 0 else str(n)


def sup(n: int) -> str:
    return str(n).translate(_SUP)


def sub(n: int) -> str:
    return str(n).translate(_SUB)


def power_form(factors: dict[int, int]) -> str:
    """{2: 3, 3: 2, 5: 1} -> '2³ × 3² × 5'."""
    if not factors:
        return "1"
    return " × ".join(str(p) if e == 1 else f"{p}{sup(e)}" for p, e in sorted(factors.items()))


def term(c: int, var: str) -> str:
    """3, 'x' -> '3x';  1 -> 'x';  -1 -> '−x'."""
    if c == 1:
        return var
    if c == -1:
        return f"{MINUS}{var}"
    return f"{fmt(c)}{var}"


def linear_eq(a: int, b: int) -> str:
    """The left side of ax + by = c."""
    if a == 0:
        return term(b, "y")
    if b == 0:
        return term(a, "x")
    return f"{term(a, 'x')} {MINUS if b < 0 else '+'} {term(abs(b), 'y')}"


def linear_k(c0: int, m: int) -> str:
    """c0 + m·k, written the way people write it: '4 + 11k', '−5 − 14k', '−k'."""
    if m == 0:
        return fmt(c0)
    if c0 == 0:
        return term(m, "k")
    return f"{fmt(c0)} {MINUS if m < 0 else '+'} {term(abs(m), 'k')}"


def combo(*pairs: tuple[int, str]) -> str:
    """(4, '252'), (-5, '198') -> '4·252 − 5·198'."""
    out = ""
    for i, (c, f) in enumerate(pairs):
        if i == 0:
            out = f"{fmt(c)}·{f}"
        else:
            out += f" {MINUS if c < 0 else '+'} {abs(c)}·{f}"
    return out


# ---------------------------------------------------------------- input


def parse_int(text: str, name: str) -> int:
    """Read one whole number typed by a user. name is how errors refer to it."""
    t = text.strip().replace(MINUS, "-")
    if not t:
        raise InputError(f"Enter {name}.")
    if not re.fullmatch(r"[+-]?[0-9]+", t):
        raise InputError(f"{name[0].upper()}{name[1:]} must be a whole number, like 42 or {MINUS}7.")
    if len(t.lstrip("+-").lstrip("0")) > MAX_DIGITS:
        raise InputError(f"{name[0].upper()}{name[1:]} is too long: use at most {MAX_DIGITS} digits.")
    return int(t)


def parse_list(text: str) -> list[int]:
    """Read numbers separated by commas or spaces."""
    parts = [p for p in re.split(r"[\s,;]+", text.strip()) if p]
    return [parse_int(p, f"“{p}”") for p in parts]


def _check(n: int, name: str) -> None:
    if abs(n) >= 10**MAX_DIGITS:
        raise InputError(f"{name} is too long: use at most {MAX_DIGITS} digits.")


def _check_list(nums: list[int], least: int = 2) -> None:
    if len(nums) < least:
        raise InputError("Enter at least one number." if least == 1 else "Enter at least two numbers.")
    if len(nums) > MAX_LIST:
        raise InputError(f"Enter at most {MAX_LIST} numbers.")
    for n in nums:
        _check(n, "Each number")


# ---------------------------------------------------------------- primes

_primes: list[int] = []
_sieved = 1


def primes_up_to(limit: int) -> list[int]:
    """All primes p <= limit (sieve of Eratosthenes, cached)."""
    global _primes, _sieved
    if limit > _sieved:
        sieve = bytearray([1]) * (limit + 1)
        sieve[0] = sieve[1] = 0
        for i in range(2, isqrt(limit) + 1):
            if sieve[i]:
                sieve[i * i :: i] = bytes(len(range(i * i, limit + 1, i)))
        _primes = [i for i in range(limit + 1) if sieve[i]]
        _sieved = limit
    return _primes[: bisect_right(_primes, limit)]


def _ladder(n: int) -> tuple[list[tuple[int, int]], dict[int, int]]:
    """Repeated division of n > 1: the (number, prime) divisions and the exponents."""
    divisions: list[tuple[int, int]] = []
    factors: dict[int, int] = {}
    m = n
    for p in primes_up_to(isqrt(n)):
        if p * p > m:
            break
        while m % p == 0:
            divisions.append((m, p))
            factors[p] = factors.get(p, 0) + 1
            m //= p
    if m > 1:
        divisions.append((m, m))
        factors[m] = factors.get(m, 0) + 1
    return divisions, factors


def _trial_row(n: int, p: int) -> list[str]:
    q, r = divmod(n, p)
    return [str(p), f"{n} = {p} · {q} + {r}", str(r)]


def prime_check(n: int) -> Solution:
    """1. Is n prime or composite? Trial division by the primes up to √n."""
    if not 0 <= n <= MAX_FACTOR:
        raise InputError("Enter a whole number from 0 to 1,000,000,000,000.")
    problem = f"Is {n} prime or composite?"
    if n < 2:
        return Solution(
            problem,
            f"{n} is neither prime nor composite",
            detail="Only integers greater than 1 are prime or composite.",
            steps=[
                Step(
                    "Use the definitions",
                    [
                        say("A prime is an integer p > 1 whose only positive divisors are 1 and p."),
                        say("A composite is an integer greater than 1 that is not prime."),
                        say(f"{n} is not greater than 1, so it is neither."),
                    ],
                )
            ],
            value={"prime": None, "factor": None},
        )

    limit = isqrt(n)
    root = f"√{n} = {limit}" if limit * limit == n else f"√{n} ≈ {sqrt(n):.2f}"
    steps = [
        Step(
            "Find how far to test",
            [
                say(f"If {n} is composite, it has a prime divisor p ≤ √{n}."),
                eq(root),
                say(
                    f"So only the primes up to {limit} need testing."
                    if limit >= 2
                    else "No prime is that small, so there is nothing to test."
                ),
            ],
        )
    ]

    tested: list[int] = []
    factor = None
    for p in primes_up_to(limit):
        tested.append(p)
        if n % p == 0:
            factor = p
            break

    if tested:
        if len(tested) <= TABLE_LIMIT:
            rows = [_trial_row(n, p) for p in tested]
        else:
            hidden = len(tested) - 9
            rows = (
                [_trial_row(n, p) for p in tested[:6]]
                + [["⋮", f"{hidden} more primes, none of them divide {n}", "⋮"]]
                + [_trial_row(n, p) for p in tested[-3:]]
            )
        steps.append(
            Step(
                "Divide by each prime in turn",
                [say("Stop as soon as a prime leaves remainder 0.")],
                Table(["p", f"{n} = p · q + r", "r"], rows),
            )
        )

    if factor:
        q = n // factor
        steps.append(
            Step(
                "Conclusion",
                [
                    eq(f"{n} = {factor} × {q}"),
                    say(f"{factor} divides {n}, so {n} has a divisor other than 1 and itself: it is composite."),
                ],
            )
        )
        return Solution(
            problem,
            f"{n} is composite",
            detail=f"Smallest prime factor: {factor}  ({n} = {factor} × {q})",
            steps=steps,
            value={"prime": False, "factor": factor},
        )

    steps.append(
        Step(
            "Conclusion",
            [
                say(f"No prime p ≤ {limit} divides {n}." if tested else f"There is no prime p ≤ √{n} to test."),
                say(f"So {n} is prime: its only positive divisors are 1 and {n}."),
            ],
        )
    )
    return Solution(
        problem,
        f"{n} is prime",
        detail=f"Its only positive divisors are 1 and {n}.",
        steps=steps,
        value={"prime": True, "factor": None},
    )


def prime_factorization(n: int) -> Solution:
    """2. Write n as a product of primes, by repeated division."""
    if not 2 <= n <= MAX_FACTOR:
        raise InputError("Enter a whole number from 2 to 1,000,000,000,000.")
    divisions, factors = _ladder(n)
    pf = power_form(factors)
    steps = [
        Step(
            "Divide by primes, smallest first",
            [
                say("Divide by 2 as many times as you can, then by 3, then 5, and so on."),
                say("Once p² is bigger than what is left, what is left is itself prime."),
            ],
            Table(["Number", "÷ prime", "= quotient"], [[str(m), str(p), str(m // p)] for m, p in divisions]),
        )
    ]
    if len(divisions) == 1:
        steps.append(Step("Conclusion", [say(f"{n} is prime, so its factorization is just {n}.")]))
        detail = f"{n} is prime."
    else:
        steps.append(
            Step("Multiply the primes back together", [eq(f"{n} = " + " × ".join(str(p) for _, p in divisions))])
        )
        if any(e > 1 for e in factors.values()):
            steps.append(Step("Group repeated primes with exponents", [eq(f"{n} = {pf}")]))
        detail = "Distinct prime factors: " + ", ".join(str(p) for p in sorted(factors))
    return Solution(
        f"Prime factorization of {n}",
        f"{n} = {pf}",
        detail=detail,
        steps=steps,
        value=[[p, e] for p, e in sorted(factors.items())],
    )


# ---------------------------------------------------------------- Euclid


def _euclid_rows(a: int, b: int) -> list[tuple[int, int, int, int]]:
    """For a >= b >= 0: the divisions a = b·q + r, until r = 0."""
    rows = []
    while b:
        q, r = divmod(a, b)
        rows.append((a, b, q, r))
        a, b = b, r
    return rows


def _euclid_lines(a: int, b: int, conclude: bool = True) -> list[Line]:
    """The Euclidean algorithm for a >= b >= 0 (not both 0), as equations."""
    if b == 0:
        return [say(f"gcd({a}, 0) = {a}, because every integer divides 0.")]
    rows = _euclid_rows(a, b)
    lines = [eq(f"{x} = {y} · {q} + {r}") for x, y, q, r in rows]
    if conclude:
        d = rows[-1][1]
        if len(rows) == 1:
            lines.append(say(f"{b} divides {a} exactly, so gcd({a}, {b}) = {d}."))
        else:
            lines.append(say(f"The last non-zero remainder is {d}, so gcd({a}, {b}) = {d}."))
    return lines


def _back_substitute(x: int, y: int) -> tuple[int, int, list[Line]]:
    """For x >= y > 0: s and t with s·x + t·y = gcd(x, y), and the working."""
    rows = _euclid_rows(x, y)
    d = rows[-1][1]
    if len(rows) == 1:
        return 0, 1, [say(f"{y} divides {x}, so"), eq(f"{d} = 0·{x} + 1·{y}")]
    lines = [say("Rewrite each division except the last so it isolates the remainder:")]
    lines += [eq(f"{r} = {p} {MINUS} {q}·{s}") for p, s, q, r in rows[:-1]]
    lines.append(say("Start from the last of these and substitute upward:"))
    p, s, q, _ = rows[-2]
    cu, cv, u, v = 1, -q, p, s  # d = cu·u + cv·v
    lines.append(eq(f"{d} = {combo((cu, str(u)), (cv, str(v)))}"))
    for p, s, q, _ in reversed(rows[:-2]):
        # v is this row's remainder: v = p − q·s, and u == s
        lines.append(eq(f"= {combo((cu, str(u)), (cv, f'({p} {MINUS} {q}·{s})'))}"))
        cu, cv, u, v = cv, cu - cv * q, p, s
        lines.append(eq(f"= {combo((cu, str(u)), (cv, str(v)))}"))
    return cu, cv, lines


def euclidean_algorithm(a: int, b: int) -> Solution:
    """5. gcd(a, b) by the Euclidean algorithm, every division shown."""
    _check(a, "a")
    _check(b, "b")
    if a == 0 and b == 0:
        raise InputError("gcd(0, 0) is undefined: enter at least one non-zero number.")
    label = f"gcd({fmt(a)}, {fmt(b)})"
    x, y = abs(a), abs(b)
    steps: list[Step] = []
    setup: list[Line] = []
    if a < 0 or b < 0:
        setup += [say("Signs don't change divisors, so use absolute values."), eq(f"{label} = gcd({x}, {y})")]
    if x < y:
        setup += [say("Put the larger number first."), eq(f"gcd({x}, {y}) = gcd({y}, {x})")]
        x, y = y, x
    if setup:
        steps.append(Step("Set up", setup))

    if y == 0:
        steps.append(Step("Divide", [say(f"The second number is 0, and every integer divides 0, so gcd({x}, 0) = {x}.")]))
        return Solution(
            f"{label} by the Euclidean algorithm",
            f"{label} = {x}",
            detail="No division needed.",
            steps=steps,
            value={"gcd": x, "quotients": []},
        )

    rows = _euclid_rows(x, y)
    d = rows[-1][1]
    steps.append(
        Step(
            "Divide, then divide the divisor by the remainder",
            [say("Write a = b · q + r with 0 ≤ r < b. Repeat with b and r until the remainder is 0.")],
            Table(
                ["Step", "a = b · q + r", "q", "r"],
                [[str(i), f"{p} = {s} · {q} + {r}", str(q), str(r)] for i, (p, s, q, r) in enumerate(rows, 1)],
            ),
        )
    )
    chain = " = ".join([f"gcd({p}, {s})" for p, s, _, _ in rows] + [f"gcd({d}, 0)", str(d)])
    steps.append(
        Step(
            "Read off the GCD",
            [
                say("Each division keeps the GCD the same, because gcd(a, b) = gcd(b, r):"),
                eq(chain),
                say(
                    f"The last non-zero remainder is {d}, so the GCD is {d}."
                    if len(rows) > 1
                    else f"{y} divides {x} exactly, so the GCD is {d}."
                ),
            ],
        )
    )
    n = len(rows)
    return Solution(
        f"{label} by the Euclidean algorithm",
        f"{label} = {d}",
        detail=f"Found in {n} division{'s' if n != 1 else ''}.",
        steps=steps,
        value={"gcd": d, "quotients": [q for _, _, q, _ in rows]},
    )


# ---------------------------------------------------------------- GCD and LCM


def _factor_table(vals: list[int]) -> tuple[list[dict[int, int]], Table]:
    facts = [_ladder(v)[1] if v > 1 else {} for v in vals]
    return facts, Table(["Number", "Prime factorization"], [[str(v), power_form(f)] for v, f in zip(vals, facts)])


def gcd_many(nums: list[int]) -> Solution:
    """3. GCD of one or more integers: Euclid pair by pair, checked by prime factorization."""
    _check_list(nums, least=1)
    if all(n == 0 for n in nums):
        raise InputError("The GCD of zeros is undefined: enter at least one non-zero number.")
    label = f"gcd({', '.join(fmt(n) for n in nums)})"
    vals = [abs(n) for n in nums]
    steps: list[Step] = []

    if len(nums) == 1:
        n, v = nums[0], vals[0]
        lines: list[Line] = []
        if n < 0:
            lines += [say("Signs don't change divisors, so use the absolute value."), eq(f"{label} = gcd({v})")]
        lines.append(say(f"With one number, the greatest common divisor is its largest divisor: {v} itself."))
        return Solution(
            label,
            f"{label} = {v}",
            detail=f"{v} is the largest integer that divides {fmt(n)}.",
            steps=[Step("Only one number", lines)],
            value=v,
        )

    simplify: list[Line] = []
    if any(n < 0 for n in nums):
        simplify.append(say("Signs don't change divisors, so use absolute values."))
    if 0 in vals:
        simplify.append(say("Every integer divides 0, so gcd(a, 0) = a: drop the zeros."))
        vals = [v for v in vals if v]
    if simplify:
        rest = str(vals[0]) if len(vals) == 1 else f"gcd({', '.join(map(str, vals))})"
        simplify.append(eq(f"{label} = {rest}"))
        steps.append(Step("Simplify", simplify))
    if len(vals) == 1:
        return Solution(label, f"{label} = {vals[0]}", steps=steps, value=vals[0])

    if len(vals) > 2:
        steps.append(
            Step(
                "Work two numbers at a time",
                [
                    say("Find the GCD of the first two numbers, then combine it with the next number, and so on:"),
                    eq("gcd(a, b, c) = gcd(gcd(a, b), c)"),
                ],
            )
        )
    g = vals[0]
    for i, v in enumerate(vals[1:], start=2):
        x, y = max(g, v), min(g, v)
        lines = [say(f"Put the larger number first: gcd({g}, {v}) = gcd({x}, {y}).")] if g < v else []
        lines += _euclid_lines(x, y)
        g = gcd(x, y)
        steps.append(Step(f"Euclidean algorithm: gcd({x}, {y})", lines))
        if g == 1 and i < len(vals):
            steps.append(
                Step(
                    "Stop early",
                    [say("The GCD so far is 1, and gcd(1, n) = 1 for every n, so the other numbers can't change it.")],
                )
            )
            break

    if all(v <= MAX_FACTOR for v in vals):
        facts, table = _factor_table(vals)
        common = {p: min(f[p] for f in facts) for p in facts[0] if all(p in f for f in facts)}
        after = [say("Keep the primes that appear in every number, each with its smallest exponent.")]
        if common:
            form = power_form(common)
            after.append(eq(f"gcd = {form}" if form == str(g) else f"gcd = {form} = {g}"))
        else:
            after.append(say("No prime appears in all of them, so the GCD is 1."))
        steps.append(Step("Check with prime factorization", table=table, after=after))

    if g == 1:
        detail = "They are relatively prime." if len(vals) == 2 else "No integer greater than 1 divides all of them."
    else:
        detail = f"{g} is the largest integer that divides all of them."
    return Solution(label, f"{label} = {g}", detail=detail, steps=steps, value=g)


def lcm_many(nums: list[int]) -> Solution:
    """4. LCM of two or more non-zero integers: a·b ÷ gcd(a, b) pair by pair, checked by factorization."""
    _check_list(nums)
    if 0 in nums:
        raise InputError("The LCM is only defined for non-zero numbers: remove the 0.")
    label = f"lcm({', '.join(fmt(n) for n in nums)})"
    vals = [abs(n) for n in nums]
    steps: list[Step] = []
    if any(n < 0 for n in nums):
        steps.append(
            Step(
                "Simplify",
                [
                    say("Signs don't change multiples, so use absolute values."),
                    eq(f"{label} = lcm({', '.join(map(str, vals))})"),
                ],
            )
        )
    if len(vals) > 2:
        steps.append(
            Step(
                "Work two numbers at a time",
                [
                    say("Find the LCM of the first two numbers, then combine it with the next number, and so on:"),
                    eq("lcm(a, b, c) = lcm(lcm(a, b), c)"),
                ],
            )
        )
    lines = [say("For two numbers, lcm(a, b) = a × b ÷ gcd(a, b). Each GCD comes from the Euclidean algorithm.")]
    l = vals[0]
    for v in vals[1:]:
        g = gcd(l, v)
        new = l * v // g
        lines.append(eq(f"lcm({l}, {v}) = {l} × {v} ÷ gcd({l}, {v}) = {l * v} ÷ {g} = {new}"))
        l = new
    steps.append(Step("Use lcm(a, b) = a × b ÷ gcd(a, b)", lines))

    if all(v <= MAX_FACTOR for v in vals):
        facts, table = _factor_table(vals)
        most: dict[int, int] = {}
        for f in facts:
            for p, e in f.items():
                most[p] = max(most.get(p, 0), e)
        form = power_form(most)
        steps.append(
            Step(
                "Check with prime factorization",
                table=table,
                after=[
                    say("Take every prime that appears, each with its largest exponent."),
                    eq(f"lcm = {form}" if form == str(l) else f"lcm = {form} = {l}"),
                ],
            )
        )
    return Solution(
        label,
        f"{label} = {l}",
        detail=f"{l} is the smallest positive integer that all of them divide.",
        steps=steps,
        value=l,
    )


# ---------------------------------------------------------------- equations


def linear_diophantine(a: int, b: int, c: int) -> Solution:
    """6. All integer solutions of ax + by = c, if there are any."""
    for n, name in ((a, "a"), (b, "b"), (c, "c")):
        _check(n, name)
    if a == 0 and b == 0:
        raise InputError("a and b can't both be 0.")
    problem = f"Solve {linear_eq(a, b)} = {fmt(c)} in integers"
    x, y = abs(a), abs(b)
    big, small = max(x, y), min(x, y)
    d = gcd(x, y)
    steps: list[Step] = []

    lines: list[Line] = []
    if a < 0 or b < 0:
        lines.append(say(f"Work with |a| = {x} and |b| = {y}; the signs come back in step 3."))
    lines += _euclid_lines(big, small)
    steps.append(Step(f"Find d = gcd({x}, {y})", lines))

    q, r = divmod(c, d)
    if r:
        steps.append(
            Step(
                "Check that d divides c",
                [
                    say(f"ax + by is always a multiple of d = {d}, so c has to be one too."),
                    eq(f"{fmt(c)} = {d} · {par(q)} + {r}"),
                    say(f"The remainder is {r}, so {d} ∤ {fmt(c)}: there are no integer solutions."),
                ],
            )
        )
        return Solution(
            problem,
            "No integer solutions",
            ok=False,
            detail=f"gcd({x}, {y}) = {d} does not divide {fmt(c)}.",
            steps=steps,
            value=None,
        )
    steps.append(
        Step("Check that d divides c", [eq(f"{fmt(c)} = {d} · {par(q)}"), say(f"{d} | {fmt(c)}, so integer solutions exist.")])
    )

    if small == 0:
        s_big, t_small = 1, 0
        lines = [say(f"One coefficient is 0, so d = {big} directly:"), eq(f"{d} = 1·{big} + 0·0")]
    else:
        s_big, t_small, lines = _back_substitute(big, small)
    sx, sy = (s_big, t_small) if x >= y else (t_small, s_big)
    u = sx if a >= 0 else -sx
    v = sy if b >= 0 else -sy
    if a < 0 or b < 0:
        lines.append(say("Put the signs back: a negative coefficient flips the sign of its multiplier."))
    lines.append(say("So:"))
    lines.append(eq(f"{d} = {par(a)}·{par(u)} + {par(b)}·{par(v)}"))
    steps.append(Step(f"Write {d} as a combination of {x} and {y} (back-substitution)", lines))

    k = c // d
    x0, y0 = u * k, v * k
    steps.append(
        Step(
            f"Multiply by c ÷ d = {fmt(k)}",
            [
                say("Scaling both multipliers by c ÷ d gives one solution:"),
                eq(f"x₀ = {par(u)} · {par(k)} = {fmt(x0)}"),
                eq(f"y₀ = {par(v)} · {par(k)} = {fmt(y0)}"),
                say("Check:"),
                eq(f"{par(a)}·{par(x0)} + {par(b)}·{par(y0)} = {fmt(a * x0)} + {par(b * y0)} = {fmt(c)} ✓"),
            ],
        )
    )

    dx, dy = b // d, -(a // d)
    gx, gy = linear_k(x0, dx), linear_k(y0, dy)
    steps.append(
        Step(
            "Write every solution",
            [
                say("Adding b/d to x and subtracting a/d from y keeps ax + by the same, so all solutions are"),
                eq(f"x = x₀ + (b/d)·k = {gx}"),
                eq(f"y = y₀ {MINUS} (a/d)·k = {gy}"),
                say("for any integer k. A few of them:"),
            ],
            Table(["k", "x", "y"], [[fmt(t), fmt(x0 + dx * t), fmt(y0 + dy * t)] for t in range(-2, 3)]),
        )
    )
    return Solution(
        problem,
        f"x = {gx},  y = {gy}",
        detail=f"k is any integer. For k = 0: x = {fmt(x0)}, y = {fmt(y0)}.",
        steps=steps,
        value={"d": d, "x0": x0, "y0": y0, "dx": dx, "dy": dy},
    )


def linear_congruence(a: int, b: int, m: int) -> Solution:
    """7. Solve ax ≡ b (mod m) for x."""
    for n, name in ((a, "a"), (b, "b"), (m, "m")):
        _check(n, name)
    if m < 2:
        raise InputError("The modulus m must be 2 or more.")
    problem = f"Solve {term(a, 'x')} ≡ {fmt(b)} (mod {m})"
    steps: list[Step] = []

    a1, b1 = a % m, b % m
    if a1 != a or b1 != b:
        lines = [say("Replace a and b by their remainders mod m. This doesn't change the solutions.")]
        if a1 != a:
            lines.append(eq(f"{fmt(a)} ≡ {a1} (mod {m})"))
        if b1 != b:
            lines.append(eq(f"{fmt(b)} ≡ {b1} (mod {m})"))
        lines.append(eq(f"{term(a1, 'x')} ≡ {b1} (mod {m})"))
        steps.append(Step("Reduce a and b modulo m", lines))

    if a1 == 0:
        if b1 == 0:
            steps.append(
                Step("The x term vanishes", [say(f"0·x ≡ 0 for every x, and b ≡ 0, so 0 ≡ 0 (mod {m}) always holds.")])
            )
            return Solution(
                problem,
                "Every integer x is a solution",
                detail=f"All {m} residues 0, 1, …, {m - 1} work.",
                steps=steps,
                value={"d": m, "x0": 0, "modulus": 1},
            )
        steps.append(
            Step("The x term vanishes", [say(f"0·x ≡ 0 for every x, but b ≡ {b1}, and 0 ≢ {b1} (mod {m}).")])
        )
        return Solution(
            problem, "No solution", ok=False, detail=f"The left side is always 0 (mod {m}).", steps=steps, value=None
        )

    d = gcd(a1, m)
    steps.append(Step(f"Find d = gcd({a1}, {m})", _euclid_lines(m, a1)))
    gcd_step = len(steps)

    if b1 % d:
        steps.append(
            Step(
                "Check that d divides b",
                [
                    say("ax ≡ b (mod m) has a solution only when d divides b."),
                    eq(f"{b1} = {d} · {b1 // d} + {b1 % d}"),
                    say(f"{d} ∤ {b1}, so there is no solution."),
                ],
            )
        )
        return Solution(
            problem, "No solution", ok=False, detail=f"gcd({a1}, {m}) = {d} does not divide {b1}.", steps=steps, value=None
        )
    if d == 1:
        steps.append(
            Step("Check that d divides b", [say(f"d = 1 divides every b, so there is exactly one solution modulo {m}.")])
        )
    else:
        steps.append(
            Step(
                "Check that d divides b",
                [eq(f"{b1} = {d} · {b1 // d}"), say(f"{d} | {b1}, so there are exactly {d} solutions modulo {m}.")],
            )
        )

    a2, b2, m2 = a1 // d, b1 // d, m // d
    if d > 1:
        steps.append(
            Step(
                "Divide a, b and m by d",
                [eq(f"{term(a1, 'x')} ≡ {b1} (mod {m})  →  {term(a2, 'x')} ≡ {b2} (mod {m2})")],
            )
        )

    if a2 == 1:
        x0 = b2
        steps.append(Step("Solve", [say("The coefficient of x is already 1:"), eq(f"x ≡ {b2} (mod {m2})")]))
    else:
        s, t, back = _back_substitute(m2, a2)
        inv = t % m2
        if d > 1:
            head = [say(f"Euclidean algorithm for gcd({m2}, {a2}) = 1:")] + _euclid_lines(m2, a2, conclude=False)
        else:
            head = [say(f"Use the divisions from step {gcd_step}.")]
        tail = [say(f"The multiple of {m2} is 0 mod {m2}, so {fmt(t)}·{a2} ≡ 1 (mod {m2}).")]
        if inv != t:
            tail.append(eq(f"{fmt(t)} ≡ {inv} (mod {m2})"))
        tail += [eq(f"{a2}⁻¹ ≡ {inv} (mod {m2})"), eq(f"Check: {a2} · {inv} = {a2 * inv} ≡ 1 (mod {m2}) ✓")]
        steps.append(Step(f"Find the inverse of {a2} modulo {m2}", head + back + tail))
        x0 = inv * b2 % m2
        steps.append(
            Step(
                "Multiply both sides by the inverse",
                [eq(f"x ≡ {inv} · {b2} = {inv * b2} ≡ {x0} (mod {m2})")],
            )
        )

    shown = ", ".join(str(x0 + i * m2) for i in range(min(d, 12))) + (", …" if d > 12 else "")
    if d > 1:
        steps.append(
            Step(
                f"List the {d} solutions modulo {m}",
                [say(f"Add {m2} again and again to get every solution from 0 to {m - 1}:"), eq(f"x ≡ {shown} (mod {m})")],
            )
        )
    q = a1 * x0 // m
    steps.append(Step("Check", [eq(f"{a1} · {x0} = {a1 * x0} = {m} · {q} + {b1} ≡ {b1} (mod {m}) ✓")]))

    if d == 1:
        detail = f"The only solution modulo {m}."
    elif d <= 12:
        detail = f"{d} solutions modulo {m}: x ≡ {shown}"
    else:
        detail = f"{d} solutions modulo {m}: x = {x0} + {m2}k"
    return Solution(problem, f"x ≡ {x0} (mod {m2})", detail=detail, steps=steps, value={"d": d, "x0": x0, "modulus": m2})


# ---------------------------------------------------------------- check digits

CODES = {
    "upc": ("UPC-A", 12, 10),
    "isbn10": ("ISBN-10", 10, 11),
    "isbn13": ("ISBN-13", 13, 10),
    "card": ("credit card number", 0, 10),  # Luhn; any length from 2 to 19
}

_RULES = {
    "upc": [
        eq("3x₁ + x₂ + 3x₃ + x₄ + ⋯ + 3x₁₁ + x₁₂ ≡ 0 (mod 10)"),
        say("Odd positions have weight 3, even positions weight 1."),
    ],
    "isbn10": [
        eq("1x₁ + 2x₂ + 3x₃ + ⋯ + 10x₁₀ ≡ 0 (mod 11)"),
        say("Position i has weight i. A check digit of 10 is written X."),
    ],
    "isbn13": [
        eq("x₁ + 3x₂ + x₃ + 3x₄ + ⋯ + 3x₁₂ + x₁₃ ≡ 0 (mod 10)"),
        say("Odd positions have weight 1, even positions weight 3."),
    ],
    "card": [
        say(
            "Luhn rule: starting from the rightmost digit (the check digit), double every second digit, "
            "and subtract 9 from any double above 9. Then add everything up:"
        ),
        eq("total ≡ 0 (mod 10)"),
    ],
}


def _weights(kind: str, n: int) -> list[int]:
    if kind == "upc":
        return [3 if i % 2 == 0 else 1 for i in range(n)]
    if kind == "isbn13":
        return [1 if i % 2 == 0 else 3 for i in range(n)]
    return list(range(1, n + 1))  # isbn10


def _doubled(n: int, i: int) -> bool:
    """Luhn: is digit i (0-based from the left) in a doubled position?"""
    return (n - i) % 2 == 0


def _luhn(digit: int) -> int:
    return 2 * digit if digit < 5 else 2 * digit - 9


def check_digit(kind: str, code: str) -> Solution:
    """7 (application). Validate a UPC, ISBN or card number, or find its one missing digit (?)."""
    if kind not in CODES:
        raise InputError("Choose UPC-A, ISBN-10, ISBN-13 or credit card.")
    name, length, mod = CODES[kind]
    raw = re.sub(r"[\s-]", "", code).upper()
    if not raw:
        raise InputError("Enter the code's digits.")
    stray = re.sub(r"[0-9?X]", "", raw)
    if stray:
        raise InputError(f"Use digits only, and ? for a missing digit (found “{stray[0]}”).")
    if "X" in raw and not (kind == "isbn10" and raw.index("X") == len(raw) - 1):
        raise InputError("X is only allowed as the last character of an ISBN-10.")
    if raw.count("?") > 1:
        raise InputError("Only one digit can be missing: use a single ?.")
    if length and len(raw) != length:
        article = "An" if name.startswith("I") else "A"
        raise InputError(f"{article} {name} has {length} digits; you entered {len(raw)}.")
    if not length and not 2 <= len(raw) <= 19:
        raise InputError("A card number has between 2 and 19 digits.")

    digits = [None if ch == "?" else 10 if ch == "X" else int(ch) for ch in raw]
    n = len(digits)
    missing = raw.find("?")
    problem = f"Find the missing digit: {name} {raw}" if missing >= 0 else f"Is {raw} a valid {name}?"
    rule = list(_RULES[kind])
    if missing >= 0:
        rule.append(say(f"Call the missing digit x (position {missing + 1})."))
    steps = [Step("Write the check-digit rule", rule)]

    total = 0
    rows = []
    if kind == "card":
        head = ["Position", "Digit", "Doubled?", "Value"]
        for i, dg in enumerate(digits):
            dbl = _doubled(n, i)
            if dg is None:
                rows.append([str(i + 1), "x", "yes" if dbl else "no", "f(x)" if dbl else "x"])
                continue
            val = _luhn(dg) if dbl else dg
            shown = (f"2·{dg} = {val}" if dg < 5 else f"2·{dg} {MINUS} 9 = {val}") if dbl else str(dg)
            total += val
            rows.append([str(i + 1), str(dg), "yes" if dbl else "no", shown])
    else:
        head = ["Position", "Digit", "Weight", "Value"]
        w = _weights(kind, n)
        for i, dg in enumerate(digits):
            if dg is None:
                rows.append([str(i + 1), "x", str(w[i]), term(w[i], "x")])
                continue
            total += w[i] * dg
            rows.append(
                [str(i + 1), "X = 10" if dg == 10 else str(dg), str(w[i]), str(dg) if w[i] == 1 else f"{w[i]}·{dg} = {w[i] * dg}"]
            )
    steps.append(
        Step(
            "Add up the known values" if missing >= 0 else "Add up the values",
            table=Table(head, rows),
            after=[eq(f"S = {total}" if missing >= 0 else f"total = {total}")],
        )
    )

    if missing < 0:
        valid = total % mod == 0
        lines = [eq(f"{total} ≡ {total % mod} (mod {mod})")]
        expect = None
        if valid:
            lines.append(say(f"The total is a multiple of {mod}, so this is a valid {name}."))
        else:
            lines.append(say(f"The total is not a multiple of {mod}, so this is not a valid {name}."))
            expect = check_digit(kind, raw[:-1] + "?").value["digit"]
            lines.append(say(f"With the same first {n - 1} digits, the check digit should be {expect}."))
        steps.append(Step("Check the total", lines))
        return Solution(
            problem,
            f"Valid {name}" if valid else f"Not a valid {name}",
            ok=valid,
            detail=f"{total} ≡ 0 (mod {mod})" if valid else f"The check digit should be {expect}.",
            steps=steps,
            value={"valid": valid, "digit": expect},
        )

    r = (-total) % mod
    if kind == "card" and _doubled(n, missing):
        steps.append(
            Step(
                "Set up the congruence",
                [
                    say(f"x is in a doubled position, so its value is f(x) = 2x when x ≤ 4, and 2x {MINUS} 9 when x ≥ 5."),
                    eq(f"f(x) + {total} ≡ 0 (mod 10)"),
                    eq(f"f(x) ≡ {MINUS}{total} ≡ {r} (mod 10)"),
                ],
            )
        )
        r9 = (r + 9) % 10
        low = [say("Case x ≤ 4, where f(x) = 2x:"), eq(f"2x ≡ {r} (mod 10)")]
        high = [say(f"Case x ≥ 5, where f(x) = 2x {MINUS} 9:"), eq(f"2x ≡ {r} + 9 ≡ {r9} (mod 10)")]
        if r % 2 == 0:
            x = r // 2
            low.append(say(f"gcd(2, 10) = 2 divides {r}. Dividing by 2: x ≡ {x} (mod 5), so x = {x}."))
            high.append(say(f"gcd(2, 10) = 2 does not divide {r9}: no solution in this case."))
        else:
            x = r9 // 2 + 5
            low.append(say(f"gcd(2, 10) = 2 does not divide {r}: no solution in this case."))
            high.append(say(f"gcd(2, 10) = 2 divides {r9}. Dividing by 2: x ≡ {r9 // 2} (mod 5), and the digit ≥ 5 is x = {x}."))
        steps.append(Step("Solve for x, one case at a time", low + high))
        added = _luhn(x)
    else:
        w = 1 if kind == "card" else _weights(kind, n)[missing]
        wx = term(w, "x")
        steps.append(
            Step(
                "Set up the linear congruence",
                [eq(f"{wx} + {total} ≡ 0 (mod {mod})"), eq(f"{wx} ≡ {MINUS}{total} ≡ {r} (mod {mod})")],
            )
        )
        if w == 1:
            x = r
            steps.append(Step("Solve for x", [eq(f"x ≡ {r} (mod {mod})")]))
        else:
            inv = pow(w, -1, mod)
            x = inv * r % mod
            steps.append(
                Step(
                    "Solve for x",
                    [
                        say(f"gcd({w}, {mod}) = 1, so {w} has an inverse modulo {mod}:"),
                        eq(f"{w} · {inv} = {w * inv} ≡ 1 (mod {mod}), so {w}⁻¹ ≡ {inv}"),
                        say("Multiply both sides by the inverse:"),
                        eq(f"x ≡ {inv} · {r} = {inv * r} ≡ {x} (mod {mod})"),
                    ],
                )
            )
        added = w * x

    if x == 10:  # only possible for ISBN-10
        if missing != n - 1:
            steps.append(
                Step("Conclusion", [say(f"x would have to be 10, which isn't a single digit, so no digit fits position {missing + 1}.")])
            )
            return Solution(
                problem,
                "No digit fits",
                ok=False,
                detail="The congruence needs x = 10, and only the check digit may be X.",
                steps=steps,
                value={"valid": False, "digit": None},
            )
        char = "X"
    else:
        char = str(x)
    full = raw.replace("?", char)
    steps.append(
        Step(
            "Answer",
            [
                say(f"The missing digit is {char}:" if char != "X" else "x = 10, written X:"),
                eq(full),
                say("Check:"),
                eq(f"{total} + {added} = {total + added} ≡ 0 (mod {mod}) ✓"),
            ],
        )
    )
    return Solution(
        problem,
        f"Missing digit: {char}",
        detail=f"Full {name}: {full}",
        steps=steps,
        value={"valid": True, "digit": char},
    )
