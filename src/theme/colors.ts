/**
 * Paleta FIRE — Força Imediata de Resgate Espiritual
 * Dark-first. Interface operacional, não corporativa.
 */
export const colors = {
  brand: {
    primary:   '#C8102E', // vermelho FIRE — ação, missão, urgência
    secondary: '#1A1A2E', // azul escuro — autoridade, profundidade
    accent:    '#F5A623', // âmbar — alerta, atenção
  },
  status: {
    active:   '#00C851', // verde — presente / IN
    standby:  '#F5A623', // âmbar — aguardando
    out:      '#6C757D', // cinza — fora / OUT
    critical: '#FF4444', // vermelho crítico
  },
  background: {
    primary:  '#0D0D1A', // fundo principal (preto profundo)
    surface:  '#16213E', // cards, elementos elevados
    elevated: '#1E2D4F', // modais, overlays
  },
  text: {
    primary:   '#FFFFFF',
    secondary: '#A0AEC0',
    muted:     '#4A5568',
    inverse:   '#0D0D1A',
  },
  border:  '#2D3748',
  overlay: 'rgba(13, 13, 26, 0.85)',
} as const;

export type Colors = typeof colors;
