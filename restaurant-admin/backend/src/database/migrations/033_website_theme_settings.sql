-- Website theme settings (singleton): curated presets + fine-tuned tokens/layout.

CREATE TABLE IF NOT EXISTS website_theme_settings (
  id          VARCHAR(36)  NOT NULL PRIMARY KEY,
  preset_id   VARCHAR(60)  NOT NULL DEFAULT 'midnight_ember',
  tokens      JSON         NOT NULL,
  layout      JSON         NOT NULL,
  updated_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO website_theme_settings (id, preset_id, tokens, layout)
VALUES (
  'theme_default',
  'midnight_ember',
  JSON_OBJECT(
    'primary', 'oklch(0.585 0.245 27)',
    'primaryGlow', 'oklch(0.68 0.22 25)',
    'background', 'oklch(0.08 0.005 17)',
    'surface', 'oklch(0.135 0.005 17)',
    'card', 'oklch(0.175 0.008 17)',
    'foreground', 'oklch(0.985 0 0)',
    'cardForeground', 'oklch(0.985 0 0)',
    'primaryForeground', 'oklch(0.985 0 0)',
    'secondary', 'oklch(0.22 0.008 17)',
    'secondaryForeground', 'oklch(0.985 0 0)',
    'muted', 'oklch(0.22 0.008 17)',
    'mutedForeground', 'oklch(0.68 0.01 17)',
    'accent', 'oklch(0.68 0.22 25)',
    'accentForeground', 'oklch(0.985 0 0)',
    'destructive', 'oklch(0.62 0.24 27)',
    'destructiveForeground', 'oklch(0.985 0 0)',
    'border', 'oklch(1 0 0 / 8%)',
    'input', 'oklch(1 0 0 / 12%)',
    'ring', 'oklch(0.585 0.245 27)',
    'fontDisplay', 'Space Grotesk',
    'fontSans', 'Inter',
    'radius', '0.75rem'
  ),
  JSON_OBJECT(
    'heroStyle', 'inset',
    'navStyle', 'split',
    'density', 'comfortable',
    'fontScale', 'md'
  )
)
ON DUPLICATE KEY UPDATE id = id;
