/**
 * Pure, zero-dependency LaTeX-to-scientific-Unicode converter for official practicum reports,
 * HTML print previews, Markdown exports, Blank LKS worksheets, and jsPDF output.
 * Eliminates raw LaTeX backslashes (\frac, \Sigma, \cdot, \theta, \text{...}) across all 46 modules.
 */

const SUBSCRIPT_MAP: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  '+': '₊',
  '-': '₋',
  '=': '₌',
  '(': '₍',
  ')': '₎',
  a: 'ₐ',
  e: 'ₑ',
  h: 'ₕ',
  i: 'ᵢ',
  j: 'ⱼ',
  k: 'ₖ',
  l: 'ₗ',
  m: 'ₘ',
  n: 'ₙ',
  o: 'ₒ',
  p: 'ₚ',
  r: 'ᵣ',
  s: 'ₛ',
  t: 'ₜ',
  u: 'ᵤ',
  v: 'ᵥ',
  x: 'ₓ',
};

const SUPERSCRIPT_MAP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  '=': '⁼',
  '(': '⁽',
  ')': '⁾',
  n: 'ⁿ',
  i: 'ⁱ',
};

const LATEX_COMMAND_REPLACEMENTS: ReadonlyArray<readonly [RegExp, string]> = [
  [/\\rightleftharpoons(?![A-Za-z])/g, '⇌'],
  [/\\leftrightarrow(?![A-Za-z])/g, '↔'],
  [/\\Leftrightarrow(?![A-Za-z])/g, '⇔'],
  [/\\Rightarrow(?![A-Za-z])/g, '⇒'],
  [/\\rightarrow(?![A-Za-z])/g, '→'],
  [/\\leftarrow(?![A-Za-z])/g, '←'],
  [/\\to(?![A-Za-z])/g, '→'],
  [/\\Sigma(?![A-Za-z])/g, 'Σ'],
  [/\\sigma(?![A-Za-z])/g, 'σ'],
  [/\\Delta(?![A-Za-z])/g, 'Δ'],
  [/\\delta(?![A-Za-z])/g, 'δ'],
  [/\\Theta(?![A-Za-z])/g, 'Θ'],
  [/\\theta(?![A-Za-z])/g, 'θ'],
  [/\\Omega(?![A-Za-z])/g, 'Ω'],
  [/\\omega(?![A-Za-z])/g, 'ω'],
  [/\\Lambda(?![A-Za-z])/g, 'Λ'],
  [/\\lambda(?![A-Za-z])/g, 'λ'],
  [/\\Pi(?![A-Za-z])/g, 'Π'],
  [/\\pi(?![A-Za-z])/g, 'π'],
  [/\\Phi(?![A-Za-z])/g, 'Φ'],
  [/\\phi(?![A-Za-z])/g, 'φ'],
  [/\\varphi(?![A-Za-z])/g, 'φ'],
  [/\\Psi(?![A-Za-z])/g, 'Ψ'],
  [/\\psi(?![A-Za-z])/g, 'ψ'],
  [/\\Gamma(?![A-Za-z])/g, 'Γ'],
  [/\\gamma(?![A-Za-z])/g, 'γ'],
  [/\\alpha(?![A-Za-z])/g, 'α'],
  [/\\beta(?![A-Za-z])/g, 'β'],
  [/\\mu(?![A-Za-z])/g, 'μ'],
  [/\\rho(?![A-Za-z])/g, 'ρ'],
  [/\\eta(?![A-Za-z])/g, 'η'],
  [/\\tau(?![A-Za-z])/g, 'τ'],
  [/\\nu(?![A-Za-z])/g, 'ν'],
  [/\\kappa(?![A-Za-z])/g, 'κ'],
  [/\\varepsilon(?![A-Za-z])/g, 'ε'],
  [/\\epsilon(?![A-Za-z])/g, 'ε'],
  [/\\odot(?![A-Za-z])/g, '☉'],
  [/\\cdot(?![A-Za-z])/g, '·'],
  [/\\times(?![A-Za-z])/g, '×'],
  [/\\div(?![A-Za-z])/g, '÷'],
  [/\\pm(?![A-Za-z])/g, '±'],
  [/\\mp(?![A-Za-z])/g, '∓'],
  [/\\approx(?![A-Za-z])/g, '≈'],
  [/\\simeq(?![A-Za-z])/g, '≈'],
  [/\\equiv(?![A-Za-z])/g, '≡'],
  [/\\neq(?![A-Za-z])/g, '≠'],
  [/\\ne(?![A-Za-z])/g, '≠'],
  [/\\leq(?![A-Za-z])/g, '≤'],
  [/\\le(?![A-Za-z])/g, '≤'],
  [/\\geq(?![A-Za-z])/g, '≥'],
  [/\\ge(?![A-Za-z])/g, '≥'],
  [/\\propto(?![A-Za-z])/g, '∝'],
  [/\\infty(?![A-Za-z])/g, '∞'],
  [/\\partial(?![A-Za-z])/g, '∂'],
  [/\\nabla(?![A-Za-z])/g, '∇'],
  [/\\int(?![A-Za-z])/g, '∫'],
  [/\\circ(?![A-Za-z])/g, '°'],
  [/\\degree(?![A-Za-z])/g, '°'],
  [/\\sin(?![A-Za-z])/g, 'sin'],
  [/\\cos(?![A-Za-z])/g, 'cos'],
  [/\\tan(?![A-Za-z])/g, 'tan'],
  [/\\cot(?![A-Za-z])/g, 'cot'],
  [/\\sec(?![A-Za-z])/g, 'sec'],
  [/\\csc(?![A-Za-z])/g, 'csc'],
  [/\\arcsin(?![A-Za-z])/g, 'arcsin'],
  [/\\arccos(?![A-Za-z])/g, 'arccos'],
  [/\\arctan(?![A-Za-z])/g, 'arctan'],
  [/\\log(?![A-Za-z])/g, 'log'],
  [/\\ln(?![A-Za-z])/g, 'ln'],
  [/\\exp(?![A-Za-z])/g, 'exp'],
  [/\\lim(?![A-Za-z])/g, 'lim'],
  [/\\max(?![A-Za-z])/g, 'max'],
  [/\\min(?![A-Za-z])/g, 'min'],
  [/\\left(?=[()[\]|.])/g, ''],
  [/\\right(?=[()[\]|.])/g, ''],
  [/\\([%&$#_])/g, '$1'],
  [/\\[,;:!]/g, ' '],
  [/\\quad(?![A-Za-z])/g, '  '],
  [/\\qquad(?![A-Za-z])/g, '  '],
  [/\\ /g, ' '],
];

/**
 * Extracts a balanced `{ ... }` group starting at `openBraceIdx`, returning its inner content and next index.
 */
function readBalancedGroup(src: string, openBraceIdx: number): { content: string; nextIdx: number } | null {
  if (src[openBraceIdx] !== '{') return null;
  let depth = 0;
  for (let i = openBraceIdx; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') {
      depth--;
      if (depth === 0) {
        return {
          content: src.slice(openBraceIdx + 1, i),
          nextIdx: i + 1,
        };
      }
    }
  }
  return null;
}

function needsParensForFraction(expr: string): boolean {
  const trimmed = expr.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('(') && trimmed.endsWith(')')) return false;
  return /[+\-−·×/ ]/.test(trimmed);
}

/**
 * Resolves nested `\frac{num}{den}`, `\dfrac{num}{den}`, `\sqrt{arg}`, `\text{...}`, `\mathrm{...}`, `\mathbf{...}`.
 */
function expandStructuredLatexCommands(input: string): string {
  let result = input;
  let guard = 0;

  while (guard < 24) {
    guard++;
    let changed = false;

    // 1. \frac / \dfrac / \tfrac
    const fracMatch = /\\(?:d|t)?frac\s*\{/.exec(result);
    if (fracMatch) {
      const startIdx = fracMatch.index;
      const firstBrace = startIdx + fracMatch[0].length - 1;
      const numGroup = readBalancedGroup(result, firstBrace);
      if (numGroup) {
        let denBrace = numGroup.nextIdx;
        while (denBrace < result.length && /\s/.test(result[denBrace])) denBrace++;
        const denGroup = readBalancedGroup(result, denBrace);
        if (denGroup) {
          const numClean = expandStructuredLatexCommands(numGroup.content).trim();
          const denClean = expandStructuredLatexCommands(denGroup.content).trim();
          const numStr = needsParensForFraction(numClean) ? `(${numClean})` : numClean;
          const denStr = needsParensForFraction(denClean) ? `(${denClean})` : denClean;
          result = `${result.slice(0, startIdx)}${numStr} / ${denStr}${result.slice(denGroup.nextIdx)}`;
          changed = true;
          continue;
        }
      }
    }

    // 2. \sqrt{...}
    const sqrtMatch = /\\sqrt\s*\{/.exec(result);
    if (sqrtMatch) {
      const startIdx = sqrtMatch.index;
      const openBrace = startIdx + sqrtMatch[0].length - 1;
      const argGroup = readBalancedGroup(result, openBrace);
      if (argGroup) {
        const inner = expandStructuredLatexCommands(argGroup.content).trim();
        const formatted = inner.length === 1 ? `√${inner}` : `√(${inner})`;
        result = `${result.slice(0, startIdx)}${formatted}${result.slice(argGroup.nextIdx)}`;
        changed = true;
        continue;
      }
    }

    // 3. \text{...}, \mathrm{...}, \mathbf{...}, \mathit{...}, \operatorname{...}, \vec{...}, \bar{...}, \hat{...}
    const wrapperMatch = /\\(?:text|mathrm|mathbf|mathit|mathsf|operatorname|vec|bar|hat|overline)\s*\{/.exec(result);
    if (wrapperMatch) {
      const startIdx = wrapperMatch.index;
      const openBrace = startIdx + wrapperMatch[0].length - 1;
      const argGroup = readBalancedGroup(result, openBrace);
      if (argGroup) {
        const inner = expandStructuredLatexCommands(argGroup.content);
        result = `${result.slice(0, startIdx)}${inner}${result.slice(argGroup.nextIdx)}`;
        changed = true;
        continue;
      }
    }

    if (!changed) break;
  }

  return result;
}

function toUnicodeSubscript(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 2) {
    let mapped = '';
    for (const ch of trimmed) {
      const sub = SUBSCRIPT_MAP[ch];
      if (!sub) return `_${trimmed}`;
      mapped += sub;
    }
    return mapped;
  }
  return `_${trimmed}`;
}

function toUnicodeSuperscript(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length <= 3) {
    let mapped = '';
    for (const ch of trimmed) {
      const sup = SUPERSCRIPT_MAP[ch];
      if (!sup) return `^${trimmed}`;
      mapped += sup;
    }
    return mapped;
  }
  return `^(${trimmed})`;
}

/**
 * Converts a LaTeX or hybrid scientific expression into clean, human-readable Unicode mathematical text.
 * Preserves already-clean Unicode equations verbatim while stripping all raw LaTeX backslashes and delimiters.
 */
export function formatLatexToReadableMath(input: string | null | undefined): string {
  if (!input) return '';
  let out = String(input);

  // Strip inline math dollar signs ($...$) without touching currency like "$100"
  out = out.replace(/\$([^$]+)\$/g, '$1');

  // Expand structured commands (\frac, \sqrt, \text, \mathrm, etc.)
  out = expandStructuredLatexCommands(out);

  // Replace standard LaTeX symbol & function commands
  for (const [pattern, replacement] of LATEX_COMMAND_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }

  // Convert grouped subscripts _{...} and single-character subscripts _x (not followed by word chars)
  out = out.replace(/_\{([^{}]+)\}/g, (_m, inner: string) => toUnicodeSubscript(inner));
  out = out.replace(/_([A-Za-z0-9])(?![A-Za-z0-9])/g, (_m, ch: string) => toUnicodeSubscript(ch));

  // Convert grouped superscripts ^{...} and single-character superscripts ^2
  out = out.replace(/\^\{([^{}]+)\}/g, (_m, inner: string) => toUnicodeSuperscript(inner));
  out = out.replace(/\^([0-9+\-n])(?![A-Za-z0-9])/g, (_m, ch: string) => toUnicodeSuperscript(ch));

  // Remove any remaining unknown leading backslash commands (e.g. \foo -> foo) and bare LaTeX grouping braces
  out = out.replace(/\\([A-Za-z]+)/g, '$1');
  out = out.replace(/\\([^A-Za-z\s])/g, '$1');
  out = out.replace(/[{}]/g, '');

  // Clean up spacing around operators while keeping readability crisp
  out = out.replace(/[ \t]{2,}/g, ' ').trim();
  return out;
}
