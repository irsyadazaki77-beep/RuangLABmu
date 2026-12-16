import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizeDrLabMuUIActions,
  deriveContextualDrLabMuActions,
  formatDrLabMuActionChipLabel,
} from './drLabMuActions';

test('sanitizeDrLabMuUIActions filters invalid actions and clamps slider duration', () => {
  const cleaned = sanitizeDrLabMuUIActions([
    { type: 'FOCUS_CAMERA', target: 'burette_tip' },
    { type: 'FOCUS_CAMERA', target: 'unknown_hacked_target' },
    { type: 'TOGGLE_XRAY', enabled: true },
    { type: 'HIGHLIGHT_SLIDER', paramKey: 'titrantAddedMl', durationMs: 999999 },
    { type: 'HIGHLIGHT_SLIDER', paramKey: 'bad key with spaces!!', durationMs: 2000 },
    { type: 'SET_SIMULATION_STATE', action: 'play' },
    { type: 'SET_SIMULATION_STATE', action: 'drop_table' },
  ]);

  assert.equal(cleaned.length, 4);
  assert.deepEqual(cleaned[0], { type: 'FOCUS_CAMERA', target: 'burette_tip' });
  assert.deepEqual(cleaned[1], { type: 'TOGGLE_XRAY', enabled: true });
  assert.deepEqual(cleaned[2], {
    type: 'HIGHLIGHT_SLIDER',
    paramKey: 'titrantAddedMl',
    durationMs: 8000,
  });
  assert.deepEqual(cleaned[3], { type: 'SET_SIMULATION_STATE', action: 'play' });
});

test('deriveContextualDrLabMuActions infers domain-specific 3D camera, X-Ray, and slider actions offline', () => {
  const chemActions = deriveContextualDrLabMuActions({
    domain: 'Kimia',
    topic: 'acid-base-titration',
    studentQuery: 'Kenapa warna indikator berubah di ujung buret?',
  });
  assert.ok(chemActions.some((a) => a.type === 'FOCUS_CAMERA' && a.target === 'burette_tip'));
  assert.ok(chemActions.some((a) => a.type === 'HIGHLIGHT_SLIDER' && a.paramKey === 'titrantAddedMl'));

  const heartActions = deriveContextualDrLabMuActions({
    domain: 'Biologi',
    topic: 'anatomy-cardiovascular-heart',
    studentQuery: 'Bagaimana aliran darah di ventrikel kiri saat pembuluh menyempit?',
  });
  assert.ok(heartActions.some((a) => a.type === 'FOCUS_CAMERA' && a.target === 'left_ventricle'));
  assert.ok(heartActions.some((a) => a.type === 'TOGGLE_XRAY' && a.enabled === true));
  assert.ok(heartActions.some((a) => a.type === 'HIGHLIGHT_SLIDER' && a.paramKey === 'vesselRadiusRatio'));

  const pendActions = deriveContextualDrLabMuActions({
    domain: 'Fisika',
    topic: 'pendulum-harmonic',
    studentQuery: 'Pengaruh panjang tali bandul terhadap periode?',
  });
  assert.ok(pendActions.some((a) => a.type === 'FOCUS_CAMERA' && a.target === 'pendulum_bob'));
  assert.ok(pendActions.some((a) => a.type === 'HIGHLIGHT_SLIDER' && a.paramKey === 'pendulumLength'));

  const exoActions = deriveContextualDrLabMuActions({
    domain: 'Astronomi',
    topic: 'exoplanet-transit',
    studentQuery: 'Mengapa kurva cahaya transit eksoplanet menurun saat melintas?',
  });
  assert.ok(exoActions.some((a) => a.type === 'FOCUS_CAMERA' && a.target === 'planet_focus'));
  assert.ok(exoActions.some((a) => a.type === 'HIGHLIGHT_SLIDER' && a.paramKey === 'exoplanetRadiusEarth'));

  const ecoActions = deriveContextualDrLabMuActions({
    domain: 'Biologi',
    topic: 'predator-prey-dynamics',
    studentQuery: 'Mengapa siklus populasi predator tertinggal dari mangsa?',
  });
  assert.ok(ecoActions.some((a) => a.type === 'HIGHLIGHT_SLIDER' && a.paramKey === 'preyPopulationX'));

  const earthSeismicActions = deriveContextualDrLabMuActions({
    domain: 'Kebumian',
    topic: 'earth-seismology-waves',
    studentQuery: 'Bagaimana pengaruh jarak episentrum terhadap waktu tiba gelombang P dan S?',
  });
  assert.ok(
    earthSeismicActions.some(
      (a) => a.type === 'HIGHLIGHT_SLIDER' && a.paramKey === 'epicenterDistanceKm'
    )
  );

  const earthTectonicActions = deriveContextualDrLabMuActions({
    domain: 'Kebumian',
    topic: 'earth-plate-tectonics',
    studentQuery: 'Pengaruh laju subduksi lempeng tektonik terhadap magma?',
  });
  assert.ok(
    earthTectonicActions.some(
      (a) => a.type === 'HIGHLIGHT_SLIDER' && a.paramKey === 'convergenceRateCmYr'
    )
  );

  const earthClimateActions = deriveContextualDrLabMuActions({
    domain: 'Kebumian',
    topic: 'earth-atmosphere-greenhouse',
    studentQuery: 'Dampak kenaikan CO2 dan efek rumah kaca pada atmosfer?',
  });
  assert.ok(
    earthClimateActions.some((a) => a.type === 'HIGHLIGHT_SLIDER' && a.paramKey === 'co2Ppm')
  );
});

test('formatDrLabMuActionChipLabel produces readable Indonesian labels', () => {
  assert.equal(
    formatDrLabMuActionChipLabel({ type: 'FOCUS_CAMERA', target: 'planet_focus' }),
    'Fokus Kamera: Fokus Planet Orbit'
  );
  assert.equal(
    formatDrLabMuActionChipLabel({ type: 'TOGGLE_XRAY', enabled: true }),
    'Aktifkan Mode X-Ray'
  );
});

test('Kebumian Socratic engines produce authentic Earth Science guidance without leaking Astronomy/Kepler text', async () => {
  const { generateOfflineSocraticMentorResponse } = await import('./offlineDrLabMuEngine');
  const {
    buildDrLabMuTelemetry,
    generateSocraticDrLabMuResponse,
  } = await import('./scienceEngine');
  const {
    INITIAL_PHYSICS_PARAMS,
    INITIAL_CHEMISTRY_PARAMS,
    INITIAL_ASTRONOMY_PARAMS,
  } = await import('../stores/initialLabParams');

  const offlineSeismic = generateOfflineSocraticMentorResponse({
    domain: 'Kebumian',
    topic: 'earth-seismology-waves',
    educationLevel: 'SMA',
    recordedData: [
      { numericX: 50, y1: 6.2 },
      { numericX: 100, y1: 12.4 },
      { numericX: 150, y1: 18.6 },
    ],
    analytics: { rSquared: 0.998, slope: 0.124 },
    studentQuery: 'Bagaimana gelombang gempa P dan S menentukan jarak episentrum?',
  });
  assert.ok(
    offlineSeismic.formattedText.toLowerCase().includes('gelombang') ||
      offlineSeismic.formattedText.toLowerCase().includes('seism'),
    'Expected Earth Science seismic terminology'
  );
  assert.ok(
    !offlineSeismic.formattedText.toLowerCase().includes('kepler'),
    'Must not leak Kepler/Astronomy analogy into Kebumian domain'
  );

  const telemetry = buildDrLabMuTelemetry(
    'Kebumian',
    'sma',
    INITIAL_PHYSICS_PARAMS,
    INITIAL_CHEMISTRY_PARAMS,
    INITIAL_ASTRONOMY_PARAMS,
    [
      {
        id: 'EAR-1',
        timestamp: '10:00',
        studentName: 'Alya Pratama',
        groupId: 'Kelompok 1',
        domain: 'Kebumian',
        moduleId: 'earth-seismology-waves',
        experimentTitle: 'Seismologi & Rambat Gelombang Gempa P-S',
        parametersSummary: 'd = 100 km',
        keyMetrics: { deltaT: 12.4 },
        numericX: 100,
        numericY1: 12.4,
        notes: 'Uji 1',
      },
      {
        id: 'EAR-2',
        timestamp: '10:02',
        studentName: 'Alya Pratama',
        groupId: 'Kelompok 1',
        domain: 'Kebumian',
        moduleId: 'earth-seismology-waves',
        experimentTitle: 'Seismologi & Rambat Gelombang Gempa P-S',
        parametersSummary: 'd = 200 km',
        keyMetrics: { deltaT: 24.8 },
        numericX: 200,
        numericY1: 24.8,
        notes: 'Uji 2',
      },
    ],
    'Mengapa selisih waktu tiba gelombang P dan S makin besar?'
  );
  assert.equal(telemetry.domain, 'Kebumian');
  assert.equal(telemetry.topic, 'earth-seismology-waves');

  const socraticResp = generateSocraticDrLabMuResponse(telemetry);
  assert.ok(socraticResp.formattedText.includes('Seismologi'));
  assert.ok(!socraticResp.formattedText.includes('Hukum Kepler'));
});

test('WebSocket contracts and handlers support record:update, record:updated, student record deletion, and Kebumian tasks', async () => {
  const {
    ClientToServerMessageSchema,
    ServerToClientMessageSchema,
  } = await import('../shared/contracts/wsContracts');
  const {
    handleRecordCreate,
    handleRecordUpdate,
    handleRecordDelete,
    handleTaskCreate,
  } = await import('../../server/ws/labActivityHandlers');

  const parsedClientUpdate = ClientToServerMessageSchema.safeParse({
    type: 'record:update',
    payload: {
      id: 'REC-101',
      numericX: 42.5,
      numericY1: 9.81,
      notes: 'Koreksi pembacaan stopwatch',
    },
  });
  assert.ok(parsedClientUpdate.success, 'record:update should pass ClientToServerMessageSchema');

  const parsedServerUpdated = ServerToClientMessageSchema.safeParse({
    type: 'record:updated',
    payload: {
      record: {
        id: 'REC-101',
        timestamp: '10:15',
        studentName: 'Alya Pratama',
        groupId: 'Kelompok 1',
        domain: 'Kebumian',
        experimentTitle: 'Seismologi Gempa',
        parametersSummary: 'd=42.5km',
        keyMetrics: { deltaT: 9.81 },
        numericX: 42.5,
        numericY1: 9.81,
        notes: 'Koreksi pembacaan stopwatch',
      },
    },
  });
  assert.ok(parsedServerUpdated.success, 'record:updated should pass ServerToClientMessageSchema');

  const broadcasted: unknown[] = [];
  const scopedState = {
    experimentRecords: [] as Array<Record<string, unknown>>,
    groupTasks: [] as Array<Record<string, unknown>>,
    collabNotes: [] as Array<Record<string, unknown>>,
    studentRoster: [] as Array<Record<string, unknown>>,
    notifications: [] as Array<Record<string, unknown>>,
    gradeOverrides: {},
  };
  let persistCalls = 0;

  const mockServices = {
    state: {
      activeLabRooms: new Map(),
      getScopedActivityState: () => scopedState,
      persistServerState: () => {
        persistCalls += 1;
      },
    },
    broadcastAll: (msg: unknown) => broadcasted.push(msg),
    broadcastRoom: (_r: string, msg: unknown) => broadcasted.push(msg),
    broadcastSchool: (_s: string, msg: unknown) => broadcasted.push(msg),
    broadcastGroup: (_g: string | null | undefined, msg: unknown) => broadcasted.push(msg),
  } as unknown as Parameters<typeof handleRecordCreate>[1];

  const studentWs = {
    socketId: 'sock-student-1',
    userId: 'stu-alya',
    userName: 'Alya Pratama',
    role: 'Siswa',
    groupId: 'Kelompok 1',
    schoolId: 'default-school',
    sessionClaims: { sub: 'stu-alya', role: 'student' },
  } as unknown as Parameters<typeof handleRecordCreate>[2];

  handleRecordCreate(
    {
      id: 'REC-101',
      timestamp: '10:15',
      studentName: 'Alya Pratama',
      groupId: 'Kelompok 1',
      domain: 'Kebumian',
      experimentTitle: 'Seismologi Gempa',
      parametersSummary: 'd=40km',
      keyMetrics: { deltaT: 8.5 },
      numericX: 40,
      numericY1: 8.5,
      notes: 'Data awal',
    },
    mockServices,
    studentWs
  );
  assert.equal(scopedState.experimentRecords.length, 1);

  handleRecordUpdate(
    {
      id: 'REC-101',
      numericX: 42.5,
      numericY1: 9.81,
      notes: 'Koreksi pembacaan stopwatch',
    },
    mockServices,
    studentWs
  );
  assert.equal(scopedState.experimentRecords[0].numericX, 42.5);
  assert.equal(scopedState.experimentRecords[0].numericY1, 9.81);
  assert.equal(scopedState.experimentRecords[0].notes, 'Koreksi pembacaan stopwatch');

  // Verify student can delete their own record, and it persists
  handleRecordDelete('REC-101', mockServices, studentWs);
  assert.equal(scopedState.experimentRecords.length, 0);

  // Verify Kebumian task creation preserves 'Kebumian' domain
  handleTaskCreate(
    {
      id: 'task-earth-1',
      groupId: 'Kelompok 1',
      title: 'Ukur selisih gelombang P-S pada 3 stasiun',
      domain: 'Kebumian',
    },
    mockServices,
    studentWs
  );
  assert.equal(scopedState.groupTasks.length, 1);
  assert.equal(scopedState.groupTasks[0].domain, 'Kebumian');
  assert.ok(persistCalls >= 4);
});

test('pruneExpiredJoinPinAttempts sweeps expired entries and enforces max tracked keys', async () => {
  const {
    handleRoomJoin,
    pruneExpiredJoinPinAttempts,
    resetJoinPinAttemptsForTest,
    getJoinPinAttemptsCountForTest,
    JOIN_PIN_WINDOW_MS,
  } = await import('../../server/ws/wsRoomManager');

  resetJoinPinAttemptsForTest();
  assert.equal(getJoinPinAttemptsCountForTest(), 0);

  const activeLabRooms = new Map([
    [
      'LAB-TEST',
      {
        roomId: 'LAB-TEST',
        pin: '654321',
        schoolId: 'default-school',
        domain: 'physics',
        moduleId: 'newton-incline',
        isFrozenByTeacher: false,
        createdAt: Date.now(),
        clients: {},
      },
    ],
  ]);

  const mockServices = {
    state: {
      activeLabRooms,
      parameterLocks: new Map(),
      getScopedActivityState: () => ({
        experimentRecords: [],
        groupTasks: [],
        collabNotes: [],
        studentRoster: [],
        notifications: [],
        gradeOverrides: {},
      }),
      getLatestRoomSimulationSnapshot: () => null,
      touchLabRoom: () => {},
    },
    broadcastRoom: () => {},
    broadcastAll: () => {},
  } as unknown as Parameters<typeof handleRoomJoin>[2];

  for (let i = 0; i < 6; i += 1) {
    const fakeWs = {
      socketId: `sock-rate-${i}`,
      remoteIp: `10.0.0.${i}`,
      send: () => {},
    } as unknown as Parameters<typeof handleRoomJoin>[0];
    handleRoomJoin(
      fakeWs,
      { roomId: 'LAB-TEST', pin: '000000', name: `User ${i}`, role: 'student' },
      mockServices
    );
  }

  assert.equal(getJoinPinAttemptsCountForTest(), 6);

  // Enforce maxKeys cap
  const cappedPruned = pruneExpiredJoinPinAttempts(Date.now(), 3);
  assert.equal(cappedPruned, 3);
  assert.equal(getJoinPinAttemptsCountForTest(), 3);

  // Sweep after window expires
  const futurePruned = pruneExpiredJoinPinAttempts(Date.now() + JOIN_PIN_WINDOW_MS + 5_000);
  assert.equal(futurePruned, 3);
  assert.equal(getJoinPinAttemptsCountForTest(), 0);
});

test('getExperimentById resolves mode IDs and legacy/URL aliases to canonical catalog modules', async () => {
  const { getExperimentById } = await import('../registry/experimentRegistry');

  const seismic = getExperimentById('earth-seismology-waves');
  assert.ok(seismic, 'earth-seismology-waves should resolve to earth-seismic-waves');
  assert.equal(seismic.id, 'earth-seismic-waves');
  assert.equal(seismic.domain, 'kebumian');

  const volcano = getExperimentById('earth-plate-tectonics');
  assert.ok(volcano, 'earth-plate-tectonics should resolve to earth-plate-volcano');
  assert.equal(volcano.id, 'earth-plate-volcano');

  const greenhouse = getExperimentById('earth-atmosphere-greenhouse');
  assert.ok(greenhouse, 'earth-atmosphere-greenhouse should resolve to earth-greenhouse-radiation');
  assert.equal(greenhouse.id, 'earth-greenhouse-radiation');

  const projectile = getExperimentById('projectile-gravity');
  assert.ok(projectile, 'projectile-gravity should resolve to projectile-motion');
  assert.equal(projectile.id, 'projectile-motion');

  const electro = getExperimentById('electrochemistry-cell');
  assert.ok(electro, 'electrochemistry-cell should resolve to redox-electrochemistry');
  assert.equal(electro.id, 'redox-electrochemistry');
});


