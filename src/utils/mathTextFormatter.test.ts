import test from 'node:test';
import assert from 'node:assert/strict';
import { formatLatexToReadableMath } from './mathTextFormatter';
import { sanitizePdfText } from './pdfReportEngine';
import { generateAcademicReportHTML, generateBlankStudentWorksheetHTML } from './academicReportExporter';
import { EXPERIMENT_CATALOG } from '../registry/experimentRegistry';

test('formatLatexToReadableMath converts common physics and chemistry LaTeX cleanly', () => {
  assert.equal(formatLatexToReadableMath('\\Sigma F = m \\cdot a'), 'Σ F = m · a');
  assert.equal(formatLatexToReadableMath('N = m \\cdot g \\cdot \\cos(\\theta)'), 'N = m · g · cos(θ)');
  assert.equal(formatLatexToReadableMath('f_k = \\mu_k \\cdot N'), 'fₖ = μₖ · N');
  assert.equal(
    formatLatexToReadableMath('a = \\frac{F_{\\text{tarik}} - m g \\sin(\\theta) - \\mu_k m g \\cos(\\theta)}{m}'),
    'a = (F_tarik - m g sin(θ) - μₖ m g cos(θ)) / m'
  );
  assert.equal(formatLatexToReadableMath('T = 2\\pi \\sqrt{\\frac{L}{g}}'), 'T = 2π √(L / g)');
  assert.equal(formatLatexToReadableMath('E_k = \\frac{1}{2} m v^2'), 'Eₖ = 1 / 2 m v²');
  assert.equal(formatLatexToReadableMath('Gradien $m = \\Delta Y / \\Delta X$'), 'Gradien m = Δ Y / Δ X');
});

test('formatLatexToReadableMath handles null/empty and preserves already-clean Unicode equations', () => {
  assert.equal(formatLatexToReadableMath(''), '');
  assert.equal(formatLatexToReadableMath(null), '');
  assert.equal(formatLatexToReadableMath(undefined), '');
  assert.equal(formatLatexToReadableMath('F = m · a'), 'F = m · a');
  assert.equal(formatLatexToReadableMath('pH = -log[H⁺]'), 'pH = -log[H⁺]');
});

test('Zero raw LaTeX backslashes or curly-brace noise survive across ALL 46 catalog modules', () => {
  assert.ok(EXPERIMENT_CATALOG.length >= 46, 'Catalog should contain at least 46 modules');

  for (const mod of EXPERIMENT_CATALOG) {
    for (const eq of mod.keyEquations || []) {
      const formatted = formatLatexToReadableMath(eq);
      assert.ok(formatted.length > 0, `Formatted equation empty for module ${mod.id}: ${eq}`);
      assert.ok(
        !formatted.includes('\\'),
        `Raw backslash leaked in module ${mod.id}: "${eq}" -> "${formatted}"`
      );
      assert.ok(
        !formatted.includes('{') && !formatted.includes('}'),
        `Raw LaTeX braces leaked in module ${mod.id}: "${eq}" -> "${formatted}"`
      );

      const pdfSafe = sanitizePdfText(eq);
      assert.ok(pdfSafe.length > 0, `PDF-safe equation empty for module ${mod.id}: ${eq}`);
      assert.ok(
        !pdfSafe.includes('\\'),
        `Raw backslash leaked into jsPDF text for module ${mod.id}: "${eq}" -> "${pdfSafe}"`
      );
    }
  }
});

test('generateAcademicReportHTML and generateBlankStudentWorksheetHTML never leak raw LaTeX', () => {
  const newtonMod = EXPERIMENT_CATALOG.find((m) => m.id === 'newton-incline');
  assert.ok(newtonMod, 'newton-incline module must exist');

  const html = generateAcademicReportHTML({
    experimentTitle: newtonMod.title,
    studentName: 'Alya Pratama',
    groupId: 'Kelompok 1',
    tier: 'SMA',
    dateStr: '03/12/2026',
    timeStr: '10:00',
    domain: 'Fisika',
    module: newtonMod,
    records: [],
  });

  assert.ok(!html.includes('\\Sigma'), 'HTML report must not contain raw \\Sigma');
  assert.ok(!html.includes('\\frac'), 'HTML report must not contain raw \\frac');
  assert.ok(!html.includes('\\cdot'), 'HTML report must not contain raw \\cdot');
  assert.ok(html.includes('Σ F = m · a'), 'HTML report should render readable Unicode equation');

  const blankLks = generateBlankStudentWorksheetHTML(newtonMod, 'SMA');
  assert.ok(!blankLks.includes('\\Sigma'), 'Blank LKS must not contain raw \\Sigma');
  assert.ok(!blankLks.includes('\\frac'), 'Blank LKS must not contain raw \\frac');
  assert.ok(!blankLks.includes('$m = \\Delta Y / \\Delta X$'), 'Blank LKS must not contain raw inline $...$ LaTeX');
  assert.ok(blankLks.includes('m = ΔY / ΔX'), 'Blank LKS should display readable gradient formula');
});
