-- ============================================================================
-- Migration: Add coming_soon_mode toggle to site_settings
-- Jalankan di Supabase Dashboard -> SQL Editor
-- ============================================================================

alter table public.site_settings
  add column if not exists coming_soon_mode boolean not null default true;
