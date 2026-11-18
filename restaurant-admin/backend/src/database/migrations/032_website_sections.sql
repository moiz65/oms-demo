-- Website section management: hero banners + promo popups (extensible via type).

CREATE TABLE IF NOT EXISTS website_sections (
  id            VARCHAR(36)  NOT NULL PRIMARY KEY,
  type          ENUM('hero_banner', 'promo_popup') NOT NULL,
  title         VARCHAR(180) NOT NULL,
  image         VARCHAR(500) NULL,
  cta_label     VARCHAR(80)  NULL,
  cta_url       VARCHAR(500) NULL,
  sort_order    INT          NOT NULL DEFAULT 0,
  active        TINYINT(1)   NOT NULL DEFAULT 1,
  start_at      DATETIME     NULL,
  end_at        DATETIME     NULL,
  branch_id     VARCHAR(36)  NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_sections_public (type, active, branch_id, sort_order),
  INDEX idx_sections_schedule (start_at, end_at),
  CONSTRAINT fk_sections_branch FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
