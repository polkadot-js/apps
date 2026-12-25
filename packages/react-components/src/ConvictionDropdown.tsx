// Copyright 2017-2026 @polkadot/react-components authors & contributors
// SPDX-License-Identifier: Apache-2.0

import React, { useMemo } from 'react';

import { useBlockInterval, useStakingAsyncApis } from '@polkadot/react-hooks';
import { calcBlockTime } from '@polkadot/react-hooks/useBlockTime';
import { BN, BN_ZERO } from '@polkadot/util';

import Dropdown from './Dropdown.js';
import { useTranslation } from './translate.js';

export interface Props {
  className?: string;
  label?: React.ReactNode;
  onChange?: (value: number) => void;
  value?: number;
  voteLockingPeriod: BN;
}

export const CONVICTIONS = [1, 2, 4, 8, 16, 32].map((lock, index): [value: number, duration: number, durationBn: BN] => [index + 1, lock, new BN(lock)]);

function createOptions (blockTime: BN | null, voteLockingPeriod: BN, t: (key: string, options?: { replace: Record<string, unknown> }) => string): { text: string; value: number }[] {
  return [
    { text: t('0.1x voting balance, no lockup period'), value: 0 },
    ...CONVICTIONS.map(([value, duration, durationBn]): { text: string; value: number } => ({
      text: t('{{value}}x voting balance, locked for {{duration}}x duration{{period}}', {
        replace: {
          duration,
          period: blockTime && voteLockingPeriod && voteLockingPeriod.gt(BN_ZERO)
            ? ` (${calcBlockTime(blockTime, durationBn.mul(voteLockingPeriod), t)[1]})`
            : '',
          value
        }
      }),
      value
    }))
  ];
}

function Convictions ({ className = '', label, onChange, value, voteLockingPeriod }: Props): React.ReactElement<Props> | null {
  const { t } = useTranslation();
  const { isStakingAsync, rcApi } = useStakingAsyncApis();
  const blockTime = useBlockInterval(isStakingAsync ? rcApi : undefined);

  // On Asset Hub the period is in relay chain blocks, so it is unknown until the relay is connected
  const options = useMemo(
    () => createOptions(isStakingAsync && !rcApi ? null : blockTime, voteLockingPeriod, t),
    [blockTime, isStakingAsync, rcApi, t, voteLockingPeriod]
  );

  return (
    <Dropdown
      className={className}
      label={label}
      onChange={onChange}
      options={options}
      value={value}
    />
  );
}

export default React.memo(Convictions);
