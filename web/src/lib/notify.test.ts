import { describe, expect, it, vi } from 'vitest';
import { notify, setNotifier, type Notifier } from './notify';

const fake = (): Notifier => ({ info: vi.fn(), success: vi.fn(), error: vi.fn() });

describe('notify', () => {
	it('sends messages to the current sink', () => {
		const a = fake();
		const restore = setNotifier(a);
		notify.info('i');
		notify.success('s');
		notify.error('e');
		expect(a.info).toHaveBeenCalledWith('i');
		expect(a.success).toHaveBeenCalledWith('s');
		expect(a.error).toHaveBeenCalledWith('e');
		restore();
	});

	it('restores the previous sink', () => {
		const a = fake();
		const b = fake();
		const restoreA = setNotifier(a);
		const restoreB = setNotifier(b);
		notify.error('to b');
		restoreB();
		notify.error('to a');
		expect(b.error).toHaveBeenCalledTimes(1);
		expect(a.error).toHaveBeenCalledWith('to a');
		restoreA();
	});

	it('does nothing with no sink set', () => {
		expect(() => {
			notify.info('x');
			notify.success('x');
			notify.error('x');
		}).not.toThrow();
	});
});
