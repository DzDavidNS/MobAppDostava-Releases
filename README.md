# Flash Dostava — Web Dispečerski Centar i Portal za partnerske firme (`dispatch-web`)

Ovaj folder sadrži **zero-build** web aplikacije bez Node.js build koraka (čisti ES moduli sa **Leaflet** mapom i **Supabase Realtime** pretplatom):
- **`index.html` / `app.js` / `styles.css`** — **Web Dispečerski Centar** (`v0.5.37`): mapa uživo, BSP docking radni prostor, prijava email-om + reset lozinke i Google OAuth, dodela porudžbina najbližem kuriru, obračun / Excel CSV izvoz i Admin modal **`👥 Korisnici`** (sa članovima firmi).
- **`company.html` / `company.js` / `company.css` / `ns-streets.js`** — **Portal za partnerske firme** (`v0.5.34`): email/lozinka + Google prijava, registracija firme i pridruživanje preko koda firme / pozivnice, modal **`👥 Tim`**, upravljanje filijalama, slanje porudžbina, live praćenje kurira i ETA, CSV izvoz.

Detaljno korisničko uputstvo za operatere i partnerske firme nalazi se u [`../docs/UPUTSTVO_DISPECER_I_FIRME.md`](../docs/UPUTSTVO_DISPECER_I_FIRME.md).

## 1. Podešavanje baze (obavezan redosled na čistom Supabase projektu)

> ⚠️ **UPOZORENJE:** Nemojte pokretati samo `supabase_dispatch_system.sql` — on uključuje RLS bez aktivnih polisa (portal ostaje potpuno zaključan dok se ne primeni RLS skripta).

1. Otvorite Supabase Dashboard → **SQL Editor**.
2. Pokrenite SQL skripte tačno ovim redosledom:
   1. [`../supabase_core_schema.sql`](../supabase_core_schema.sql) (`profiles`, `feedback_reports`, `app_releases`, `handle_new_user()`)
   2. [`../supabase_dispatch_system.sql`](../supabase_dispatch_system.sql) (`courier_live_status`, `dispatch_orders`, `touch_updated_at()`, Realtime)
   3. [`../supabase_shared_delivery_places.sql`](../supabase_shared_delivery_places.sql) (`shared_delivery_places`, `user_location_pins`, `parking_spots`, `parking_telemetry_events` + početni seed)
   4. [`../supabase_security_rls_fix.sql`](../supabase_security_rls_fix.sql) (RLS zaključavanje, `private.*` helperi i guard triggeri)
   5. [`../supabase_company_portal.sql`](../supabase_company_portal.sql) (`company_accounts`, `company_branches`, proširenje `dispatch_orders` + guard triggeri za firme)
   6. [`../supabase_security_rls_fix.sql`](../supabase_security_rls_fix.sql) *(ponovni prolaz za završnu verifikaciju da sve tabele imaju `rowsecurity = true` i `0` anon polisa)*
3. **Odobravanje operatora, kurira i firmi:**
   - Prijavite se kao administrator (`dzambic@gmail.com`) u Web Dispečerski Centar i kliknite **`👥 Korisnici`**:
     - Tab **Kuriri / Dispečeri**: dodelite ulogu (`courier`, `dispatcher`, `admin`) i kliknite **Odobri** (`is_approved = true`).
     - Tab **Partnerske firme**: pregledajte nove registracije firmi (`company_accounts`) i odobrite ih jednim klikom.

## 2. Lokalno pokretanje i verifikacija na računaru
Iz root-a repozitorijuma pokrenite:
```powershell
python test-scripts/smoke_check.py --web-only --require-node
python -m http.server 8080 --directory dispatch-web
```
Otvorite `http://localhost:8080` (Dispečerski Centar) ili `http://localhost:8080/company.html` (Portal za firme) u browseru.
> U Supabase Auth → **URL Configuration → Redirect URLs** dodajte `http://localhost:8080/**` i vaš produkcioni HTTPS domen.

## 3. Automatski deploy (GitHub Pages CI)
- Svaki `push` na `main` koji menja `dispatch-web/**` pokreće workflow [`../.github/workflows/deploy-dispatch-pages.yml`](../.github/workflows/deploy-dispatch-pages.yml).
- Pipeline pokreće `python3 test-scripts/smoke_check.py --web-only --require-node` (JS `node --check ESM`, balans CSS zagrada i podudaranje svih `getElementById` ID-jeva sa `index.html` i `company.html`) i automatski publikuje sadržaj `dispatch-web/` na granu `gh-pages` javnog repozitorijuma **`DzDavidNS/MobAppDostava-Releases`**.
