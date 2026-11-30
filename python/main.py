"""Number Theory Calculator, menu version.

Run it from this folder with:  python main.py
"""

import sys

from number_theory import (
    InputError,
    Line,
    Solution,
    check_digit,
    euclidean_algorithm,
    gcd_many,
    lcm_many,
    linear_congruence,
    linear_diophantine,
    parse_int,
    parse_list,
    prime_check,
    prime_factorization,
)

MENU = """
===== Number Theory Calculator =====
1. Prime or composite
2. Prime factorization
3. GCD of two or more numbers
4. LCM of two or more numbers
5. Euclidean algorithm (steps)
6. Linear Diophantine equation  ax + by = c
7. Linear congruence  ax ≡ b (mod m)
8. Check digit (UPC, ISBN, credit card)
0. Exit"""

CODE_KINDS = {"1": "upc", "2": "isbn10", "3": "isbn13", "4": "card"}


def ask(prompt: str) -> str:
    return input(prompt).strip()


def solve(choice: str) -> Solution:
    if choice == "1":
        return prime_check(parse_int(ask("Number: "), "the number"))
    if choice == "2":
        return prime_factorization(parse_int(ask("Number: "), "the number"))
    if choice == "3":
        return gcd_many(parse_list(ask("Numbers (separate with commas or spaces): ")))
    if choice == "4":
        return lcm_many(parse_list(ask("Numbers (separate with commas or spaces): ")))
    if choice == "5":
        return euclidean_algorithm(parse_int(ask("a: "), "a"), parse_int(ask("b: "), "b"))
    if choice == "6":
        print("ax + by = c")
        a, b, c = (parse_int(ask(f"{v}: "), v) for v in "abc")
        return linear_diophantine(a, b, c)
    if choice == "7":
        print("ax ≡ b (mod m)")
        a, b, m = (parse_int(ask(f"{v}: "), v) for v in "abm")
        return linear_congruence(a, b, m)
    kind = CODE_KINDS.get(ask("1 = UPC-A, 2 = ISBN-10, 3 = ISBN-13, 4 = credit card: "))
    if not kind:
        raise InputError("Choose 1, 2, 3 or 4.")
    return check_digit(kind, ask("Code (type ? for the missing digit): "))


def show_lines(lines: list[Line]) -> None:
    for line in lines:
        print(f"     {line.text}")


def show(sol: Solution) -> None:
    print(f"\n{sol.problem}")
    print(f">>> {sol.answer}")
    if sol.detail:
        print(f"    {sol.detail}")
    for i, step in enumerate(sol.steps, 1):
        print(f"\n  {i}. {step.title}")
        show_lines(step.lines)
        if step.table:
            cells = [step.table.head] + step.table.rows
            widths = [max(len(row[c]) for row in cells) for c in range(len(step.table.head))]
            for r, row in enumerate(cells):
                print("     " + " | ".join(cell.ljust(w) for cell, w in zip(row, widths)))
                if r == 0:
                    print("     " + "-+-".join("-" * w for w in widths))
        show_lines(step.after)


def main() -> None:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")  # ≡, ×, ² on the Windows console
    while True:
        print(MENU)
        choice = ask("Choose 0-8: ")
        if choice == "0":
            break
        if choice not in {"1", "2", "3", "4", "5", "6", "7", "8"}:
            print("Not in the options.")
            continue
        try:
            show(solve(choice))
        except InputError as error:
            print(f"\n{error}")


if __name__ == "__main__":
    main()
