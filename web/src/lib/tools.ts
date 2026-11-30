import {
  checkDigit,
  euclideanAlgorithm,
  gcdMany,
  lcmMany,
  linearCongruence,
  linearDiophantine,
  parseInteger,
  parseList,
  primeCheck,
  primeFactorization,
  type CodeKind,
  type Solution,
} from "@/engine/numberTheory";

export type Values = Record<string, string>;

export type Field = {
  key: string;
  label: string;
  placeholder?: string;
  /** Show the number pad on phones. Only for fields that never need a minus sign. */
  numeric?: boolean;
  wide?: boolean;
  options?: { value: string; label: string }[];
};

export type Tool = {
  id: string; // also the URL hash: /#gcd
  title: string;
  mode?: string; // label in the section's switch, when a section has two tools
  about: string;
  fields: Field[];
  examples: { label: string; values: Values }[];
  solve: (values: Values) => Solution;
};

export type Section = { id: string; num: number; tab: string; tools: Tool[] };

const abc = (letters: string): Field[] => [...letters].map((key) => ({ key, label: key, placeholder: "0" }));

export const SECTIONS: Section[] = [
  {
    id: "prime",
    num: 1,
    tab: "Prime / Composite",
    tools: [
      {
        id: "prime",
        title: "Prime or composite?",
        about:
          "Tests the primes up to √n. If none of them divides n, then n is prime. Works for whole numbers up to one trillion.",
        fields: [{ key: "n", label: "Number", placeholder: "97", numeric: true }],
        examples: [
          { label: "97", values: { n: "97" } },
          { label: "561", values: { n: "561" } },
          { label: "1000000007", values: { n: "1000000007" } },
          { label: "1", values: { n: "1" } },
        ],
        solve: (v) => primeCheck(parseInteger(v.n, "a number")),
      },
    ],
  },
  {
    id: "factor",
    num: 2,
    tab: "Prime Factorization",
    tools: [
      {
        id: "factor",
        title: "Prime factorization",
        about:
          "Divides by the smallest prime again and again, then writes the answer with exponents. Works for whole numbers up to one trillion.",
        fields: [{ key: "n", label: "Number", placeholder: "360", numeric: true }],
        examples: [
          { label: "360", values: { n: "360" } },
          { label: "1001", values: { n: "1001" } },
          { label: "9973", values: { n: "9973" } },
          { label: "600851475143", values: { n: "600851475143" } },
        ],
        solve: (v) => primeFactorization(parseInteger(v.n, "a number")),
      },
    ],
  },
  {
    id: "gcd",
    num: 3,
    tab: "GCD",
    tools: [
      {
        id: "gcd",
        title: "Greatest common divisor",
        about:
          "One or more numbers. With two or more, it runs the Euclidean algorithm on two numbers at a time, then checks the answer by prime factorization.",
        fields: [{ key: "numbers", label: "Numbers, separated by commas", placeholder: "48, 180, 300", wide: true }],
        examples: [
          { label: "48, 180", values: { numbers: "48, 180" } },
          { label: "48, 180, 300", values: { numbers: "48, 180, 300" } },
          { label: "91, 287", values: { numbers: "91, 287" } },
          { label: "17, 31, 100", values: { numbers: "17, 31, 100" } },
          { label: "8", values: { numbers: "8" } },
        ],
        solve: (v) => gcdMany(parseList(v.numbers)),
      },
    ],
  },
  {
    id: "lcm",
    num: 4,
    tab: "LCM",
    tools: [
      {
        id: "lcm",
        title: "Least common multiple",
        about:
          "Two or more non-zero numbers. Uses lcm(a, b) = a × b ÷ gcd(a, b) on two numbers at a time, then checks the answer by prime factorization.",
        fields: [{ key: "numbers", label: "Numbers, separated by commas", placeholder: "12, 18, 30", wide: true }],
        examples: [
          { label: "12, 18", values: { numbers: "12, 18" } },
          { label: "12, 18, 30", values: { numbers: "12, 18, 30" } },
          { label: "4, 6, 8, 10", values: { numbers: "4, 6, 8, 10" } },
        ],
        solve: (v) => lcmMany(parseList(v.numbers)),
      },
    ],
  },
  {
    id: "euclid",
    num: 5,
    tab: "Euclidean Algorithm",
    tools: [
      {
        id: "euclid",
        title: "Euclidean algorithm",
        about:
          "Every division a = b · q + r for two integers, repeated until the remainder is 0. The last non-zero remainder is the GCD.",
        fields: abc("ab"),
        examples: [
          { label: "252, 198", values: { a: "252", b: "198" } },
          { label: "414, 662", values: { a: "414", b: "662" } },
          { label: "1071, 462", values: { a: "1071", b: "462" } },
        ],
        solve: (v) => euclideanAlgorithm(parseInteger(v.a, "a"), parseInteger(v.b, "b")),
      },
    ],
  },
  {
    id: "diophantine",
    num: 6,
    tab: "Linear Diophantine",
    tools: [
      {
        id: "diophantine",
        title: "Linear Diophantine equation  ax + by = c",
        about:
          "Finds whole numbers x and y, if they exist. When they do, shows the complete working: the Euclidean algorithm, back-substitution, one solution, then all of them.",
        fields: abc("abc"),
        examples: [
          { label: "252x + 198y = 18", values: { a: "252", b: "198", c: "18" } },
          { label: "6x + 9y = 20", values: { a: "6", b: "9", c: "20" } },
          { label: "−3x + 5y = 7", values: { a: "-3", b: "5", c: "7" } },
          { label: "12x − 18y = −30", values: { a: "12", b: "-18", c: "-30" } },
        ],
        solve: (v) =>
          linearDiophantine(parseInteger(v.a, "a"), parseInteger(v.b, "b"), parseInteger(v.c, "c")),
      },
    ],
  },
  {
    id: "congruence",
    num: 7,
    tab: "Linear Congruence",
    tools: [
      {
        id: "congruence",
        mode: "Solve for x",
        title: "Linear congruence  ax ≡ b (mod m)",
        about:
          "Solves for x using d = gcd(a, m) and the inverse of a, then lists every solution modulo m.",
        fields: [
          { key: "a", label: "a", placeholder: "0" },
          { key: "b", label: "b", placeholder: "0" },
          { key: "m", label: "m (modulus)", placeholder: "2", numeric: true },
        ],
        examples: [
          { label: "3x ≡ 4 (mod 7)", values: { a: "3", b: "4", m: "7" } },
          { label: "6x ≡ 9 (mod 15)", values: { a: "6", b: "9", m: "15" } },
          { label: "4x ≡ 6 (mod 8)", values: { a: "4", b: "6", m: "8" } },
          { label: "−17x ≡ 33 (mod 12)", values: { a: "-17", b: "33", m: "12" } },
        ],
        solve: (v) => linearCongruence(parseInteger(v.a, "a"), parseInteger(v.b, "b"), parseInteger(v.m, "m")),
      },
      {
        id: "check-digit",
        mode: "Check digits",
        title: "Check digits: UPC, ISBN and credit cards",
        about:
          "An application of linear congruences. Type a full code to check it, or put ? where one digit is missing to solve for it.",
        fields: [
          {
            key: "kind",
            label: "Code",
            options: [
              { value: "upc", label: "UPC-A (12 digits)" },
              { value: "isbn10", label: "ISBN-10" },
              { value: "isbn13", label: "ISBN-13" },
              { value: "card", label: "Credit card (Luhn)" },
            ],
          },
          { key: "code", label: "Digits (? = missing)", placeholder: "79357343104?", wide: true },
        ],
        examples: [
          { label: "UPC 79357343104?", values: { kind: "upc", code: "79357343104?" } },
          { label: "UPC 041331021641", values: { kind: "upc", code: "041331021641" } },
          { label: "ISBN 0-07-288008-?", values: { kind: "isbn10", code: "0-07-288008-?" } },
          { label: "ISBN 978-0-306-40615-7", values: { kind: "isbn13", code: "978-0-306-40615-7" } },
          { label: "Card 4111 1111 1111 11?1", values: { kind: "card", code: "4111 1111 1111 11?1" } },
        ],
        solve: (v) => checkDigit(v.kind as CodeKind, v.code),
      },
    ],
  },
];
