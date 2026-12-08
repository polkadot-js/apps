// Copyright 2017-2026 @polkadot/apps-config authors & contributors
// SPDX-License-Identifier: Apache-2.0

import type { ApiPromise } from '@polkadot/api';
import type { TrackInfo } from './types.js';

import { KUSAMA_ASSET_HUB_GENESIS, KUSAMA_GENESIS, POLKADOT_ASSET_HUB_GENESIS, POLKADOT_GENESIS } from '../../constants.js';
import { kusama } from './kusama.js';
import { polkadot } from './polkadot.js';

// NOTE Governance now lives on the Asset Hubs, so these share the relay tables
const KNOWN_GENE_TRACKS: Record<string, Record<string, TrackInfo[]>> = {
  [KUSAMA_ASSET_HUB_GENESIS]: kusama,
  [KUSAMA_GENESIS]: kusama,
  [POLKADOT_ASSET_HUB_GENESIS]: polkadot,
  [POLKADOT_GENESIS]: polkadot
};

const KNOWN_SPEC_TRACKS: Record<string, Record<string, TrackInfo[]>> = {
  kusama,
  // for kitchensink, we just use the root
  node: {
    referenda: [
      {
        id: 0,
        name: 'root',
        origin: { system: 'Root' }
      }
    ]
  },
  polkadot,
  statemine: kusama,
  statemint: polkadot
};

export function getGovernanceTracks (api: ApiPromise, specName: string, palletReferenda: string): TrackInfo[] | undefined {
  const lookup = KNOWN_GENE_TRACKS[api.genesisHash.toHex()] || KNOWN_SPEC_TRACKS[specName];

  return lookup?.[palletReferenda];
}
