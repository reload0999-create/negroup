# Fuel Station POS System - Project Instructions

මෙම ලේඛනය මගින් ඉන්ධන පිරවුම්හලක් සඳහා අවශ්‍ය POS පද්ධතියේ ව්‍යාපාරික සහ තාක්ෂණික අවශ්‍යතා විස්තර කෙරේ.

---

## 1. Business Requirements (ව්‍යාපාරික අවශ්‍යතා)

### A. පද්ධතියේ ප්‍රධාන අරමුණ
ඉන්ධන පොම්ප (Pumps), සේවකයින් (Pump Attendants) සහ දෛනික විකුණුම් (Daily Meter Readings) කළමනාකරණය කිරීම.

### B. කළමනාකරණ අංශ (Modules)
1. **Pump Management**:
   - පෙට්‍රල්, ඩීසල් සහ භූමිතෙල් ලෙස පොම්ප වර්ගීකරණය.
   - එක මැෂින් එකක පොම්ප 2ක් ඇති බැවින්, ඒ අනුව පොම්ප එකතු කිරීමේ හැකියාව.
2. **Staff Management**:
   - පොම්ප වල වැඩ කරන සේවකයින් පද්ධතියට ඇතුළත් කිරීම.
3. **Meter Reading & Calculation**:
   - **Opening Meter**: වැඩ ආරම්භ කරන විට පවතින මීටර අගය.
   - **Closing Meter**: වැඩ අවසන් කරන විට (ඊළඟ දින උදේ) පවතින මීටර අගය.
   - **Sales Calculation**: `(Closing Meter - Opening Meter) * Unit Price`.
   - **Cash Reconciliation**: සේවකයා භාර දිය යුතු මුදල සහ ලබා දී ඇති මුදල අතර වෙනස (Shortage/Excess) ගණනය කිරීම.

---

## 2. Technical Requirements (තාක්ෂණික අවශ්‍යතා)

### A. Tech Stack
* **Frontend**: HTML5, Tailwind CSS (Styling සඳහා).
* **Logic**: JavaScript (ES6+).
* **Database**: Dexie.js (IndexedDB wrapper) - Offline වැඩ කිරීමට සහ දත්ත Browser එකේ තබා ගැනීමට.

### B. Database Schema (Dexie.js)
පහත වගු (Stores) නිර්මාණය කළ යුතුය:
* `pumps`: id, name, fuelType (Petrol/Diesel/Kerosene), unitPrice.
* `staff`: id, name, phone.
* `dailyLogs`: id, pumpId, staffId, date, openingMeter, closingMeter, totalLitres, totalAmount, cashCollected, balance.

---

## 3. UI/UX structure (පද්ධතියේ සැකැස්ම)

1.  **Dashboard**: වත්මන් දින විකුණුම් සාරාංශය.
2.  **Pumps Section**: පොම්ප ඇතුළත් කිරීම සහ පවතින පොම්ප බැලීම.
3.  **Staff Section**: සේවකයින් ලියාපදිංචි කිරීම.
4.  **Daily Entry Form**: 
    * පොම්පය තේරීම (Dropdown).
    * සේවකයා තේරීම (Dropdown).
    * පෙර දින අවසාන මීටරය ස්වයංක්‍රීයව 'Opening' ලෙස පෙන්වීම.
    * අලුත් මීටරය ඇතුළත් කළ විට ලීටර් ගණන සහ මුදල සෑදීම.

---

## 4. Implementation Logic (ක්‍රියාත්මක කළ යුතු ආකාරය)

### මීටර ගණනය කිරීමේ සූත්‍රය:
$$Total\ Litres = Closing\ Meter - Opening\ Meter$$
$$Expected\ Cash = Total\ Litres \times Unit\ Price$$
$$Variance = Cash\ Collected - Expected\ Cash$$

### පියවරෙන් පියවර උපදෙස්:
1.  **Setup Dexie**: `db.js` නමින් ගොනුවක් සාදා එහි database එක initialize කරන්න.
2.  **Form Validation**: මීටර අගයන් ඇතුළත් කිරීමේදී Closing අගය Opening අගයට වඩා වැඩි විය යුතු බවට validation යොදන්න.
3.  **Persistence**: Refresh කළත් දත්ත නැති නොවන ලෙස Dexie හරහා data fetch කරන්න.
4.  **Reports**: දින පරාසයක් අනුව සේවකයා ලබාදුන් මුදල් සහ හිඟ මුදල් වාර්තාවක් ලබා ගන්න.

---