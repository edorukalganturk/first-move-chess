import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { updateAccountRecord } from './account-storage';
import { accountProgress, type ProgressChange } from './cloud-progress';
import { createInitialProgress, markLearned } from './progress';

const legacy: ProgressChange = {
  id: 'legacy',
  writer: 'migration',
  sequence: 1,
  imported: true,
  before: createInitialProgress(),
  after: markLearned(createInitialProgress(), 'giuoco-piano'),
};

describe('account-scoped device storage', () => {
  it('imports the old device progress once and never transfers it to a different Google account', async () => {
    const first = await updateAccountRecord('first-user', (record) => record, legacy);
    expect(accountProgress(first).variations['giuoco-piano'].learned).toBe(true);
    const second = await updateAccountRecord('other-user', (record) => record, legacy);
    expect(accountProgress(second).variations).toEqual({});
    const again = await updateAccountRecord('first-user', (record) => record, legacy);
    expect(again.pending).toHaveLength(1);
  });

  it('serializes concurrent tab updates without replacing a queued change', async () => {
    await Promise.all(
      [1, 2, 3].map((sequence) =>
        updateAccountRecord('concurrent-user', (record) => ({
          ...record,
          pending: [...record.pending, { ...legacy, id: String(sequence), sequence }],
        })),
      ),
    );
    const result = await updateAccountRecord('concurrent-user', (record) => record);
    expect(result.pending.map((entry) => entry.id).sort()).toEqual(['1', '2', '3']);
  });
});
