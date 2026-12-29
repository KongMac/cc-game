// Shared wire contract. Never match an account by suffix or include authentication keys.
export const KNOWN_ACCOUNT_STORAGE_PREFIXES = [
  'delta_lexicon_save_v1_',
  'delta_lexicon_k12_v1_',
  'delta_lexicon_region_v1_',
  'delta_lexicon_eco_v1_',
  'delta_lexicon_cosmetics_v1_',
  'delta_lexicon_env_v1_',
  'delta_lexicon_billing_v1_',
  'delta_lexicon_tournament_v1_',
  'delta_lexicon_ls_progress_v1_',
  'apex_grammar_mastery_v1_',
  'apex_unit_mission_records_v1_',
  'apex_tactical_gacha_v1_',
  'apex_warehouse_v1_',
  'apex_antimem_v1_',
  'apex_transfer_v1_',
  'apex_sentence_notebook_v1_',
  'apex_listening_stats_v1_',
  'apex_universe_pref_v1_',
  'apex_edition_pref_v1_',
  'apex_global_prefs_v1_',
  'apex_global_billing_v1_',
  'apex_global_progress_v1_',
  'apex_loadout_v1_',
  'apex_tech_unlocks_v22_',
  'apex_gem_vault_v22_',
  'apex_deep_mastery_v23_',
  'apex_anticheat_v24_',
  'apex_unit_mission_time_min_v1_',
  'starlight_atelier_v1_',
];

export function keyMatchesAccount(key, accountId) {
  if (!accountId) return false;
  const draft = 'apex_unit_mission_draft_v1_' + accountId + '_';
  if (key.startsWith(draft)) return /^(G7|U[1-8])$/.test(key.slice(draft.length));
  return KNOWN_ACCOUNT_STORAGE_PREFIXES.some(prefix => key === prefix + accountId);
}

export function validUsername(id) {
  return typeof id === 'string' && /^[a-z0-9_\u4e00-\u9fa5-]{1,24}$/.test(id)
    && !/^\d{11}$/.test(id) && !['test', 'cc', 'guest_mp', 'default', 'global_explorer'].includes(id);
}

export function validPassword(passcode) {
  return typeof passcode === 'string' && passcode.length >= 8 && passcode.length <= 64 && !!passcode.trim();
}
