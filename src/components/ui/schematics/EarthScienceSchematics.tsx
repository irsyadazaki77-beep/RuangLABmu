import React from 'react';

interface DomainSchematicProps {
  moduleId: string;
  keyText: string;
  accent: string;
}

export const EarthScienceSchematics: React.FC<DomainSchematicProps> = ({
  moduleId,
  keyText,
  accent,
}) => {
  // 1. Subduction Plate Tectonics & Stratovolcano Eruption (earth-plate-volcano)
  if (
    moduleId === 'earth-plate-volcano' ||
    keyText.includes('volcano') ||
    keyText.includes('subduksi') ||
    keyText.includes('gunung')
  ) {
    return (
      <g stroke={accent} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* Oceanic Plate diving under Continental Crust */}
        <path d="M 22 66 L 96 66 L 144 96 L 130 100 L 90 76 L 22 76 Z" fill="#334155" fillOpacity="0.45" stroke="#64748b" />
        {/* Deep trench water */}
        <path d="M 22 56 L 98 56 L 96 66 L 22 66 Z" fill="#0ea5e9" fillOpacity="0.24" stroke="#38bdf8" />
        {/* Continental crust + Stratovolcano cone */}
        <path d="M 98 66 L 142 66 L 178 34 L 188 34 L 222 66 L 258 66 L 258 94 L 140 94 Z" fill="#57534e" fillOpacity="0.22" />
        {/* Magma chamber & conduit */}
        <ellipse cx="183" cy="84" rx="18" ry="8" fill="#f97316" fillOpacity="0.42" stroke="#f97316" />
        <line x1="183" y1="76" x2="183" y2="35" stroke="#f97316" strokeWidth="2.4" />
        {/* Plinian eruption ash column */}
        <g className="transition-transform duration-500 group-hover:-translate-y-1">
          <path d="M 176 34 C 170 22, 160 18, 152 14 C 172 10, 198 10, 214 14 C 206 18, 196 22, 190 34" fill="#94a3b8" fillOpacity="0.28" stroke="#cbd5e1" />
        </g>
        <text x="26" y="24" fill="#f97316" fontSize="8.5" fontFamily="IBM Plex Mono, monospace" stroke="none">
          VEI · SiO₂ · H_plume
        </text>
      </g>
    );
  }

  // 2. Tsunami Propagation & Bathymetric Shoaling — Green's Law (earth-tsunami-shoaling)
  if (
    moduleId === 'earth-tsunami-shoaling' ||
    keyText.includes('tsunami') ||
    keyText.includes('shoaling') ||
    keyText.includes('green')
  ) {
    return (
      <g stroke={accent} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* Bathymetric seabed rising from deep ocean (left) to coast (right) */}
        <path
          d="M 22 96 L 122 92 L 188 70 L 232 54 L 258 54 L 258 96 Z"
          fill="#78716c"
          fillOpacity="0.28"
          stroke="#a8a29e"
        />
        {/* Shoaling Tsunami Wave — low amplitude/long wavelength deep -> high steep crest shallow */}
        <path
          d="M 22 54 Q 52 49 82 54 T 136 53 Q 158 43 176 55 Q 194 26 212 52 Q 222 20 232 48"
          stroke="#0ea5e9"
          strokeWidth="2.1"
          className="transition-transform duration-500 group-hover:translate-x-1"
        />
        {/* DART Buoy */}
        <circle cx="72" cy="48" r="3.5" fill="#facc15" stroke="#eab308" />
        <line x1="72" y1="45" x2="72" y2="36" stroke="#facc15" />
        {/* Coastal house */}
        <rect x="238" y="42" width="12" height="12" fill={accent} fillOpacity="0.22" />
        <path d="M 236 42 L 244 35 L 252 42" stroke="#f43f5e" />
        {/* Labels */}
        <text x="26" y="24" fill="#38bdf8" fontSize="8.5" fontFamily="IBM Plex Mono, monospace" stroke="none">
          c = √(gH) · Ap = A₀(H₀/Hp)^¼
        </text>
        <text x="32" y="84" fill="#94a3b8" fontSize="7.5" fontFamily="IBM Plex Mono, monospace" stroke="none">
          H₀ (Dalam)
        </text>
        <text x="176" y="88" fill="#f59e0b" fontSize="7.5" fontFamily="IBM Plex Mono, monospace" stroke="none">
          Shoaling
        </text>
      </g>
    );
  }

  // 3. Seismic P & S Waves (earth-seismic-waves)
  if (
    moduleId === 'earth-seismic-waves' ||
    keyText.includes('seismic') ||
    keyText.includes('seismik') ||
    keyText.includes('gempa')
  ) {
    return (
      <g stroke={accent} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* Crust horizon & hypocenter focus */}
        <line x1="22" y1="54" x2="258" y2="54" strokeOpacity="0.6" />
        <circle cx="84" cy="78" r="5" fill="#f43f5e" stroke="#f43f5e" />
        {/* Concentric P (cyan) and S (amber) wavefront arcs */}
        <circle cx="84" cy="78" r="22" stroke="#f59e0b" strokeDasharray="3 2" />
        <circle cx="84" cy="78" r="38" stroke="#38bdf8" strokeOpacity="0.85" />
        {/* Seismograph trace on right */}
        <path
          d="M 142 34 L 160 34 L 164 26 L 168 42 L 172 30 L 176 38 L 196 34 L 200 18 L 205 50 L 210 20 L 215 46 L 220 34 L 254 34"
          stroke="#10b981"
          strokeWidth="1.6"
        />
        <text x="162" y="18" fill="#38bdf8" fontSize="8" fontFamily="IBM Plex Mono, monospace" stroke="none">
          P
        </text>
        <text x="200" y="14" fill="#f59e0b" fontSize="8" fontFamily="IBM Plex Mono, monospace" stroke="none">
          S (Δt)
        </text>
        <text x="26" y="24" fill={accent} fontSize="8.5" fontFamily="IBM Plex Mono, monospace" stroke="none">
          Δt = d(1/vs - 1/vp)
        </text>
      </g>
    );
  }

  // 4. Greenhouse Radiation Balance (earth-greenhouse-radiation)
  if (
    moduleId === 'earth-greenhouse-radiation' ||
    keyText.includes('greenhouse') ||
    keyText.includes('rumah kaca') ||
    keyText.includes('radiasi')
  ) {
    return (
      <g stroke={accent} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* Earth curvature & atmosphere arc */}
        <path d="M 32 94 Q 140 62 248 94" fill={accent} fillOpacity="0.2" />
        <path d="M 28 60 Q 140 24 252 60" stroke="#38bdf8" strokeDasharray="4 3" />
        {/* Incoming solar ray */}
        <line x1="68" y1="14" x2="112" y2="74" stroke="#facc15" strokeWidth="1.8" />
        <path d="M 106 72 L 112 74 L 112 68" stroke="#facc15" />
        {/* Reflected albedo ray */}
        <line x1="112" y1="74" x2="148" y2="22" stroke="#fde047" strokeDasharray="3 2" />
        {/* Trapped IR bouncing back from CO2 layer */}
        <path d="M 164 74 L 184 44 L 204 74" stroke="#f43f5e" strokeWidth="1.7" />
        <path d="M 199 71 L 204 74 L 205 68" stroke="#f43f5e" />
        <text x="192" y="34" fill="#f43f5e" fontSize="8" fontFamily="IBM Plex Mono, monospace" stroke="none">
          CO₂ IR
        </text>
        <text x="26" y="22" fill="#facc15" fontSize="8.5" fontFamily="IBM Plex Mono, monospace" stroke="none">
          S₀(1-α) · ΔF
        </text>
      </g>
    );
  }

  // 5. Darcy Groundwater Hydrology (earth-hydrology-darcy)
  if (
    moduleId === 'earth-hydrology-darcy' ||
    keyText.includes('darcy') ||
    keyText.includes('hidrologi') ||
    keyText.includes('akuifer')
  ) {
    return (
      <g stroke={accent} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
        {/* Upstream high head piezometer */}
        <rect x="44" y="22" width="16" height="68" rx="2" stroke="#38bdf8" />
        <rect x="45" y="32" width="14" height="58" fill="#0ea5e9" fillOpacity="0.32" stroke="none" />
        {/* Porous aquifer tube */}
        <rect x="60" y="64" width="150" height="24" rx="2" fill="#b45309" fillOpacity="0.22" stroke="#d97706" />
        {/* Downstream lower head piezometer */}
        <rect x="210" y="38" width="16" height="52" rx="2" stroke="#38bdf8" />
        <rect x="211" y="58" width="14" height="32" fill="#0ea5e9" fillOpacity="0.32" stroke="none" />
        {/* Hydraulic head gradient dashed line */}
        <line x1="60" y1="32" x2="210" y2="58" stroke="#38bdf8" strokeDasharray="3 2" />
        {/* Flow arrow inside aquifer */}
        <line x1="94" y1="76" x2="176" y2="76" stroke="#38bdf8" strokeWidth="1.8" />
        <path d="M 171 72 L 176 76 L 171 80" stroke="#38bdf8" />
        <text x="86" y="26" fill={accent} fontSize="8.5" fontFamily="IBM Plex Mono, monospace" stroke="none">
          Q = K·A·(Δh/L)
        </text>
      </g>
    );
  }

  // 6. Default Earth: Radioactive Decay & C-14 Dating (earth-radioactive-decay)
  return (
    <g stroke={accent} strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {/* Axes */}
      <line x1="40" y1="18" x2="40" y2="88" strokeOpacity="0.55" />
      <line x1="40" y1="88" x2="242" y2="88" strokeOpacity="0.55" />
      {/* Exponential decay curve */}
      <path d="M 40 24 C 76 56, 130 76, 236 85" stroke="#22c55e" strokeWidth="2" />
      {/* Half-life step markers */}
      <line x1="40" y1="56" x2="92" y2="56" stroke="#f59e0b" strokeDasharray="3 2" />
      <line x1="92" y1="56" x2="92" y2="88" stroke="#f59e0b" strokeDasharray="3 2" />
      <circle cx="92" cy="56" r="3.5" fill="#f59e0b" stroke="none" />
      <text x="98" y="54" fill="#f59e0b" fontSize="8" fontFamily="IBM Plex Mono, monospace" stroke="none">
        ½ N₀ (T½)
      </text>
      <text x="128" y="28" fill="#22c55e" fontSize="8.5" fontFamily="IBM Plex Mono, monospace" stroke="none">
        N(t) = N₀·(½)^(t/T½)
      </text>
    </g>
  );
};
