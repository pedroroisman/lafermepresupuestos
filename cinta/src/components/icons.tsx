// Íconos de trazo propios (sin emojis ni librerías genéricas).
const common = {
  width: 22,
  height: 22,
  viewBox: "0 0 22 22",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

export const icons = {
  hoy: () => (<svg {...common}><circle cx="11" cy="11" r="8" /><path d="M11 6v5l3 2" /></svg>),
  presupuestos: () => (<svg {...common}><path d="M6 3h7l4 4v12H6z" /><path d="M13 3v4h4M9 12h5M9 15h5" /></svg>),
  calcular: () => (<svg {...common}><path d="M3 14h16v5H3z" /><path d="M6 14v-2M9 14v-3M12 14v-2M15 14v-3" /></svg>),
  clientes: () => (<svg {...common}><circle cx="11" cy="8" r="3.5" /><path d="M4 19c1-4 4-5.5 7-5.5s6 1.5 7 5.5" /></svg>),
  resumen: () => (<svg {...common}><path d="M4 18V9M9 18V4M14 18v-6M19 18V7" /></svg>),
  ajustes: () => (<svg {...common}><circle cx="11" cy="11" r="3" /><path d="M11 2v3M11 17v3M2 11h3M17 11h3M4.6 4.6l2.1 2.1M15.3 15.3l2.1 2.1M4.6 17.4l2.1-2.1M15.3 6.7l2.1-2.1" /></svg>),
};

export type IconName = keyof typeof icons;
