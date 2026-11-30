import math
import random

import pytest

import cases
import number_theory as nt

rng = random.Random(2026)


def is_prime(n: int) -> bool:
    return n > 1 and all(n % d for d in range(2, math.isqrt(n) + 1))


# ---------------------------------------------------------------- shared cases


@pytest.mark.parametrize("case", cases.load(), ids=lambda c: f"{c['tool']}-{c['input']}")
def test_shared_cases(case):
    assert cases.outcome(case["tool"], case["input"]) == case["expect"]


# ---------------------------------------------------------------- 1. prime / composite


def test_prime_matches_brute_force():
    for n in range(0, 600):
        value = nt.prime_check(n).value
        if n < 2:
            assert value["prime"] is None
        else:
            assert value["prime"] == is_prime(n), n
            if not value["prime"]:
                assert value["factor"] == min(p for p in range(2, n) if n % p == 0)


def test_large_numbers():
    assert nt.prime_check(999_999_999_989).value["prime"] is True  # largest prime below 10^12
    assert nt.prime_check(999_983 * 1_000_003).value == {"prime": False, "factor": 999_983}
    assert nt.prime_check(10**12).value == {"prime": False, "factor": 2}


def test_long_trial_tables_are_shortened():
    table = nt.prime_check(1_000_000_007).steps[1].table
    assert len(table.rows) == 10 and table.rows[6][0] == "⋮"


def test_prime_limits():
    for bad in (-1, 10**12 + 1):
        with pytest.raises(nt.InputError):
            nt.prime_check(bad)


# ---------------------------------------------------------------- 2. factorization


def test_factorization_textbook():
    sol = nt.prime_factorization(360)
    assert sol.answer == "360 = 2³ × 3² × 5"
    assert sol.value == [[2, 3], [3, 2], [5, 1]]


def test_factorization_multiplies_back():
    for _ in range(300):
        n = rng.randrange(2, 10**9)
        factors = nt.prime_factorization(n).value
        assert math.prod(p**e for p, e in factors) == n
        assert all(is_prime(p) for p, _ in factors if p < 10**5)


# ---------------------------------------------------------------- 3-4. GCD and LCM


def test_gcd_and_lcm_match_math():
    for _ in range(400):
        nums = [rng.randrange(-500, 501) for _ in range(rng.randrange(2, 6))]
        if any(nums):
            assert nt.gcd_many(nums).value == math.gcd(*nums)
        if 0 not in nums:
            assert nt.lcm_many(nums).value == math.lcm(*nums)


def test_gcd_rosen_example():
    assert nt.gcd_many([91, 287]).value == 7


def test_gcd_stops_early_at_one():
    titles = [s.title for s in nt.gcd_many([17, 31, 100, 64]).steps]
    assert "Stop early" in titles


def test_gcd_of_one_number():
    assert nt.gcd_many([8]).value == 8
    assert nt.gcd_many([-12]).answer == "gcd(−12) = 12"
    with pytest.raises(nt.InputError):
        nt.gcd_many([0])
    with pytest.raises(nt.InputError):
        nt.gcd_many([])


def test_gcd_of_single_digits():
    for a in range(10):
        for b in range(10):
            if a or b:
                assert nt.gcd_many([a, b]).value == math.gcd(a, b)


def test_list_limits():
    with pytest.raises(nt.InputError):
        nt.lcm_many([4])
    with pytest.raises(nt.InputError):
        nt.lcm_many(list(range(1, 13)))
    with pytest.raises(nt.InputError):
        nt.gcd_many([10**18, 4])


# ---------------------------------------------------------------- 5. Euclidean algorithm


def test_euclid_steps():
    assert nt.euclidean_algorithm(252, 198).value == {"gcd": 18, "quotients": [1, 3, 1, 2]}
    assert nt.euclidean_algorithm(414, 662).value == {"gcd": 2, "quotients": [1, 1, 1, 2, 41]}


def test_euclid_matches_math():
    for _ in range(300):
        a, b = rng.randrange(-10**6, 10**6), rng.randrange(-10**6, 10**6)
        if a or b:
            assert nt.euclidean_algorithm(a, b).value["gcd"] == math.gcd(a, b)


def test_back_substitution_is_right():
    for _ in range(300):
        x = rng.randrange(1, 10**6)
        y = rng.randrange(1, x + 1)
        s, t, _ = nt._back_substitute(x, y)
        assert s * x + t * y == math.gcd(x, y)


# ---------------------------------------------------------------- 6. linear Diophantine


def test_diophantine_solutions_are_right():
    for _ in range(500):
        a, b, c = (rng.randrange(-60, 61) for _ in range(3))
        if a == 0 and b == 0:
            continue
        v = nt.linear_diophantine(a, b, c).value
        exists = any((c - a * x) % b == 0 for x in range(abs(b) + 1)) if b else c % a == 0
        if not exists:
            assert v is None
            continue
        assert a * v["x0"] + b * v["y0"] == c
        assert a * v["dx"] + b * v["dy"] == 0
        assert math.gcd(v["dx"], v["dy"]) == 1  # steps are as small as possible


def test_diophantine_textbook():
    sol = nt.linear_diophantine(252, 198, 18)
    assert sol.answer == "x = 4 + 11k,  y = −5 − 14k"


# ---------------------------------------------------------------- 7. linear congruence


def test_congruence_matches_brute_force():
    for _ in range(600):
        m = rng.randrange(2, 40)
        a, b = rng.randrange(-80, 80), rng.randrange(-80, 80)
        sols = [x for x in range(m) if (a * x - b) % m == 0]
        v = nt.linear_congruence(a, b, m).value
        if not sols:
            assert v is None
        else:
            assert v["x0"] == sols[0]
            assert v["d"] == len(sols)
            assert sols == [v["x0"] + k * v["modulus"] for k in range(v["d"])]


def test_congruence_rosen():
    assert nt.linear_congruence(3, 4, 7).answer == "x ≡ 6 (mod 7)"


# ---------------------------------------------------------------- check digits


def code_ok(kind: str, code: str) -> bool:
    return nt.check_digit(kind, code).value["valid"]


@pytest.mark.parametrize(
    "kind,length",
    [("upc", 12), ("isbn10", 10), ("isbn13", 13), ("card", 16), ("card", 11)],
)
def test_missing_digit_matches_brute_force(kind, length):
    for _ in range(120):
        code = [str(rng.randrange(10)) for _ in range(length)]
        pos = rng.randrange(length)
        candidates = [str(d) for d in range(10)] + (["X"] if kind == "isbn10" and pos == length - 1 else [])
        fits = []
        for ch in candidates:
            code[pos] = ch
            if code_ok(kind, "".join(code)):
                fits.append(ch)
        code[pos] = "?"
        v = nt.check_digit(kind, "".join(code)).value
        assert len(fits) <= 1
        assert v["digit"] == (fits[0] if fits else None)


def test_check_digit_textbook():
    assert nt.check_digit("upc", "79357343104?").value["digit"] == "2"  # Rosen, Example 5
    assert not code_ok("upc", "041331021641")
    assert nt.check_digit("isbn10", "007288008?").value["digit"] == "2"  # Rosen, Example 6
    assert code_ok("isbn13", "978-0-306-40615-7")
    assert code_ok("card", "79927398713")
    assert nt.check_digit("card", "4111111111111112").value == {"valid": False, "digit": "1"}


@pytest.mark.parametrize(
    "kind,code",
    [("upc", "1234"), ("isbn13", "97?-0-306-4?615-7"), ("upc", "12345678901X"), ("card", "12a4"), ("isbn10", "X55404295X")],
)
def test_check_digit_bad_input(kind, code):
    with pytest.raises(nt.InputError):
        nt.check_digit(kind, code)


# ---------------------------------------------------------------- parsing


def test_parse():
    assert nt.parse_int(" −42 ", "a") == -42
    assert nt.parse_int("+7", "a") == 7
    assert nt.parse_list("48, 180  300;12") == [48, 180, 300, 12]
    for bad in ("", "4.5", "12a", "1" * 19):
        with pytest.raises(nt.InputError):
            nt.parse_int(bad, "a")
