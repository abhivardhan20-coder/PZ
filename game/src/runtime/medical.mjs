import { clone, deepFreeze, finite, plain, safeInt } from 'pz/item-registry.mjs';
import { recoveryFactor } from 'pz/metabolism.mjs';
import { INJURY_KINDS } from 'pz/medical-definitions.mjs';

export const MEDICAL_HZ = 60;
const MAX_TICK = 3_600_000_000_000;
const REGIONS = Object.freeze(['unknown', 'head', 'torso', 'arms', 'legs']);
const STATUSES = Object.freeze(['active', 'stabilized', 'recovering']);
const INJURY_NAMES = Object.freeze({
  strain: 'Impact strain', 'surface-wound': 'Superficial wound',
  'open-wound': 'Deeper wound', 'bite-marker': 'Bite exposure'
});
const SOURCES = Object.freeze(['infected-contact', 'contact-impact', 'infected-bite']);
const NEUTRAL = Object.freeze({ mobility: 1, recovery: 1 });
export const MEDICAL_BALANCE = deepFreeze({
  cap: 8, ledgerCap: 24, historyCap: 8, bleedPerSecondCap: .14,
  graceSeconds: 8, severity: [
    { active: 22, stabilized: 5, recovery: 36, bleed: .022 },
    { active: 36, stabilized: 8, recovery: 62, bleed: .048 },
    { active: 49, stabilized: 10, recovery: 87, bleed: .075 }
  ],
  recoveryFloors: { mobility: .85, recovery: .72 },
  unwellSeconds: 42, riskPerMinute: 8, riskPerStaleServing: 34, riskPerWound: 8, riskPerBiteMarker: 12, riskCareReduction: 10,
  complicationThreshold: [36, 52], seed: 11887
});
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const exact = (record, keys) => plain(record) && Object.keys(record).length === keys.length &&
  keys.every(key => Object.hasOwn(record, key));
const stage = injury => MEDICAL_BALANCE.severity[injury.severity - 1];
const timeFits = value => safeInt(value, 0, MAX_TICK + 18_000);
const bounded = (array, entry, cap) => {
  array.push(entry);
  if (array.length > cap) array.shift();
};
const output = (ok, fields) => ({ ok, ...fields });

export function medicalTick(s) {
  return Math.round((s.nutrition?.activeMinutes ?? 0) * 60 * MEDICAL_HZ);
}

export function initialMedical(at = 0) {
  return {
    schema: 1, advancedAt: at, damageSerial: 0, exposureSerial: 0, complicationSerial: 0, resolved: 0, merged: 0,
    injuries: [], history: [], events: [], comfortUntil: 0, risk: 0, riskAt: at, unwellUntil: 0
  };
}

const medicalKeys = Object.keys(initialMedical());
const injuryKeys = ['id', 'kind', 'region', 'severity', 'status', 'createdAt', 'changedAt', 'until',
  'bleedFrom', 'care', 'dressed', 'hits', 'revision'];
const eventKeys = ['type', 'at', 'id', 'value', 'contact'];
const eventTypes = ['damage', 'merged', 'stabilized', 'recovering', 'resolved', 'exposure', 'unwell',
  'medical.stabilize', 'medical.dress', 'medical.care', 'medical.comfort', 'medical.recover', 'wound-exposure', 'drink-exposure'];

export function restoreMedical(value, at, { required = false } = {}) {
  if (!safeInt(at, 0, MAX_TICK)) throw Error('Invalid survivor clock');
  if (value === undefined && !required) return initialMedical(at);
  if (!exact(value, medicalKeys) || value.schema !== 1 || !safeInt(value.advancedAt, 0, at) ||
      required && value.advancedAt !== at ||
      !safeInt(value.damageSerial) || !safeInt(value.exposureSerial) ||
      !safeInt(value.complicationSerial, 0, value.exposureSerial) ||
      !safeInt(value.resolved, 0, value.damageSerial) || !safeInt(value.merged, 0, value.damageSerial) ||
      !timeFits(value.comfortUntil) || !timeFits(value.unwellUntil) ||
      !finite(value.risk) || !safeInt(value.riskAt, 0, at) ||
      value.comfortUntil > at + MEDICAL_BALANCE.unwellSeconds * MEDICAL_HZ + 1_000 ||
      value.unwellUntil > at + MEDICAL_BALANCE.unwellSeconds * MEDICAL_HZ ||
      !Array.isArray(value.injuries) || value.injuries.length > MEDICAL_BALANCE.cap ||
      !Array.isArray(value.history) || value.history.length !== Math.min(value.resolved, MEDICAL_BALANCE.historyCap) ||
      !Array.isArray(value.events) || value.events.length > MEDICAL_BALANCE.ledgerCap)
    throw Error('Invalid survivor medical state');
  const ids = new Set(), validId = id => typeof id === 'string' && /^injury-[1-9]\d{0,15}$/.test(id) &&
    safeInt(Number(id.slice(7)), 1, value.damageSerial);
  for (const i of value.injuries) {
    if (!exact(i, injuryKeys) || !validId(i.id) || ids.has(i.id) || !INJURY_KINDS.includes(i.kind) ||
        !REGIONS.includes(i.region) || !safeInt(i.severity, 1, 3) || !STATUSES.includes(i.status) ||
        !safeInt(i.createdAt, 0, i.changedAt) || !safeInt(i.changedAt, 0, at) ||
        !timeFits(i.until) || i.until <= i.changedAt || i.until <= value.advancedAt ||
        i.until > at + 12_000 || !timeFits(i.bleedFrom) || i.bleedFrom < i.createdAt ||
        i.bleedFrom > i.changedAt + MEDICAL_BALANCE.graceSeconds * MEDICAL_HZ ||
        typeof i.care !== 'boolean' || typeof i.dressed !== 'boolean' || !safeInt(i.hits, 1, value.damageSerial) ||
        !safeInt(i.revision, 0, Number.MAX_SAFE_INTEGER - 1))
      throw Error('Invalid injury record');
    ids.add(i.id);
  }
  for (const h of value.history) {
    if (!exact(h, ['id', 'kind', 'region', 'severity', 'at']) || !validId(h.id) || ids.has(h.id) ||
        !INJURY_KINDS.includes(h.kind) || !REGIONS.includes(h.region) || !safeInt(h.severity, 1, 3) ||
        !safeInt(h.at, 0, at))
      throw Error('Invalid resolved injury');
    ids.add(h.id);
  }
  let lastContact = 0;
  for (const event of value.events) {
    if (!exact(event, eventKeys) || !eventTypes.includes(event.type) || !safeInt(event.at, 0, at) ||
        !(event.id === null || validId(event.id)) || !finite(event.value, 0, Number.MAX_SAFE_INTEGER))
      throw Error('Invalid medical event ledger');
    const contact = event.contact;
    if(event.type==='damage'){
      if(!exact(contact,['serial','category','region','attackerId','position']) ||
          !safeInt(contact.serial,lastContact+1,value.damageSerial) || !SOURCES.includes(contact.category) ||
          !REGIONS.includes(contact.region) || !finite(event.value,Number.EPSILON,100) || !event.id ||
          (contact.category === 'contact-impact' ? contact.attackerId !== null : !safeInt(contact.attackerId,1,54)) ||
          !validContactPosition(contact.position))
        throw Error('Invalid confirmed damage ledger');
      lastContact=contact.serial;
    }else if(contact!==null)throw Error('Unexpected contact data');
  }
  return clone(value);
}

export function appendMedicalEvent(state, type, at, id = null, value = 0, contact = null) {
  bounded(state.events, { type, at, id, value, contact }, MEDICAL_BALANCE.ledgerCap);
}

function describeImpact(event) {
  if (event.source === 'contact-impact') return 'strain';
  if (event.source === 'infected-bite') return 'bite-marker';
  return event.amount < 11 ? 'surface-wound' : 'open-wound';
}

const validContactPosition = position => position === null ||
  Array.isArray(position) && position.length === 3 && position.every(n => finite(n, -10000, 10000));
export const canBleed = injury => injury.kind === 'open-wound' || injury.kind === 'bite-marker';
const bleeds = injury => injury.status === 'active' && canBleed(injury);
const classRank = injury => canBleed(injury) ? 2 : injury.kind === 'surface-wound' ? 1 : 0;
const mergeWeight = injury => (injury.status === 'active' ? 8 : 0) + classRank(injury) * 3 + injury.severity;

export function acceptDamage(s, event) {
  const state = s.medical;
  if (!plain(event) || !safeInt(event.serial, 1) || event.serial !== state.damageSerial + 1 ||
      event.at !== medicalTick(s) || event.at < state.advancedAt || !SOURCES.includes(event.source) ||
      !REGIONS.includes(event.region) || !finite(event.amount, Number.EPSILON, 100) ||
      (event.source !== 'contact-impact' && !safeInt(event.attackerId, 1, 54)) ||
      !validContactPosition(event.position ?? null) ||
      !finite(s.health, Number.EPSILON, 100))
    return output(false, { reason: 'Invalid, repeated or out-of-order damage' });
  const severity = event.amount >= 27 ? 3 : event.amount >= 12 ? 2 : 1;
  const kind = describeImpact(event);
  const { at, region, serial } = event;
  let injury = {
    id: 'injury-' + serial, kind, region, severity, status: 'active', createdAt: at, changedAt: at,
    until: at + MEDICAL_BALANCE.severity[severity - 1].active * MEDICAL_HZ,
    bleedFrom: at + MEDICAL_BALANCE.graceSeconds * MEDICAL_HZ,
    care: false, dressed: false, hits: 1, revision: 0
  };
  state.damageSerial = serial;
  s.health = Math.max(0, s.health - event.amount);
  if (state.injuries.length < MEDICAL_BALANCE.cap) state.injuries.push(injury);
  else {
    const compatible = state.injuries.find(i => i.kind === kind && i.region === region && i.status === 'active');
    const target = compatible ?? state.injuries.reduce((a, b) => mergeWeight(a) <= mergeWeight(b) ? a : b);
    if(!compatible&&classRank(injury)<=classRank(target)&&severity<=target.severity){
      injury={...target,hits:target.hits+1,revision:target.revision+1};
    }else{
      if(classRank(target)>classRank(injury)){injury.kind=target.kind;injury.region=target.region;}
      injury = {
        ...injury, id: target.id, createdAt: target.createdAt, severity: Math.max(severity, target.severity),
        hits: target.hits + 1, revision: target.revision + 1,
        bleedFrom: bleeds(target) ? Math.min(target.bleedFrom, injury.bleedFrom) : injury.bleedFrom
      };
      injury.until = at + stage(injury).active * MEDICAL_HZ;
    }
    state.injuries[state.injuries.indexOf(target)] = injury;
    state.merged++;
    appendMedicalEvent(state, 'merged', at, injury.id, injury.hits);
  }
  appendMedicalEvent(state, 'damage', at, injury.id, event.amount, {
    serial, category: event.source, region, attackerId: event.source==='contact-impact'?null:event.attackerId,
    position: event.position?[...event.position]:null
  });
  if (s.health > 0 && kind !== 'strain') recordMedicalExposure(s, {kind: 'wound', portion: severity / 3, bite: kind === 'bite-marker'}, state.exposureSerial + 1);
  return output(true, { injuryId: injury.id, health: s.health });
}

function bleedLoss(injuries, from, to) {
  const visible = injuries.filter(i => bleeds(i) && i.until > from && i.bleedFrom < to);
  if (!visible.length) return 0;
  if (to - from === 1) {
    const rate = visible.reduce((sum, injury) => sum + stage(injury).bleed, 0);
    return Math.min(rate, MEDICAL_BALANCE.bleedPerSecondCap) / MEDICAL_HZ;
  }
  const cuts = [from, to];
  for (const i of visible) {
    if (i.bleedFrom > from) cuts.push(i.bleedFrom);
    if (i.until < to) cuts.push(i.until);
  }
  cuts.sort((a, b) => a - b);
  let loss = 0;
  for (let index = 1; index < cuts.length; index++) {
    const start = cuts[index - 1];
    const rate = visible.reduce((sum, i) => sum + (start >= i.bleedFrom && start < i.until ? stage(i).bleed : 0), 0);
    loss += Math.min(rate, MEDICAL_BALANCE.bleedPerSecondCap) * (cuts[index] - start) / MEDICAL_HZ;
  }
  return loss;
}

export function advanceMedical(s) {
  const state = s.medical, from = state.advancedAt, to = medicalTick(s);
  if (to <= from || s.health <= 0) return;
  state.advancedAt = to;
  if (state.risk && to - state.riskAt >= MEDICAL_HZ * 60) {
    const minutes = Math.floor((to - state.riskAt) / (MEDICAL_HZ * 60));
    state.risk = Math.max(0, state.risk - minutes * MEDICAL_BALANCE.riskPerMinute);
    state.riskAt += minutes * MEDICAL_HZ * 60;
  }
  if (!state.injuries.length) return;
  s.health = Math.max(0, s.health - bleedLoss(state.injuries, from, to));
  for (let index = state.injuries.length - 1; index >= 0; index--) {
    const i = state.injuries[index];
    while (i.until <= to && i.status !== 'resolved') {
      const at = i.until;
      if (i.status === 'active') {
        i.status = 'stabilized';
        i.until = at + stage(i).stabilized * MEDICAL_HZ;
      } else if (i.status === 'stabilized') {
        i.status = 'recovering';
        const support = recoveryFactor(s.nutrition);
        const duration = stage(i).recovery * (i.dressed ? .64 : 1) * (i.care ? .8 : 1);
        i.until = at + Math.round(duration * MEDICAL_HZ / support);
      } else {
        i.status = 'resolved';
        state.resolved++;
        bounded(state.history, { id: i.id, kind: i.kind, region: i.region, severity: i.severity, at },
          MEDICAL_BALANCE.historyCap);
        state.injuries.splice(index, 1);
      }
      i.changedAt = at;
      i.revision++;
      appendMedicalEvent(state, i.status, at, i.id);
    }
  }
}

export function medicalModifiers(s) {
  const state = s.medical;
  if (!state) return NEUTRAL;
  const at = medicalTick(s);
  if (!state.injuries.length && state.unwellUntil <= at) return NEUTRAL;
  let strain = 0;
  for (const i of state.injuries) {
    strain += i.severity * (i.status === 'active' ? 1 : i.status === 'stabilized' ? .5 : .25);
  }
  if (state.comfortUntil > at) strain *= .55;
  const distress = state.unwellUntil > at ? .06 : 0;
  const floors = MEDICAL_BALANCE.recoveryFloors;
  return {
    mobility: clamp(1 - strain * .02 - distress * .5, floors.mobility, 1),
    recovery: clamp(1 - strain * .035 - distress, floors.recovery, 1)
  };
}

export function medicalReadout(s) {
  const state = s.medical, at = medicalTick(s);
  const injuries = state.injuries.map(i => ({
    id: i.id, revision: i.revision, status: i.status, care: i.care, dressed: i.dressed,
    label: INJURY_NAMES[i.kind] + ' · ' + i.region + ' · ' + ['mild', 'moderate', 'severe'][i.severity - 1],
    seconds: Math.max(0, Math.ceil((i.until - at) / MEDICAL_HZ))
  }));
  const active = state.injuries.filter(i => i.status === 'active');
  const bleeding = active.some(i=>bleeds(i)&&i.bleedFrom<=at&&at<i.until);
  const unwell = state.unwellUntil > at, comfort = state.comfortUntil > at;
  const elevatedRisk = !unwell&&state.risk>=MEDICAL_BALANCE.complicationThreshold[0];
  const label = [
    bleeding ? 'Bleeding' : active.length ? 'Injured' : injuries.length ? 'Injury recovering' : '',
    unwell ? 'Unwell' : elevatedRisk ? 'Complication risk elevated' : '', comfort ? 'Comfort active' : ''
  ].filter(Boolean).join(' · ');
  return { label, bleeding, unwell, elevatedRisk, comfort, injuries, modifiers: medicalModifiers(s) };
}

export function recordMedicalExposure(s, exposure, serial) {
  const state = s.medical, at = medicalTick(s);
  if (!state || !safeInt(serial, 1) || serial !== state.exposureSerial + 1 || !['stale-food','stale-drink','wound'].includes(exposure?.kind) ||
      !finite(exposure.portion, Number.EPSILON, 1) || s.health <= 0)
    return false;
  state.exposureSerial = serial;
  if(state.risk===0)state.riskAt=at;
  const points=exposure.kind==='wound'?(exposure.bite===true?MEDICAL_BALANCE.riskPerBiteMarker:MEDICAL_BALANCE.riskPerWound):MEDICAL_BALANCE.riskPerStaleServing;
  const sum=state.risk + points * exposure.portion;
  const [min,max]=MEDICAL_BALANCE.complicationThreshold;
  const mixed=Math.imul((state.complicationSerial+1)^MEDICAL_BALANCE.seed,0x45d9f3b)>>>0;
  const threshold=min+((mixed>>>12)%(max-min+1));
  state.risk=Math.min(100,sum);
  appendMedicalEvent(state, exposure.kind==='wound'?'wound-exposure':exposure.kind==='stale-drink'?'drink-exposure':'exposure', at, null, state.risk);
  if (state.unwellUntil <= at && sum >= threshold - 1e-9) {
    state.unwellUntil = at + MEDICAL_BALANCE.unwellSeconds * MEDICAL_HZ;
    state.complicationSerial++;
    state.risk = clamp(sum - threshold,0,100);
    appendMedicalEvent(state, 'unwell', at);
  }
  return true;
}
