// Copyright 2017-2027 @polkadot/react-components authors & contributors
// SPDX-License-Identifier: Apache-2.0

/// <reference types="@polkadot/dev-test/globals.d.ts" />

import { TypeRegistry } from '@polkadot/types/create';
import { BN, BN_ZERO } from '@polkadot/util';

import { recalculateVesting } from './calculateVesting.js';

const registry = new TypeRegistry();

// 100 in total, 2 per block
function createSchedule (startingBlock: number) {
  return {
    endBlock: new BN(startingBlock + 50),
    locked: new BN(100),
    perBlock: new BN(2),
    startingBlock: new BN(startingBlock),
    vested: BN_ZERO
  };
}

function recalculate (startingBlocks: number[], currentBlock: number, currentLock: number) {
  const { vestedBalance, vestedClaimable, vestingLocked } = recalculateVesting(
    startingBlocks.map(createSchedule),
    registry.createType('BlockNumber', currentBlock),
    new BN(currentLock)
  );

  return {
    claimable: vestedClaimable.toNumber(),
    locked: vestingLocked.toNumber(),
    vested: vestedBalance.toNumber()
  };
}

describe('recalculateVesting', () => {
  it('leaves out of the claimable amount what was unlocked before', () => {
    expect(recalculate([100], 130, 100)).toEqual({ claimable: 60, locked: 40, vested: 60 });
    expect(recalculate([100], 130, 90)).toEqual({ claimable: 50, locked: 40, vested: 60 });
  });

  it('has the whole lock as claimable once the schedule is over', () => {
    expect(recalculate([100], 300, 100)).toEqual({ claimable: 100, locked: 0, vested: 100 });
    expect(recalculate([100], 300, 30)).toEqual({ claimable: 30, locked: 0, vested: 100 });
  });

  it('has nothing as claimable before the schedule starts', () => {
    expect(recalculate([100], 90, 100)).toEqual({ claimable: 0, locked: 100, vested: 0 });
  });

  it('has nothing as claimable while the block is behind the last unlock', () => {
    expect(recalculate([100], 146, 2)).toEqual({ claimable: 0, locked: 8, vested: 92 });
  });

  it('adds up several schedules', () => {
    expect(recalculate([100, 200], 130, 190)).toEqual({ claimable: 50, locked: 140, vested: 60 });
  });
});
