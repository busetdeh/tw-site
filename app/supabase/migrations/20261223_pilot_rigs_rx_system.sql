-- Pisahkan kolom RX pada tabel pilot_rigs (motors, vtx_system, specs_summary sudah ada)
alter table public.pilot_rigs
  add column if not exists rx_system text;
