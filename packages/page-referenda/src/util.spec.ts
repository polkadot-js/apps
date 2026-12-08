// Copyright 2017-2026 @polkadot/app-referenda authors & contributors
// SPDX-License-Identifier: Apache-2.0

/// <reference types="@polkadot/dev-test/globals.d.ts" />

import type { ApiPromise } from '@polkadot/api';
import type { PalletReferendaCurve, PalletReferendaTrackDetails } from '@polkadot/types/lookup';
import type { BN } from '@polkadot/util';
import type { TrackDescription } from './types.js';

import { KUSAMA_ASSET_HUB_GENESIS, KUSAMA_GENESIS, POLKADOT_ASSET_HUB_GENESIS } from '@polkadot/apps-config';
import { BN_BILLION, BN_ZERO, bnToBn } from '@polkadot/util';

import { curveDelay, curveThreshold, getRawTrackName, getTrackInfo, getTrackName } from './util.js';

function curveLinear (ceil: BN | string | number, floor: BN | string | number, length: BN | string | number): PalletReferendaCurve {
  return {
    asLinearDecreasing: {
      ceil: bnToBn(ceil),
      floor: bnToBn(floor),
      length: bnToBn(length)
    },
    isLinearDecreasing: true,
    isReciprocal: false,
    isSteppedDecreasing: false
  } as PalletReferendaCurve;
}

function curveReciprocal (factor: BN | string | number, xOffset: BN | string | number, yOffset: BN | string | number): PalletReferendaCurve {
  return {
    asReciprocal: {
      factor: bnToBn(factor),
      xOffset: bnToBn(xOffset),
      yOffset: bnToBn(yOffset)
    },
    isLinearDecreasing: false,
    isReciprocal: true,
    isSteppedDecreasing: false
  } as PalletReferendaCurve;
}

// We don't currently have curves on Kusama for this, so needs a check
// function curveStepped (begin: BN | string | number, end: BN | string | number, period: BN | string | number, step: BN | string | number): PalletReferendaCurve {
//   return {
//     asSteppedDecreasing: {
//       begin: bnToBn(begin),
//       end: bnToBn(end),
//       period: bnToBn(period),
//       step: bnToBn(step)
//     },
//     isLinearDecreasing: false,
//     isReciprocal: false,
//     isSteppedDecreasing: true
//   } as PalletReferendaCurve;
// }

function percentValue (percent: number): BN {
  return BN_BILLION.muln(percent).divn(100);
}

describe('curveThreshold', (): void => {
  describe('LinearDecreasing', (): void => {
    // linear support curve from root track on Kusama
    const rootCurve = curveLinear(BN_BILLION.divn(2), BN_ZERO, BN_BILLION);

    it('has a correct starting point', (): void => {
      expect(
        curveThreshold(rootCurve, bnToBn(0), bnToBn(672)).toString()
      ).toEqual(percentValue(50).toString());
    });

    it('has the correct midpoint', (): void => {
      expect(
        curveThreshold(rootCurve, bnToBn(672 / 2), bnToBn(672)).toString()
      ).toEqual(percentValue(25).toString());
    });

    it('has a correct ending point', (): void => {
      expect(
        curveThreshold(rootCurve, bnToBn(672), bnToBn(672)).toString()
      ).toEqual(percentValue(0).toString());
    });
  });

  describe('Reciprocal', (): void => {
    // linear approval curve from root track on Kusama
    const rootCurve = curveReciprocal(222_222_224, 333_333_335, 333_333_332);

    it('has a correct starting point', (): void => {
      expect(
        curveThreshold(rootCurve, bnToBn(0), bnToBn(672)).toString()
      ).toEqual(percentValue(100).toString());
    });

    it('has the correct midpoints', (): void => {
      expect(
        curveThreshold(rootCurve, bnToBn(12), bnToBn(672)).toString()
      ).toEqual('966101697'); // 96.61%
      expect(
        curveThreshold(rootCurve, bnToBn(336), bnToBn(672)).toString()
      ).toEqual(percentValue(60).toString());
    });

    it('has a correct ending point', (): void => {
      expect(
        curveThreshold(rootCurve, bnToBn(672), bnToBn(672)).toString()
      ).toEqual('499999999');
    });
  });
});

describe('curveDelay', (): void => {
  describe('LinearDecreasing', (): void => {
    // linear support curve from root track on Kusama
    const rootCurve = curveLinear(BN_BILLION.divn(2), BN_ZERO, BN_BILLION);

    it('has the correct result for 25%', (): void => {
      expect(
        curveDelay(rootCurve, bnToBn(25), bnToBn(100)).toString()
      ).toEqual('500000000'); // 50% through
    });
  });

  describe('Reciprocal', (): void => {
    // linear approval curve from root track on Kusama
    const rootCurve = curveReciprocal(222_222_224, 333_333_335, 333_333_332);

    it('has the correct result for 75%', (): void => {
      expect(
        curveDelay(rootCurve, bnToBn(75), bnToBn(100)).toString()
      ).toEqual('200000000'); // 20% through
    });
  });
});

// The runtime pads track names out to a fixed width, so they arrive with trailing NULs
function padName (name: string): PalletReferendaTrackDetails {
  return { name: name.padEnd(25, '\u0000') } as unknown as PalletReferendaTrackDetails;
}

function mockTracks (...names: [number, string][]): TrackDescription[] {
  return names.map(([id, name]): TrackDescription => ({
    graph: { approval: [], support: [], x: [] },
    id: bnToBn(id),
    info: padName(name)
  }));
}

function mockApi (genesisHash: string): ApiPromise {
  return { genesisHash: { toHex: () => genesisHash } } as unknown as ApiPromise;
}

function mockVariant (name: string, fields: number[] = []): unknown {
  return {
    fields: fields.map((type) => ({ type })),
    name: {
      eq: (other: string) => other === name,
      toString: () => name
    }
  };
}

// An api that also carries just enough metadata for the derived-origin path,
// i.e. a submit call whose first arg is an OriginCaller with an Origins enum
function mockApiWithOrigins (genesisHash: string, originNames: string[] | null): ApiPromise {
  const CALLER = 1;
  const ORIGINS = 2;
  const types: Record<number, unknown> = {
    [CALLER]: {
      def: {
        asVariant: {
          variants: [
            mockVariant('system', [0]),
            ...(originNames ? [mockVariant('Origins', [ORIGINS])] : [])
          ]
        }
      }
    },
    [ORIGINS]: {
      def: {
        asVariant: {
          variants: (originNames || []).map((n) => mockVariant(n))
        }
      }
    }
  };

  return {
    genesisHash: { toHex: () => genesisHash },
    registry: { lookup: { getSiType: (id: number) => types[id] } },
    tx: { referenda: { submit: { meta: { fields: [{ type: CALLER }] } } } }
  } as unknown as ApiPromise;
}

describe('getRawTrackName', (): void => {
  it('strips the NUL padding the runtime applies', (): void => {
    expect(
      getRawTrackName(padName('referendum_killer'))
    ).toEqual('referendum_killer');
  });

  it('leaves an unpadded name alone', (): void => {
    expect(
      getRawTrackName({ name: 'root' } as unknown as PalletReferendaTrackDetails)
    ).toEqual('root');
  });
});

describe('getTrackName', (): void => {
  it('does not carry the NUL padding into the display name', (): void => {
    expect(
      getTrackName(bnToBn(21), padName('referendum_killer'))
    ).toEqual('21 / Referendum Killer');
  });
});

describe('getTrackInfo', (): void => {
  const tracks = mockTracks([0, 'root'], [2, 'wish_for_change'], [21, 'referendum_killer']);

  it('resolves an origin despite the NUL padding', (): void => {
    expect(
      getTrackInfo(mockApi(KUSAMA_GENESIS), 'kusama', 'referenda', tracks, 21)?.origin
    ).toEqual({ Origins: 'ReferendumKiller' });
  });

  it('resolves the system origin for root', (): void => {
    expect(
      getTrackInfo(mockApi(KUSAMA_GENESIS), 'kusama', 'referenda', tracks, 0)?.origin
    ).toEqual({ system: 'Root' });
  });

  it('knows about the wish_for_change track', (): void => {
    expect(
      getTrackInfo(mockApi(KUSAMA_GENESIS), 'kusama', 'referenda', tracks, 2)?.origin
    ).toEqual({ Origins: 'WishForChange' });
  });

  it('resolves on the Kusama Asset Hub via the genesis alone', (): void => {
    expect(
      getTrackInfo(mockApi(KUSAMA_ASSET_HUB_GENESIS), 'no-such-spec', 'referenda', tracks, 21)?.origin
    ).toEqual({ Origins: 'ReferendumKiller' });
  });

  it('resolves on the Kusama Asset Hub via the spec name alone', (): void => {
    expect(
      getTrackInfo(mockApi('0x00'), 'statemine', 'referenda', tracks, 21)?.origin
    ).toEqual({ Origins: 'ReferendumKiller' });
  });

  it('resolves on the Polkadot Asset Hub via the genesis alone', (): void => {
    expect(
      getTrackInfo(mockApi(POLKADOT_ASSET_HUB_GENESIS), 'no-such-spec', 'referenda', tracks, 21)?.origin
    ).toEqual({ Origins: 'ReferendumKiller' });
  });

  it('resolves on the Polkadot Asset Hub via the spec name alone', (): void => {
    expect(
      getTrackInfo(mockApi('0x00'), 'statemint', 'referenda', tracks, 21)?.origin
    ).toEqual({ Origins: 'ReferendumKiller' });
  });

  it('resolves the Polkadot Asset Hub specific tracks', (): void => {
    expect(
      getTrackInfo(mockApi(POLKADOT_ASSET_HUB_GENESIS), 'statemint', 'referenda', mockTracks([16, 'technical_maintenance']), 16)?.origin
    ).toEqual({ Origins: 'TechnicalMaintenance' });
  });
});
describe('getTrackInfo (derived origins)', (): void => {
  const tracks = mockTracks([16, 'monetary_guard']);

  it('derives an origin for a chain we have no table for', (): void => {
    expect(
      getTrackInfo(mockApiWithOrigins('0x00', ['MonetaryGuard']), 'no-such-spec', 'referenda', tracks, 16)?.origin
    ).toEqual({ Origins: 'MonetaryGuard' });
  });

  it('does not invent an origin the runtime never declares', (): void => {
    expect(
      getTrackInfo(mockApiWithOrigins('0x00', ['SomethingElse']), 'no-such-spec', 'referenda', tracks, 16)
    ).toEqual(undefined);
  });

  it('derives nothing when the caller has no Origins enum', (): void => {
    expect(
      getTrackInfo(mockApiWithOrigins('0x00', null), 'no-such-spec', 'referenda', tracks, 16)
    ).toEqual(undefined);
  });

  it('derives nothing when the pallet is not on the chain', (): void => {
    expect(
      getTrackInfo(mockApiWithOrigins('0x00', ['MonetaryGuard']), 'no-such-spec', 'fellowshipReferenda', tracks, 16)
    ).toEqual(undefined);
  });

  it('prefers the hardcoded entry over a derived one', (): void => {
    // the table carries a description, the derived path never does
    expect(
      getTrackInfo(mockApiWithOrigins(KUSAMA_GENESIS, ['ReferendumKiller']), 'kusama', 'referenda', mockTracks([21, 'referendum_killer']), 21)?.text
    ).toEqual('Origin able to kill referenda');
  });
});
