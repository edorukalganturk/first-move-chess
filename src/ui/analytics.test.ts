import { describe, expect, it, vi } from 'vitest';
vi.mock('./Account', () => ({ accountAuth: null }));
import { createScreenTracker } from './analytics';

describe('Analytics navigation measurement', () => {
  it('counts real tab changes once, including a return to a previous tab', () => {
    const events: Record<string, string>[] = [];
    const track = createScreenTracker((event) => events.push(event));
    track({ section: 'hall' });
    track({ section: 'hall' });
    track({ section: 'puzzles' });
    track({ section: 'puzzles' });
    track({ section: 'hall' });
    expect(events.map((e) => e.screen_name)).toEqual(['hall', 'puzzles', 'hall']);
  });
  it('distinguishes training stages and variations without counting move updates', () => {
    const events: Record<string, string>[] = [];
    const track = createScreenTracker((event) => events.push(event));
    track({ section: 'learn', stage: 'learn', variationId: 'giuoco-piano' });
    track({ section: 'learn', stage: 'learn', variationId: 'giuoco-piano' });
    track({ section: 'learn', stage: 'understand', variationId: 'giuoco-piano' });
    track({ section: 'learn', stage: 'learn', variationId: 'sicilian-najdorf' });
    expect(events).toHaveLength(3);
    expect(events[1].training_stage).toBe('understand');
    expect(events[2].variation_id).toBe('sicilian-najdorf');
    expect(events.every((e) => e.page_title === 'ChessMahal | Learn')).toBe(true);
  });
  it('sends only the measurement fields, not account data or the current URL query', () => {
    const send = vi.fn();
    createScreenTracker(send)({ section: 'progress' });
    expect(send).toHaveBeenCalledWith({
      page_title: 'ChessMahal | My progress',
      page_location: 'https://chessmahal.edorukalganturk.chatgpt.site/progress',
      screen_name: 'progress',
    });
  });
});
