export default async function run(page, ui) {
  await page.evaluate(() => {
    window.seed();
    window.save();
    window.renderAll();
  });
  const res = await page.evaluate(() => {
    const x = members.find(p => (p.stufe || 0) >= 7) || members.find(p => /^[0-9]/.test(p.cls || '')) || members[0];
    const out = { person: x.first, cls: x.cls };
    try {
      // 1. Stundenplan via UI speichern
      window.openMember(x.id);
      document.querySelectorAll('[data-tt]')[0].click(); // anwesend -> frei
      document.querySelector('#mSave').click();
      out.persisted = (timetables || []).length;
      out.toast = document.querySelector('#toast span')?.textContent;
      // 2. Sport-Slot für Montag setzen (Slot 3)
      timetables = [{ id: 1, memberId: x.id, validFrom: iso(TODAY), validTo: null, slots: { "1": { "3": "sport" } } }];
      const monday = new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() + ((8 - TODAY.getDay()) % 7 || 7));
      out.availSport = personAvailableInSlot(x.id, monday, 3);
      out.conflicts = timetableConflicts(x.id, monday).length;
      // 3. Solver mit Stundenplan (replaceExisting, damit Tage neu berechnet werden)
      const to = iso(new Date(TODAY.getFullYear(), TODAY.getMonth() + 1, 0));
      const statsTT = solve(TODAY.getFullYear(), TODAY.getMonth(), { from: iso(TODAY), to, replaceExisting: true, replaceLocked: true });
      out.solverDaysWithTT = statsTT.days;
      out.openWithTT = statsTT.open;
      // 4. Gegenprobe ohne Stundenplan
      timetables = [];
      const statsNo = solve(TODAY.getFullYear(), TODAY.getMonth(), { from: iso(TODAY), to, replaceExisting: true, replaceLocked: true });
      out.solverDaysNoTT = statsNo.days;
      out.ver = APP_VERSION.version;
    } catch (e) { out.err = e.message; }
    return out;
  }, undefined, undefined, false);
  return res;
}
