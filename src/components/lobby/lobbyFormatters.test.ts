import test from 'node:test';
import assert from 'node:assert/strict';
import {
  stripRedundantChapterPrefix,
  getShortJenjangLabel,
  resolveMerdekaPhaseLabel,
} from './lobbyFormatters';
import type { CurriculumChapter } from '../../registry/curriculumChapters';

test('stripRedundantChapterPrefix removes duplicated Bab N prefix cleanly', () => {
  assert.equal(
    stripRedundantChapterPrefix('Bab 1: Kinematika & Dinamika Gerak Klasik', 1),
    'Kinematika & Dinamika Gerak Klasik'
  );
  assert.equal(
    stripRedundantChapterPrefix('Bab 9 - Ilmu Kebumian & Seismologi', 9),
    'Ilmu Kebumian & Seismologi'
  );
  assert.equal(
    stripRedundantChapterPrefix('Termodinamika Kimia Modern', 4),
    'Termodinamika Kimia Modern'
  );
});

test('getShortJenjangLabel and resolveMerdekaPhaseLabel resolve Indonesian phases accurately', () => {
  const base: Omit<CurriculumChapter, 'competencyTier'> = {
    id: 'ch-test',
    chapterNumber: 1,
    domain: 'fisika',
    title: 'Bab 1: Tes',
    shortTitle: 'Tes',
    overviewDescription: 'Desc',
    targetGrades: 'Kelas X–XII',
    coreCompetencies: [],
    prerequisites: [],
    realWorldTheme: 'Tema uji',
    moduleIds: ['newton-incline'],
  };
  const smpChapter: CurriculumChapter = { ...base, competencyTier: 'Dasar (SMP)' };
  const smaChapter: CurriculumChapter = { ...base, competencyTier: 'Menengah (SMA)' };
  const uniChapter: CurriculumChapter = { ...base, competencyTier: 'Lanjut (Mahasiswa / OSN)' };

  assert.equal(getShortJenjangLabel(smpChapter), 'SMP');
  assert.equal(resolveMerdekaPhaseLabel(smpChapter), 'Fase D');
  assert.equal(getShortJenjangLabel(smaChapter), 'SMA');
  assert.equal(resolveMerdekaPhaseLabel(smaChapter), 'Fase E–F');
  assert.equal(getShortJenjangLabel(uniChapter), 'Mahasiswa');
  assert.equal(resolveMerdekaPhaseLabel(uniChapter), 'PT / OSN');
});
