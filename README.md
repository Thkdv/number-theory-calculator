# Number Theory Online Calculator

**Live site: https://thkdv.github.io/number-theory-calculator/**

A step-by-step calculator for elementary number theory. Every tool gives the answer and the
complete working, the way you would write it on paper.

| # | Tool | What it shows |
|---|------|---------------|
| 1 | Prime / Composite | Trial division by every prime up to √n |
| 2 | Prime Factorization | Repeated division, then the answer with exponents (360 = 2³ × 3² × 5) |
| 3 | GCD | Two or more numbers: the Euclidean algorithm pair by pair, checked by prime factorization |
| 4 | LCM | Two or more numbers: lcm(a, b) = a × b ÷ gcd(a, b) pair by pair, checked by prime factorization |
| 5 | Euclidean Algorithm | Every division a = b · q + r for two integers, down to remainder 0 |
| 6 | Linear Diophantine Equation | ax + by = c: whether integer solutions exist and, if so, back-substitution, one solution, and the general solution |
| 7 | Linear Congruence | ax ≡ b (mod m): gcd check, inverse by back-substitution, every solution mod m |
| 7 | Check digits (application) | UPC-A, ISBN-10, ISBN-13 and credit cards (Luhn): check a code, or type `?` for a missing digit and solve for it as a linear congruence |

Links open a tool directly, for example `/#gcd`, `/#diophantine` or `/#check-digit`.

## How it is built

- **`python/`**: the reference engine (`number_theory.py`) and a menu program (`main.py`), in plain
  Python with no dependencies.
- **`web/`**: the website, built with Next.js, React, TypeScript and Tailwind CSS.
  `web/src/engine/numberTheory.ts` is a line-for-line TypeScript port of the Python engine, so the site
  runs entirely in the browser as a static page on GitHub Pages. It uses BigInt, so large inputs stay exact.
- **`shared/cases.json`**: 71 cases, each with its input and the expected answer. Both test suites
  run all of them, so the website always gives exactly the same results as the Python version.

## Run it

Python menu version:

```
cd python
python main.py
```

Website:

```
cd web
npm install
npm run dev
```

## Tests

```
cd python
pip install pytest
python -m pytest        # 100 tests

cd web
npm test                # 91 tests
```

The tests compare every tool with brute force: primes against trial division, GCD and LCM against
Python's `math`, congruences and Diophantine equations against checking every candidate, and missing
check digits against trying all ten digits.

After a deliberate change to the Python engine, refresh the expected results with `python cases.py`.

Every push to `main` runs both test suites, builds the site and deploys it to GitHub Pages.

---

Made by Kyle Donaire.
