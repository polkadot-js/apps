// Copyright 2017-2026 @polkadot/react-components authors & contributors
// SPDX-License-Identifier: Apache-2.0

/// <reference types="@polkadot/dev-test/globals.d.ts" />

import type { ApiPromise } from '@polkadot/api';
import type { ApiProps, StakingAsyncApis } from '@polkadot/react-hooks/ctx/types';

import { render, screen } from '@testing-library/react';
import React, { Suspense } from 'react';
import { ThemeProvider } from 'styled-components';

import { ApiCtx } from '@polkadot/react-hooks/ctx/Api';
import { StakingAsyncApisCtx } from '@polkadot/react-hooks/ctx/StakingAsync';
import { BN } from '@polkadot/util';

import i18next from './i18n/index.js';
import ConvictionDropdown from './ConvictionDropdown.js';
import { lightTheme } from './themes.js';

// 7 days of 6s relay chain blocks, as set on the Kusama & Polkadot Asset Hubs
const VOTE_LOCKING_PERIOD = new BN(100_800);

function runtimeCall (value: unknown) {
  return (cb: (value: unknown) => void) => {
    cb(value);

    return Promise.resolve(() => undefined);
  };
}

const assetHubApi = {
  call: { auraApi: { slotDuration: runtimeCall(new BN(24_000)) } },
  consts: { aura: { slotDuration: new BN(24_000) } },
  query: { parachainSystem: {} }
} as unknown as ApiPromise;

const relayApi = {
  call: { babeApi: { configuration: runtimeCall({ slotDuration: new BN(6_000) }) } },
  consts: { babe: { expectedBlockTime: new BN(6_000) } },
  query: {}
} as unknown as ApiPromise;

function createElement (api: ApiPromise, stakingAsync: Partial<StakingAsyncApis>) {
  return (
    <Suspense fallback='...'>
      <ThemeProvider theme={lightTheme}>
        <ApiCtx.Provider value={{ api } as ApiProps}>
          <StakingAsyncApisCtx.Provider value={stakingAsync as StakingAsyncApis}>
            <ConvictionDropdown
              value={0}
              voteLockingPeriod={VOTE_LOCKING_PERIOD}
            />
          </StakingAsyncApisCtx.Provider>
        </ApiCtx.Provider>
      </ThemeProvider>
    </Suspense>
  );
}

// allow the (async) runtime calls to resolve & update the component
const waitForCalls = () => new Promise((resolve) => setTimeout(resolve, 100));

const getLabel = (index: number) => screen.getAllByRole('option')[index].textContent;

describe('ConvictionDropdown', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('en');
  });

  it('uses the block time of the connected chain', async () => {
    render(createElement(relayApi, { isStakingAsync: false }));
    await waitForCalls();

    expect(getLabel(1)).toBe('1x voting balance, locked for 1x duration (7 days)');
    expect(getLabel(6)).toBe('6x voting balance, locked for 32x duration (224 days)');
  });

  it('uses the relay chain block time on Asset Hub', async () => {
    render(createElement(assetHubApi, { isStakingAsync: true, rcApi: relayApi }));
    await waitForCalls();

    expect(getLabel(1)).toBe('1x voting balance, locked for 1x duration (7 days)');
  });

  it('only shows the period on Asset Hub once the relay chain is connected', async () => {
    const { rerender } = render(createElement(assetHubApi, { isStakingAsync: true }));

    await waitForCalls();

    expect(getLabel(1)).toBe('1x voting balance, locked for 1x duration');

    rerender(createElement(assetHubApi, { isStakingAsync: true, rcApi: relayApi }));
    await waitForCalls();

    expect(getLabel(1)).toBe('1x voting balance, locked for 1x duration (7 days)');
  });
});
