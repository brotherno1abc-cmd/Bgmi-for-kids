import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WEAPONS,
  computeWeaponDamage,
  computeWeaponSpreadForDef,
  getNextWeaponId,
  getWeaponById,
  getWeaponRatings,
} from './weapons';

test('arsenal contains exactly 20 uniquely identified weapons', () => {
  assert.equal(WEAPONS.length, 20);
  const ids = new Set(WEAPONS.map((w) => w.id));
  assert.equal(ids.size, 20);
});

test('all weapons have valid positive ballistic values and ratings', () => {
  for (const w of WEAPONS) {
    assert.ok(w.magSize > 0, `${w.name} magSize`);
    assert.ok(w.reserveStart >= w.magSize, `${w.name} reserve`);
    assert.ok(w.fireIntervalSec > 0, `${w.name} fireIntervalSec`);
    assert.ok(w.baseDamage > 0, `${w.name} baseDamage`);
    assert.ok(w.pellets >= 1, `${w.name} pellets`);
    assert.ok(w.adsSpreadRad < w.hipSpreadRad, `${w.name} ADS tighter than hipfire`);
    const r = getWeaponRatings(w);
    assert.ok(r.damage >= 1 && r.damage <= 100);
    assert.ok(r.fireRate >= 1 && r.fireRate <= 100);
    assert.ok(r.range >= 1 && r.range <= 100);
    assert.ok(r.control >= 1 && r.control <= 100);
  }
});

test('shotguns fire multiple pellets and snipers deal high headshot damage', () => {
  const m870 = getWeaponById('m870');
  assert.ok(m870.pellets >= 6);
  const awm = getWeaponById('awm');
  assert.ok(computeWeaponDamage(awm, 20, true) >= 180);
  assert.ok(awm.adsFov < 30);
});

test('weapon cycling wraps cleanly across all 20 guns', () => {
  const first = WEAPONS[0].id;
  const last = WEAPONS[WEAPONS.length - 1].id;
  assert.equal(getNextWeaponId(first, -1), last);
  assert.equal(getNextWeaponId(last, 1), first);
  assert.equal(getNextWeaponId(first, 20), first);
});

test('spread calculation tightens on ADS for every class', () => {
  for (const w of WEAPONS) {
    assert.ok(
      computeWeaponSpreadForDef(w, true, 3, 0.01) <
        computeWeaponSpreadForDef(w, false, 3, 0.01)
    );
  }
});
