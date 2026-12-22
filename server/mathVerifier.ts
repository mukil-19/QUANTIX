import { all, create } from 'mathjs';
import type { MathCheckDetail, MathVerification } from '../src/types.ts';

// Isolated mathjs instance with dangerous evaluation/meta functions disabled
const math = create(all, {});
const limitedEvaluate = math.evaluate;

math.import(
  {
    import: () => {
      throw new Error('Function import is disabled');
    },
    createUnit: () => {
      throw new Error('Function createUnit is disabled');
    },
    evaluate: () => {
      throw new Error('Function evaluate is disabled');
    },
    parse: () => {
      throw new Error('Function parse is disabled');
    },
    simplify: () => {
      throw new Error('Function simplify is disabled');
    },
    derivative: () => {
      throw new Error('Function derivative is disabled');
    },
    compile: () => {
      throw new Error('Function compile is disabled');
    },
  },
  { override: true }
);

const SAFE_EXPR_REGEX = /^[a-zA-Z0-9_+\-*/^().,\s]+$/;
const ALLOWED_FUNCS = new Set([
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'sinh',
  'cosh',
  'tanh',
  'sqrt',
  'cbrt',
  'abs',
  'log',
  'log10',
  'log2',
  'exp',
  'floor',
  'ceil',
  'round',
  'mod',
  'pi',
  'e',
  'tau',
]);
const ALLOWED_VARS = new Set(['x', 'y', 'z', 't', 'a', 'b', 'c', 'n', 'r', 'k']);

export interface RawMathClaim {
  kind: 'equality' | 'equation_roots' | 'numeric';
  label?: string;
  lhs?: string;
  rhs?: string;
  equation_lhs?: string;
  equation_rhs?: string;
  variable?: string;
  roots?: number[];
  expression?: string;
  expected?: number;
}

function isSafeExpression(expr: string): { ok: boolean; reason?: string } {
  const trimmed = expr.trim();
  if (!trimmed) return { ok: false, reason: 'Empty expression' };
  if (trimmed.length > 160) return { ok: false, reason: 'Expression too long' };
  if (!SAFE_EXPR_REGEX.test(trimmed)) {
    return { ok: false, reason: 'Contains unsupported characters' };
  }

  // Check parenthesis depth and balance
  let depth = 0;
  for (const ch of trimmed) {
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (depth < 0 || depth > 14) {
      return { ok: false, reason: 'Invalid parenthesis nesting' };
    }
  }
  if (depth !== 0) return { ok: false, reason: 'Unbalanced parentheses' };

  // Block large literal exponents to avoid CPU/memory spikes
  const powMatches = trimmed.matchAll(/\^\s*\(?\s*-?(\d+(?:\.\d+)?)/g);
  for (const m of powMatches) {
    if (Number(m[1]) > 50) {
      return { ok: false, reason: 'Exponent too large for safe check' };
    }
  }

  // Check identifiers against strict allowlist
  const identifiers = trimmed.match(/[a-zA-Z_][a-zA-Z0-9_]*/g) ?? [];
  for (const id of identifiers) {
    if (!ALLOWED_FUNCS.has(id) && !ALLOWED_VARS.has(id)) {
      return { ok: false, reason: `Unsupported symbol: ${id}` };
    }
  }

  return { ok: true };
}

function extractVariables(expr: string): string[] {
  const ids = expr.match(/[a-zA-Z_][a-zA-Z0-9_]*/g) ?? [];
  const vars = new Set<string>();
  for (const id of ids) {
    if (ALLOWED_VARS.has(id) && !ALLOWED_FUNCS.has(id)) {
      vars.add(id);
    }
  }
  return Array.from(vars);
}

function normalizeExpr(raw: string): string {
  // Replace unicode minus/multiply/divide symbols if present
  return raw
    .replace(/−/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/\bLN\b/gi, 'log')
    .trim();
}

function safeEvalNumber(expr: string, scope: Record<string, number>): number | null {
  const clean = normalizeExpr(expr);
  const safe = isSafeExpression(clean);
  if (!safe.ok) return null;

  try {
    const result = limitedEvaluate(clean, { ...scope });
    if (typeof result === 'number' && Number.isFinite(result)) {
      return result;
    }
    return null;
  } catch {
    return null;
  }
}

function closeEnough(a: number, b: number, absTol = 1e-6, relTol = 1e-6): boolean {
  const diff = Math.abs(a - b);
  return diff <= Math.max(absTol, relTol * Math.max(Math.abs(a), Math.abs(b)));
}

function verifyEqualityClaim(claim: RawMathClaim): MathCheckDetail | null {
  if (typeof claim.lhs !== 'string' || typeof claim.rhs !== 'string') return null;
  const lhs = normalizeExpr(claim.lhs);
  const rhs = normalizeExpr(claim.rhs);
  const label = (claim.label || 'Identity check').slice(0, 60);

  if (!isSafeExpression(lhs).ok || !isSafeExpression(rhs).ok) return null;

  const vars = Array.from(new Set([...extractVariables(lhs), ...extractVariables(rhs)]));

  if (vars.length === 0) {
    const lVal = safeEvalNumber(lhs, {});
    const rVal = safeEvalNumber(rhs, {});
    if (lVal === null || rVal === null) return null;
    const passed = closeEnough(lVal, rVal);
    return {
      label,
      expression: `${lhs} = ${rhs}`,
      passed,
      detail: passed
        ? `Both sides evaluate to ${Number(lVal.toPrecision(8))}`
        : `Mismatch: LHS = ${Number(lVal.toPrecision(8))}, RHS = ${Number(rVal.toPrecision(8))}`,
    };
  }

  // Test across multiple safe non-trivial sample points
  const sampleVectors: number[][] = [
    [0.7, 1.3, 0.9, 1.1],
    [1.4, 0.6, 1.7, 0.5],
    [2.1, 1.8, 0.4, 1.2],
    [-0.8, 1.5, 1.2, 0.7],
    [2.6, 0.9, 1.1, 2.3],
  ];

  let testedCount = 0;
  for (const vec of sampleVectors) {
    const scope: Record<string, number> = {};
    vars.forEach((v, i) => {
      scope[v] = vec[i % vec.length] + i * 0.13;
    });
    const lVal = safeEvalNumber(lhs, scope);
    const rVal = safeEvalNumber(rhs, scope);
    if (lVal === null || rVal === null) continue;
    testedCount++;
    if (!closeEnough(lVal, rVal, 1e-5, 1e-5)) {
      return {
        label,
        expression: `${lhs} = ${rhs}`,
        passed: false,
        detail: `Failed at test point (${vars.map((v) => `${v}=${scope[v].toFixed(2)}`).join(', ')})`,
      };
    }
  }

  if (testedCount < 2) return null;

  return {
    label,
    expression: `${lhs} = ${rhs}`,
    passed: true,
    detail: `Matched across ${testedCount} independent numeric test points`,
  };
}

function verifyRootsClaim(claim: RawMathClaim): MathCheckDetail | null {
  if (
    typeof claim.equation_lhs !== 'string' ||
    typeof claim.equation_rhs !== 'string' ||
    typeof claim.variable !== 'string' ||
    !Array.isArray(claim.roots) ||
    claim.roots.length === 0 ||
    claim.roots.length > 8
  ) {
    return null;
  }

  const variable = claim.variable.trim();
  if (!ALLOWED_VARS.has(variable)) return null;

  const lhs = normalizeExpr(claim.equation_lhs);
  const rhs = normalizeExpr(claim.equation_rhs);
  if (!isSafeExpression(lhs).ok || !isSafeExpression(rhs).ok) return null;

  const label = (claim.label || 'Solution substitution').slice(0, 60);
  const results: string[] = [];
  let allPassed = true;

  for (const root of claim.roots) {
    if (typeof root !== 'number' || !Number.isFinite(root)) return null;
    const scope = { [variable]: root };
    const lVal = safeEvalNumber(lhs, scope);
    const rVal = safeEvalNumber(rhs, scope);
    if (lVal === null || rVal === null) return null;
    const ok = closeEnough(lVal, rVal, 1e-5, 1e-5);
    if (!ok) allPassed = false;
    results.push(`${variable}=${Number(root.toPrecision(6))} (${ok ? 'ok' : `diff ${Math.abs(lVal - rVal).toExponential(1)}`})`);
  }

  return {
    label,
    expression: `${lhs} = ${rhs}`,
    passed: allPassed,
    detail: allPassed
      ? `Substituted cleanly: ${results.join(', ')}`
      : `Did not satisfy equation: ${results.join(', ')}`,
  };
}

function verifyNumericClaim(claim: RawMathClaim): MathCheckDetail | null {
  if (typeof claim.expression !== 'string' || typeof claim.expected !== 'number') return null;
  if (!Number.isFinite(claim.expected)) return null;

  const expr = normalizeExpr(claim.expression);
  if (!isSafeExpression(expr).ok) return null;

  const label = (claim.label || 'Calculation check').slice(0, 60);
  const actual = safeEvalNumber(expr, {});
  if (actual === null) return null;

  const passed = closeEnough(actual, claim.expected, 1e-5, 1e-5);
  return {
    label,
    expression: `${expr} ≈ ${Number(claim.expected.toPrecision(8))}`,
    passed,
    detail: passed
      ? `Confirmed value: ${Number(actual.toPrecision(8))}`
      : `Computed ${Number(actual.toPrecision(8))}, expected ${Number(claim.expected.toPrecision(8))}`,
  };
}

export function extractAndVerifyMath(rawText: string): {
  cleanText: string;
  verification?: MathVerification;
} {
  const blockRegex = /```quantix-verify\s*([\s\S]*?)```/i;
  const match = rawText.match(blockRegex);

  if (!match) {
    return { cleanText: rawText.trim() };
  }

  const cleanText = rawText.replace(blockRegex, '').trim();
  let parsed: unknown;
  try {
    parsed = JSON.parse(match[1].trim());
  } catch {
    return {
      cleanText,
      verification: {
        status: 'inconclusive',
        summary: 'Automatic math check could not parse verification data.',
        checks: [],
      },
    };
  }

  const claimsArray = Array.isArray(parsed)
    ? parsed
    : typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as { checks?: unknown }).checks)
      ? (parsed as { checks: unknown[] }).checks
      : [];

  const details: MathCheckDetail[] = [];
  for (const rawClaim of claimsArray.slice(0, 4)) {
    if (!rawClaim || typeof rawClaim !== 'object') continue;
    const claim = rawClaim as RawMathClaim;
    let detail: MathCheckDetail | null = null;
    if (claim.kind === 'equality') detail = verifyEqualityClaim(claim);
    else if (claim.kind === 'equation_roots') detail = verifyRootsClaim(claim);
    else if (claim.kind === 'numeric') detail = verifyNumericClaim(claim);
    if (detail) details.push(detail);
  }

  if (details.length === 0) {
    return {
      cleanText,
      verification: {
        status: 'inconclusive',
        summary: 'No checkable expressions were verified for this answer.',
        checks: [],
      },
    };
  }

  const passedCount = details.filter((d) => d.passed).length;
  const allPassed = passedCount === details.length;

  return {
    cleanText,
    verification: {
      status: allPassed ? 'verified' : 'failed',
      summary: allPassed
        ? `${passedCount} of ${details.length} math ${details.length === 1 ? 'check' : 'checks'} ran and passed.`
        : `${passedCount} of ${details.length} math checks passed. Please review the steps carefully.`,
      checks: details,
    },
  };
}
