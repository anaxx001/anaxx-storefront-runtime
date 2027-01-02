import { describe, expect, it } from 'vitest';
import { applyBenefitMessageIcon } from './serve';

describe('wig Growth support trust icon', () => {
  it('replaces only the fourth wallet/card icon with a message icon', () => {
    const source = `index === 3
            ? s.jsxs("svg", {
                ...Ie(e),
                children: [
                  s.jsx("rect", { x: "3", y: "5", width: "18", height: "14", rx: "2" }),
                  s.jsx("path", { d: "M3 9h18M7 15h4" }),
                ],
              })`;
    const result = applyBenefitMessageIcon(source);
    expect(result).toContain('M20 11.5a7.5 7.5');
    expect(result).toContain('M8 11h8M8 14h5');
    expect(result).not.toContain('<rect');
  });

  it('leaves unrelated bundle content unchanged', () => {
    expect(applyBenefitMessageIcon('unrelated bundle content')).toBe('unrelated bundle content');
  });
});
