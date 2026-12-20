import { wholePlan } from './api.service';
import { ImportInstallPlan } from './api.models';

describe('wholePlan', () => {
  it('makes an empty list of a Go server (null) a list, so the screens can filter it', () => {
    const plan = wholePlan({ install: null, disk_bytes: 0, fits: true, unresolved: [{ file: 'a.safetensors', reason: 'r', action: 'drop' }] } as unknown as ImportInstallPlan);
    expect(plan.install).toEqual([]);
    expect(plan.unresolved?.length).toBe(1);
  });

  it('keeps the items a plan has', () => {
    const items = [{ kind: 'model', action: 'install', name: 'm', size: 1 }] as unknown as ImportInstallPlan['install'];
    expect(wholePlan({ install: items, disk_bytes: 1, fits: true }).install).toBe(items);
  });
});
