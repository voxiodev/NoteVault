// Keep-style Note Colors & Scenic Illustrated Backgrounds for NoteVault (ES Module)
// Rainbow note palette in exact order: Default, Red, Orange, Yellow, Green, Blue, Indigo, Violet
const SHEET_COLORS = [
    {
      key: "white",
      label: "Default",
      isNone: true,
      swatchLight: "#FFFFFF",
      swatchDark: "#1A2234",
      pageBgLight: "#EEF2F6",
      pageBgDark: "#111827",
      barBgLight: "rgba(218, 232, 246, 0.86)",
      barBgDark: "rgba(22, 30, 46, 0.90)",
      sheetBgLight: "#CFE2F6",
      sheetBgDark: "#1B2436",
      pillBgLight: "rgba(255, 255, 255, 0.52)",
      pillBgDark: "rgba(255, 255, 255, 0.08)",
      textLight: "#1B2026",
      textDark: "#F1F5F9"
    },
    {
      key: "red",
      label: "Red",
      swatchLight: "#EF4444",
      swatchDark: "#DC2626",
      pageBgLight: "#FEE2E2",
      pageBgDark: "#3F151B",
      barBgLight: "rgba(254, 202, 202, 0.88)",
      barBgDark: "rgba(63, 21, 27, 0.90)",
      sheetBgLight: "#FFF1F2",
      sheetBgDark: "#351419",
      pillBgLight: "rgba(255, 255, 255, 0.48)",
      pillBgDark: "rgba(255, 255, 255, 0.10)",
      textLight: "#261214",
      textDark: "#FFE4E6"
    },
    {
      key: "orange",
      label: "Orange",
      swatchLight: "#F97316",
      swatchDark: "#EA580C",
      pageBgLight: "#FFEDD5",
      pageBgDark: "#3E2012",
      barBgLight: "rgba(254, 215, 170, 0.88)",
      barBgDark: "rgba(62, 32, 18, 0.90)",
      sheetBgLight: "#FFF7ED",
      sheetBgDark: "#341B10",
      pillBgLight: "rgba(255, 255, 255, 0.48)",
      pillBgDark: "rgba(255, 255, 255, 0.10)",
      textLight: "#24160D",
      textDark: "#FFEDD5"
    },
    {
      key: "yellow",
      label: "Yellow",
      swatchLight: "#EAB308",
      swatchDark: "#CA8A04",
      pageBgLight: "#FEF9C3",
      pageBgDark: "#382E10",
      barBgLight: "rgba(254, 240, 138, 0.88)",
      barBgDark: "rgba(56, 46, 16, 0.90)",
      sheetBgLight: "#FEFCE8",
      sheetBgDark: "#2F270E",
      pillBgLight: "rgba(255, 255, 255, 0.50)",
      pillBgDark: "rgba(255, 255, 255, 0.10)",
      textLight: "#221D0B",
      textDark: "#FEF9C3"
    },
    {
      key: "green",
      label: "Green",
      swatchLight: "#22C55E",
      swatchDark: "#16A34A",
      pageBgLight: "#DCFCE7",
      pageBgDark: "#112E1E",
      barBgLight: "rgba(187, 247, 208, 0.88)",
      barBgDark: "rgba(17, 46, 30, 0.90)",
      sheetBgLight: "#F0FDF4",
      sheetBgDark: "#10281B",
      pillBgLight: "rgba(255, 255, 255, 0.48)",
      pillBgDark: "rgba(255, 255, 255, 0.10)",
      textLight: "#122419",
      textDark: "#DCFCE7"
    },
    {
      key: "blue",
      label: "Blue",
      swatchLight: "#3B82F6",
      swatchDark: "#2563EB",
      pageBgLight: "#DBEAFE",
      pageBgDark: "#13233F",
      barBgLight: "rgba(191, 219, 254, 0.88)",
      barBgDark: "rgba(19, 35, 63, 0.90)",
      sheetBgLight: "#EFF6FF",
      sheetBgDark: "#111E36",
      pillBgLight: "rgba(255, 255, 255, 0.50)",
      pillBgDark: "rgba(255, 255, 255, 0.10)",
      textLight: "#131E30",
      textDark: "#DBEAFE"
    },
    {
      key: "indigo",
      label: "Indigo",
      swatchLight: "#6366F1",
      swatchDark: "#4F46E5",
      pageBgLight: "#E0E7FF",
      pageBgDark: "#1E1F42",
      barBgLight: "rgba(199, 210, 254, 0.88)",
      barBgDark: "rgba(30, 31, 66, 0.90)",
      sheetBgLight: "#EEF2FF",
      sheetBgDark: "#191A38",
      pillBgLight: "rgba(255, 255, 255, 0.50)",
      pillBgDark: "rgba(255, 255, 255, 0.10)",
      textLight: "#171830",
      textDark: "#E0E7FF"
    },
    {
      key: "violet",
      label: "Violet",
      swatchLight: "#8B5CF6",
      swatchDark: "#7C3AED",
      pageBgLight: "#EDE9FE",
      pageBgDark: "#2A1B45",
      barBgLight: "rgba(221, 214, 254, 0.88)",
      barBgDark: "rgba(42, 27, 69, 0.90)",
      sheetBgLight: "#F5F3FF",
      sheetBgDark: "#23173B",
      pillBgLight: "rgba(255, 255, 255, 0.50)",
      pillBgDark: "rgba(255, 255, 255, 0.10)",
      textLight: "#1E1433",
      textDark: "#EDE9FE"
    }
  ];

  const LEGACY_SHEET_COLOR_MAP = {
    coral: "red",
    peach: "orange",
    mint: "green",
    sky: "blue",
    lavender: "violet"
  };

  // Crisp inline-SVG data URLs matching the exact scenic backgrounds shown in the reference screenshots
  function makeSvgDataUrl(svg) {
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
  }

  const SUNSET_ARCH_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 760" preserveAspectRatio="xMidYMax slice">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#C4D4DC"/>
        <stop offset="68%" stop-color="#CDDCE3"/>
        <stop offset="86%" stop-color="#E7E7DE"/>
        <stop offset="100%" stop-color="#F2EAE0"/>
      </linearGradient>
    </defs>
    <rect width="420" height="760" fill="url(#sky)"/>
    <g transform="translate(150 676)">
      <circle r="192" fill="#EC9A68"/>
      <circle r="168" fill="#EE9E6D" stroke="#F6C8A4" stroke-width="2" stroke-opacity="0.55"/>
      <circle r="144" fill="#F0A373" stroke="#F8D2B4" stroke-width="2" stroke-opacity="0.58"/>
      <circle r="120" fill="#F2AB7E" stroke="#FADBC2" stroke-width="2" stroke-opacity="0.6"/>
      <circle r="96" fill="#F5B890" stroke="#FDE5D2" stroke-width="2" stroke-opacity="0.62"/>
      <circle r="72" fill="#F7EAD8"/>
      <circle r="3" cy="-8" fill="#EC9A68"/>
    </g>
    <rect y="646" width="420" height="114" fill="#9DC4DF" fill-opacity="0.72"/>
    <rect x="82" y="646" width="112" height="114" fill="#C9DDEA" fill-opacity="0.45"/>
  </svg>`;

  const SUNSET_ARCH_THUMB = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
    <rect width="80" height="80" fill="#C5D9E6"/>
    <circle cx="44" cy="54" r="30" fill="#EC9A68"/>
    <circle cx="44" cy="54" r="24" fill="#F0A87A" stroke="#F9DEC8" stroke-width="1.2"/>
    <circle cx="44" cy="54" r="18" fill="#F4B78F" stroke="#FCE7D5" stroke-width="1.2"/>
    <circle cx="44" cy="54" r="11" fill="#F7EAD8"/>
    <rect y="54" width="80" height="26" fill="#9FC5DE" fill-opacity="0.82"/>
    <rect x="18" y="54" width="32" height="26" fill="#DCEAF4" fill-opacity="0.65"/>
  </svg>`;

  const BEACH_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 760" preserveAspectRatio="xMidYMax slice">
    <rect width="420" height="760" fill="#CFE7EC"/>
    <rect y="560" width="420" height="200" fill="#89C9D6" fill-opacity="0.58"/>
    <rect y="630" width="420" height="130" fill="#F2E4C9" fill-opacity="0.85"/>
    <g transform="translate(275 560) rotate(-8)">
      <rect x="-4" y="-5" width="8" height="150" rx="4" fill="#5A7E75"/>
      <path d="M-92,0 A92,62 0 0 1 92,0 Z" fill="#F6F2EA"/>
      <path d="M-92,0 A92,62 0 0 1 -46,-54 L0,0 Z" fill="#DC6F42"/>
      <path d="M-46,-54 A92,62 0 0 1 0,-62 L0,0 Z" fill="#F6F2EA"/>
      <path d="M0,-62 A92,62 0 0 1 46,-54 L0,0 Z" fill="#DC6F42"/>
      <path d="M46,-54 A92,62 0 0 1 92,0 L0,0 Z" fill="#E89263"/>
    </g>
  </svg>`;

  const BEACH_THUMB = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
    <rect width="80" height="80" fill="#CFE7EC"/>
    <rect y="50" width="80" height="30" fill="#86C8D6"/>
    <rect x="38" y="34" width="4" height="46" rx="2" fill="#4E7368"/>
    <path d="M8,38 A32,22 0 0 1 72,38 Z" fill="#F7F3EC"/>
    <path d="M8,38 A32,22 0 0 1 26,18 L40,38 Z" fill="#D96B3E"/>
    <path d="M40,16 A32,22 0 0 1 56,19 L40,38 Z" fill="#D96B3E"/>
    <path d="M56,19 A32,22 0 0 1 72,38 Z" fill="#E69265"/>
  </svg>`;

  const GROCERIES_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 760" preserveAspectRatio="xMidYMax slice">
    <rect width="420" height="760" fill="#F6C8A5"/>
    <g transform="translate(270 605)">
      <path d="M-24,48 L-10,-8 L14,-8 L22,48 Z" fill="#9BB598"/>
      <circle cx="-26" cy="-18" r="30" fill="#8DA98A"/>
      <circle cx="8" cy="-30" r="34" fill="#97B494"/>
      <circle cx="34" cy="-10" r="24" fill="#7F9B7C"/>
      <circle cx="-86" cy="24" r="24" fill="#EA7B60"/>
      <path d="M-92,0 L-86,8 L-80,0" stroke="#7F9B7C" stroke-width="5" stroke-linecap="round"/>
    </g>
  </svg>`;

  const GROCERIES_THUMB = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
    <rect width="80" height="80" fill="#F4C09B"/>
    <rect x="40" y="42" width="12" height="24" rx="4" fill="#8FB08D" transform="rotate(-12 46 54)"/>
    <circle cx="36" cy="34" r="14" fill="#8BA888"/>
    <circle cx="52" cy="30" r="13" fill="#9BB698"/>
    <circle cx="24" cy="48" r="9" fill="#E8785D"/>
  </svg>`;

  const PENCIL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 760" preserveAspectRatio="xMidYMax slice">
    <rect width="420" height="760" fill="#FBE59F"/>
    <g transform="translate(285 620)">
      <polygon points="-24,140 -24,-30 24,-30 24,140" fill="#F3BA52"/>
      <polygon points="-24,-30 0,-96 24,-30" fill="#F7D8AE"/>
      <polygon points="-8,-74 0,-96 8,-74" fill="#8B6334"/>
      <path d="M-90,140 Q0,-40 120,40 L120,140 Z" fill="#F8D26E" fill-opacity="0.55"/>
    </g>
  </svg>`;

  const PENCIL_THUMB = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
    <rect width="80" height="80" fill="#FCE59A"/>
    <path d="M22,8 Q22,52 40,68 Q58,52 58,8 Z" fill="#F7C75C"/>
    <path d="M26,42 L40,68 L54,42 Z" fill="#F8E2B8"/>
    <path d="M36,60 L40,68 L44,60 Z" fill="#9C6A2E"/>
  </svg>`;

  const FOREST_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 760" preserveAspectRatio="xMidYMax slice">
    <rect width="420" height="760" fill="#DCE9C8"/>
    <path d="M0,630 Q140,590 290,625 Q360,640 420,615 L420,760 L0,760 Z" fill="#A8C483"/>
    <g fill="#5B7850" fill-opacity="0.82">
      <rect x="64" y="545" width="8" height="100" rx="4"/>
      <rect x="132" y="560" width="7" height="90" rx="3.5"/>
      <rect x="290" y="540" width="8" height="110" rx="4"/>
      <rect x="355" y="555" width="7" height="95" rx="3.5"/>
    </g>
    <g fill="#8BB06E">
      <circle cx="68" cy="520" r="46"/>
      <circle cx="136" cy="535" r="40"/>
      <circle cx="294" cy="516" r="48"/>
      <circle cx="358" cy="530" r="42"/>
    </g>
  </svg>`;

  const FOREST_THUMB = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
    <rect width="80" height="80" fill="#DCE9C8"/>
    <rect y="54" width="80" height="26" fill="#A7C281"/>
    <rect x="16" y="34" width="4" height="28" fill="#5D7850"/>
    <rect x="36" y="38" width="4" height="26" fill="#5D7850"/>
    <rect x="56" y="34" width="4" height="28" fill="#5D7850"/>
    <circle cx="18" cy="28" r="14" fill="#8BB06E"/>
    <circle cx="38" cy="30" r="15" fill="#9BBF7D"/>
    <circle cx="58" cy="26" r="14" fill="#80A463"/>
  </svg>`;

  const AURORA_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 760" preserveAspectRatio="xMidYMax slice">
    <defs>
      <linearGradient id="auroraBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#E4E9FF"/>
        <stop offset="52%" stop-color="#F2E2FA"/>
        <stop offset="100%" stop-color="#D7F3F2"/>
      </linearGradient>
      <radialGradient id="auroraGlow1" cx="0.2" cy="0.28" r="0.55">
        <stop offset="0%" stop-color="#818CF8" stop-opacity="0.45"/>
        <stop offset="100%" stop-color="#818CF8" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="auroraGlow2" cx="0.82" cy="0.72" r="0.6">
        <stop offset="0%" stop-color="#F472B6" stop-opacity="0.38"/>
        <stop offset="100%" stop-color="#F472B6" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="420" height="760" fill="url(#auroraBg)"/>
    <rect width="420" height="760" fill="url(#auroraGlow1)"/>
    <rect width="420" height="760" fill="url(#auroraGlow2)"/>
    <path d="M0,610 Q110,555 220,595 T420,575 L420,760 L0,760 Z" fill="#A5B4FC" fill-opacity="0.36"/>
    <path d="M0,665 Q140,630 270,668 T420,645 L420,760 L0,760 Z" fill="#67E8F9" fill-opacity="0.30"/>
  </svg>`;

  const AURORA_THUMB = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
    <defs>
      <linearGradient id="at" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#A5B4FC"/>
        <stop offset="50%" stop-color="#F472B6"/>
        <stop offset="100%" stop-color="#67E8F9"/>
      </linearGradient>
    </defs>
    <rect width="80" height="80" fill="url(#at)"/>
    <circle cx="24" cy="24" r="22" fill="#FFFFFF" fill-opacity="0.22"/>
    <path d="M0,56 Q24,44 46,54 T80,48 L80,80 L0,80 Z" fill="#FFFFFF" fill-opacity="0.26"/>
  </svg>`;

  const CUSTOM_GRADIENT_THUMB = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
    <defs>
      <linearGradient id="cg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#6366F1"/>
        <stop offset="50%" stop-color="#EC4899"/>
        <stop offset="100%" stop-color="#F59E0B"/>
      </linearGradient>
    </defs>
    <rect width="80" height="80" fill="url(#cg)"/>
    <circle cx="58" cy="22" r="14" fill="#FFFFFF" fill-opacity="0.22"/>
    <circle cx="40" cy="40" r="16" fill="#0F172A" fill-opacity="0.24"/>
    <path d="M40 31v18M31 40h18" stroke="#FFFFFF" stroke-width="3.4" stroke-linecap="round"/>
  </svg>`;

  const CUSTOM_GRADIENTS = [
    { key: "grad:#6366f1:#ec4899:135", label: "Indigo Rose", color1: "#6366f1", color2: "#ec4899", angle: 135 },
    { key: "grad:#0ea5e9:#10b981:135", label: "Ocean Mint", color1: "#0ea5e9", color2: "#10b981", angle: 135 },
    { key: "grad:#f97316:#f43f5e:135", label: "Sunset Glow", color1: "#f97316", color2: "#f43f5e", angle: 135 },
    { key: "grad:#8b5cf6:#38bdf8:135", label: "Cosmic Sky", color1: "#8b5cf6", color2: "#38bdf8", angle: 135 },
    { key: "grad:#e0e7ff:#fce7f3:135", label: "Pastel Silk", color1: "#e0e7ff", color2: "#fce7f3", angle: 135 },
    { key: "grad:#1e1b4b:#312e81:135", label: "Midnight", color1: "#1e1b4b", color2: "#312e81", angle: 135 }
  ];

  const BACKGROUNDS = [
    {
      key: "none",
      label: "No background",
      isNone: true,
      url: "",
      thumbUrl: "",
      pageBg: "",
      barBg: "",
      sheetBg: "",
      textColor: ""
    },
    {
      key: "sunset_arch",
      label: "Sunset arch",
      url: makeSvgDataUrl(SUNSET_ARCH_SVG),
      thumbUrl: makeSvgDataUrl(SUNSET_ARCH_THUMB),
      pageBg: "#C4D4DC",
      barBg: "rgba(155, 192, 219, 0.72)",
      sheetBg: "#CFE2F6",
      textColor: "#1B2026"
    },
    {
      key: "beach",
      label: "Beach",
      url: makeSvgDataUrl(BEACH_SVG),
      thumbUrl: makeSvgDataUrl(BEACH_THUMB),
      pageBg: "#CFE7EC",
      barBg: "rgba(162, 212, 224, 0.76)",
      sheetBg: "#D8EEF3",
      textColor: "#152529"
    },
    {
      key: "groceries",
      label: "Groceries",
      url: makeSvgDataUrl(GROCERIES_SVG),
      thumbUrl: makeSvgDataUrl(GROCERIES_THUMB),
      pageBg: "#F6C8A5",
      barBg: "rgba(235, 180, 140, 0.78)",
      sheetBg: "#FCE2CE",
      textColor: "#261B14"
    },
    {
      key: "notes_pencil",
      label: "Notes",
      url: makeSvgDataUrl(PENCIL_SVG),
      thumbUrl: makeSvgDataUrl(PENCIL_THUMB),
      pageBg: "#FBE59F",
      barBg: "rgba(236, 206, 122, 0.78)",
      sheetBg: "#FCF0C6",
      textColor: "#262010"
    },
    {
      key: "forest",
      label: "Forest",
      url: makeSvgDataUrl(FOREST_SVG),
      thumbUrl: makeSvgDataUrl(FOREST_THUMB),
      pageBg: "#DCE9C8",
      barBg: "rgba(182, 207, 152, 0.78)",
      sheetBg: "#E6F0D8",
      textColor: "#1B2415"
    },
    {
      key: "aurora_gradient",
      label: "Aurora",
      url: makeSvgDataUrl(AURORA_SVG),
      thumbUrl: makeSvgDataUrl(AURORA_THUMB),
      pageBg: "#E4E9FF",
      barBg: "rgba(196, 205, 248, 0.78)",
      sheetBg: "#EDF0FD",
      textColor: "#191E2D"
    },
    {
      key: "custom_gradient",
      label: "Custom Gradient",
      isCustomPreset: true,
      url: "",
      thumbUrl: makeSvgDataUrl(CUSTOM_GRADIENT_THUMB),
      pageBg: "#1E1B4B",
      barBg: "rgba(15, 23, 42, 0.42)",
      sheetBg: "#1E293B",
      textColor: "#F8FAFC"
    }
  ];

  function hexLuminance(hex) {
    const clean = String(hex || "").replace("#", "");
    if (clean.length !== 6) return 0.5;
    const r = parseInt(clean.slice(0, 2), 16) / 255;
    const g = parseInt(clean.slice(2, 4), 16) / 255;
    const b = parseInt(clean.slice(4, 6), 16) / 255;
    return 0.299 * r + 0.587 * g + 0.114 * b;
  }

  function parseCustomGradientKey(raw) {
    const s = String(raw || "").trim();
    const m = /^grad:#([0-9a-f]{6}):#([0-9a-f]{6})(?::(\d{1,3}))?$/i.exec(s);
    if (!m) return null;
    const color1 = "#" + m[1].toLowerCase();
    const color2 = "#" + m[2].toLowerCase();
    const angleRaw = m[3] !== undefined ? parseInt(m[3], 10) : 135;
    const angle = isNaN(angleRaw) ? 135 : Math.max(0, Math.min(360, angleRaw));
    return {
      key: "grad:" + color1 + ":" + color2 + ":" + angle,
      color1,
      color2,
      angle
    };
  }

  function buildCustomGradientTheme(rawKey) {
    const parsed = parseCustomGradientKey(rawKey);
    if (!parsed) return null;
    const avgLum = (hexLuminance(parsed.color1) + hexLuminance(parsed.color2)) / 2;
    const isLightGrad = avgLum > 0.58;
    const rad = ((parsed.angle - 90) * Math.PI) / 180;
    const x1 = (0.5 - 0.5 * Math.cos(rad)).toFixed(3);
    const y1 = (0.5 - 0.5 * Math.sin(rad)).toFixed(3);
    const x2 = (0.5 + 0.5 * Math.cos(rad)).toFixed(3);
    const y2 = (0.5 + 0.5 * Math.sin(rad)).toFixed(3);

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 760" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="cbg" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">
          <stop offset="0%" stop-color="${parsed.color1}"/>
          <stop offset="100%" stop-color="${parsed.color2}"/>
        </linearGradient>
      </defs>
      <rect width="420" height="760" fill="url(#cbg)"/>
      <circle cx="95" cy="140" r="145" fill="#FFFFFF" fill-opacity="${isLightGrad ? "0.28" : "0.10"}"/>
      <circle cx="340" cy="610" r="185" fill="#FFFFFF" fill-opacity="${isLightGrad ? "0.22" : "0.08"}"/>
    </svg>`;

    const thumbSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80">
      <defs>
        <linearGradient id="cth" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${parsed.color1}"/>
          <stop offset="100%" stop-color="${parsed.color2}"/>
        </linearGradient>
      </defs>
      <rect width="80" height="80" fill="url(#cth)"/>
      <circle cx="24" cy="24" r="16" fill="#FFFFFF" fill-opacity="0.18"/>
    </svg>`;

    return {
      key: parsed.key,
      label: "Custom Gradient",
      isCustomGradient: true,
      isLightSurface: isLightGrad,
      color1: parsed.color1,
      color2: parsed.color2,
      angle: parsed.angle,
      url: makeSvgDataUrl(svg),
      thumbUrl: makeSvgDataUrl(thumbSvg),
      cssGradient: `linear-gradient(${parsed.angle}deg, ${parsed.color1}, ${parsed.color2})`,
      pageBg: parsed.color1,
      barBg: isLightGrad ? "rgba(255, 255, 255, 0.52)" : "rgba(15, 23, 42, 0.42)",
      sheetBg: isLightGrad ? "#F4F6FB" : "#182136",
      textColor: isLightGrad ? "#161D2B" : "#F8FAFC",
      mutedColor: isLightGrad ? "rgba(22, 29, 43, 0.62)" : "rgba(248, 250, 252, 0.72)",
      pillBg: isLightGrad ? "rgba(255, 255, 255, 0.52)" : "rgba(15, 23, 42, 0.34)",
      hoverBg: isLightGrad ? "rgba(15, 23, 42, 0.08)" : "rgba(255, 255, 255, 0.14)",
      borderColor: isLightGrad ? "rgba(15, 23, 42, 0.14)" : "rgba(255, 255, 255, 0.2)"
    };
  }

  function normalizeBackgroundKey(key) {
    const raw = String(key || "none").trim();
    if (!raw || raw.toUpperCase() === "N/A") return "none";
    const parsedGrad = parseCustomGradientKey(raw);
    if (parsedGrad) return parsedGrad.key;
    const lower = raw.toLowerCase();
    const match = BACKGROUNDS.find((b) => b.key === lower && !b.isCustomPreset);
    return match ? match.key : "none";
  }

  function getSheetColor(key) {
    const raw = String(key || "white").toLowerCase();
    const mapped = LEGACY_SHEET_COLOR_MAP[raw] || raw;
    return SHEET_COLORS.find((c) => c.key === mapped) || SHEET_COLORS[0];
  }

  function getBackgroundTheme(key) {
    const raw = String(key || "none").trim();
    const custom = buildCustomGradientTheme(raw);
    if (custom) return custom;
    const lower = raw.toLowerCase();
    return BACKGROUNDS.find((b) => b.key === lower && !b.isCustomPreset) || BACKGROUNDS[0];
  }

const SheetKeepThemes = {
  SHEET_COLORS,
  BACKGROUNDS,
  CUSTOM_GRADIENTS,
  parseCustomGradientKey,
  normalizeBackgroundKey,
  getSheetColor,
  getBackgroundTheme
};

if (typeof window !== "undefined") {
  window.SheetKeepThemes = SheetKeepThemes;
}

export {
  SHEET_COLORS,
  BACKGROUNDS,
  CUSTOM_GRADIENTS,
  parseCustomGradientKey,
  normalizeBackgroundKey,
  getSheetColor,
  getBackgroundTheme
};

export default SheetKeepThemes;
