"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, MapPin, Plus, Search, X } from "lucide-react";

export const INDONESIAN_CITIES: string[] = [
  // Jabodetabek & Banten
  "Jakarta Pusat",
  "Jakarta Utara",
  "Jakarta Barat",
  "Jakarta Selatan",
  "Jakarta Timur",
  "Kepulauan Seribu",
  "Bogor",
  "Kabupaten Bogor",
  "Depok",
  "Tangerang",
  "Tangerang Selatan",
  "Kabupaten Tangerang",
  "Bekasi",
  "Kabupaten Bekasi",
  "Serang",
  "Cilegon",
  "Lebak",
  "Pandeglang",
  // Jawa Barat
  "Bandung",
  "Kabupaten Bandung",
  "Bandung Barat",
  "Cimahi",
  "Cirebon",
  "Sukabumi",
  "Tasikmalaya",
  "Garut",
  "Karawang",
  "Purwakarta",
  "Subang",
  "Sumedang",
  "Majalengka",
  "Kuningan",
  "Indramayu",
  "Ciamis",
  "Banjar",
  "Pangandaran",
  // Jawa Tengah & DIY
  "Semarang",
  "Surakarta (Solo)",
  "Yogyakarta",
  "Sleman",
  "Bantul",
  "Gunungkidul",
  "Kulon Progo",
  "Magelang",
  "Salatiga",
  "Pekalongan",
  "Tegal",
  "Purwokerto",
  "Banyumas",
  "Cilacap",
  "Kudus",
  "Jepara",
  "Pati",
  "Klaten",
  "Boyolali",
  "Sukoharjo",
  "Karanganyar",
  "Sragen",
  "Wonogiri",
  "Kebumen",
  "Purworejo",
  "Wonosobo",
  "Temanggung",
  "Kendal",
  "Demak",
  "Brebes",
  "Pemalang",
  // Jawa Timur
  "Surabaya",
  "Malang",
  "Batu",
  "Sidoarjo",
  "Gresik",
  "Mojokerto",
  "Pasuruan",
  "Probolinggo",
  "Jember",
  "Banyuwangi",
  "Kediri",
  "Blitar",
  "Tulungagung",
  "Madiun",
  "Ponorogo",
  "Lamongan",
  "Tuban",
  "Bojonegoro",
  "Jombang",
  "Nganjuk",
  "Lumajang",
  "Bondowoso",
  "Situbondo",
  "Bangkalan",
  "Pamekasan",
  "Sampang",
  "Sumenep",
  // Bali & Nusa Tenggara
  "Denpasar",
  "Badung",
  "Gianyar",
  "Tabanan",
  "Ubud",
  "Buleleng (Singaraja)",
  "Klungkung",
  "Karangasem",
  "Bangli",
  "Jembrana",
  "Mataram",
  "Lombok Barat",
  "Lombok Tengah",
  "Lombok Timur",
  "Bima",
  "Sumbawa",
  "Kupang",
  "Labuan Bajo",
  "Maumere",
  "Ende",
  // Sumatra
  "Banda Aceh",
  "Lhokseumawe",
  "Medan",
  "Binjai",
  "Deli Serdang",
  "Pematangsiantar",
  "Padang",
  "Bukittinggi",
  "Payakumbuh",
  "Pekanbaru",
  "Dumai",
  "Batam",
  "Tanjungpinang",
  "Jambi",
  "Palembang",
  "Lubuklinggau",
  "Prabumulih",
  "Bengkulu",
  "Bandar Lampung",
  "Metro",
  "Pangkalpinang",
  "Belitung",
  // Kalimantan
  "Pontianak",
  "Singkawang",
  "Palangka Raya",
  "Banjarmasin",
  "Banjarbaru",
  "Samarinda",
  "Balikpapan",
  "Bontang",
  "Kutai Kartanegara",
  "Tarakan",
  "Berau",
  // Sulawesi
  "Manado",
  "Bitung",
  "Tomohon",
  "Gorontalo",
  "Palu",
  "Makassar",
  "Gowa",
  "Maros",
  "Parepare",
  "Palopo",
  "Kendari",
  "Baubau",
  "Mamuju",
  // Maluku & Papua
  "Ambon",
  "Ternate",
  "Tidore",
  "Jayapura",
  "Sentani",
  "Sorong",
  "Manokwari",
  "Timika",
  "Merauke",
  "Biak",
];

interface CityPickerProps {
  id?: string;
  value: string;
  onChange: (city: string) => void;
  placeholder?: string;
}

export function CityPicker({
  id = "city-picker",
  value,
  onChange,
  placeholder = "Pilih kota...",
}: CityPickerProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [manualCity, setManualCity] = useState("");
  const [showManualInput, setShowManualInput] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const manualInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    if (open) {
      setTimeout(() => {
        if (showManualInput) {
          manualInputRef.current?.focus();
        } else {
          searchInputRef.current?.focus();
        }
      }, 10);
    }
  }, [open, showManualInput]);

  const filteredCities = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return INDONESIAN_CITIES;
    return INDONESIAN_CITIES.filter((c) => c.toLowerCase().includes(q));
  }, [search]);

  const exactMatch = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return INDONESIAN_CITIES.some((c) => c.toLowerCase() === q);
  }, [search]);

  const handleSelect = (selected: string) => {
    const cleaned = selected.trim();
    if (!cleaned) return;
    onChange(cleaned);
    setSearch("");
    setManualCity("");
    setShowManualInput(false);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full flex items-center justify-between gap-2 rounded bg-surface-deep border px-3 py-2 text-left font-body text-body-md transition-colors ${
          open
            ? "border-secondary text-on-surface"
            : "border-outline hover:border-outline-strong text-on-surface"
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <MapPin className="w-4 h-4 text-on-surface-muted shrink-0" />
          <span
            className={`truncate ${
              value ? "text-on-surface" : "text-on-surface-muted"
            }`}
          >
            {value || placeholder}
          </span>
        </span>
        <ChevronDown
          className={`w-4 h-4 text-on-surface-muted shrink-0 transition-transform ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div className="absolute z-40 mt-1.5 w-full rounded bg-surface-container border border-outline-strong shadow-2xl overflow-hidden">
          {/* Search Input */}
          <div className="p-2 border-b border-outline">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-on-surface-muted absolute left-2.5 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (filteredCities.length === 1) {
                      handleSelect(filteredCities[0]);
                    } else if (search.trim()) {
                      handleSelect(search);
                    }
                  }
                }}
                placeholder="Cari kota di Indonesia..."
                className="w-full rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm pl-8 pr-8 py-1.5"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Hapus pencarian"
                  className="absolute right-2 text-on-surface-muted hover:text-on-surface"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* City Options List */}
          <ul
            role="listbox"
            className="max-h-56 overflow-y-auto py-1 divide-y divide-outline/30"
          >
            {filteredCities.map((cityName) => {
              const isSelected = value.toLowerCase() === cityName.toLowerCase();
              return (
                <li key={cityName} role="option" aria-selected={isSelected}>
                  <button
                    type="button"
                    onClick={() => handleSelect(cityName)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-left font-body text-body-sm transition-colors ${
                      isSelected
                        ? "bg-primary/15 text-on-surface font-semibold"
                        : "text-on-surface-muted hover:bg-surface-container-high hover:text-on-surface"
                    }`}
                  >
                    <span className="truncate">{cityName}</span>
                    {isSelected && (
                      <Check className="w-4 h-4 text-primary shrink-0" />
                    )}
                  </button>
                </li>
              );
            })}

            {filteredCities.length === 0 && (
              <li className="px-3 py-3 text-center font-body text-body-sm text-on-surface-muted">
                Kota &ldquo;{search.trim()}&rdquo; tidak ditemukan di daftar.
              </li>
            )}
          </ul>

          {/* Quick Use Search Term */}
          {!exactMatch && search.trim() && (
            <div className="p-2 border-t border-outline bg-surface-deep/60">
              <button
                type="button"
                onClick={() => handleSelect(search)}
                className="w-full flex items-center gap-2 rounded bg-primary/15 border border-primary/40 hover:bg-primary/25 px-3 py-2 text-left font-body text-body-sm text-on-surface transition-colors"
              >
                <Plus className="w-4 h-4 text-primary shrink-0" />
                <span className="truncate">
                  Gunakan kota manual:{" "}
                  <strong className="text-on-surface">{search.trim()}</strong>
                </span>
              </button>
            </div>
          )}

          {/* Dedicated Manual City Input */}
          <div className="p-2 border-t border-outline bg-surface-deep/40">
            {!showManualInput ? (
              <button
                type="button"
                onClick={() => {
                  setShowManualInput(true);
                  setManualCity(search.trim());
                }}
                className="w-full flex items-center justify-center gap-1.5 rounded border border-dashed border-outline-strong hover:border-secondary px-2.5 py-1.5 font-label text-label-sm uppercase tracking-wider text-on-surface-muted hover:text-on-surface transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Kota tidak ada? Masukkan manual
              </button>
            ) : (
              <div className="flex flex-col gap-2">
                <label
                  htmlFor={`${id}-manual`}
                  className="font-label text-[11px] uppercase tracking-wider text-on-surface-muted"
                >
                  Masukkan nama kota manual
                </label>
                <div className="flex items-center gap-2">
                  <input
                    ref={manualInputRef}
                    id={`${id}-manual`}
                    type="text"
                    value={manualCity}
                    onChange={(e) => setManualCity(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSelect(manualCity);
                      }
                    }}
                    placeholder="Contoh: Majalengka / Ruteng"
                    className="flex-1 min-w-0 rounded bg-surface-deep border border-outline focus:border-secondary focus:ring-0 text-on-surface font-body text-body-sm px-2.5 py-1.5"
                  />
                  <button
                    type="button"
                    disabled={!manualCity.trim()}
                    onClick={() => handleSelect(manualCity)}
                    className="rounded bg-primary hover:bg-primary-hover disabled:opacity-40 text-on-primary font-label text-label-sm uppercase px-3 py-1.5 shrink-0 transition-colors"
                  >
                    Pilih
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
