// SPDX-License-Identifier: Apache-2.0
import { describe, it, expect } from 'vitest';
import { removeMarkdown, isKeyMatch, removeKey, getObjectKeyRegex } from '../src/nobj-parse';

describe('NObjParseNext Helpers', () => {

  describe('removeMarkdown', () => {
    it('should NOT strip characters from plain words like typescript', async () => {
      expect(removeMarkdown('typescript')).toBe('typescript');
      expect(removeMarkdown('coding')).toBe('coding');
    });

    it('should strip bold and italic markers', async () => {
      expect(removeMarkdown('**bold**')).toBe('bold');
      expect(removeMarkdown('__bold__')).toBe('bold');
      expect(removeMarkdown('*italic*')).toBe('italic');
      expect(removeMarkdown('_italic_')).toBe('italic');
      expect(removeMarkdown('***bold-italic***')).toBe('bold-italic');
    });

    it('should not strip leading/trailing stars', async () => {
      expect(removeMarkdown('** text')).toBe('** text');
      expect(removeMarkdown('text **')).toBe('text **');
      expect(removeMarkdown('* text')).toBe('* text');
    });
  });

  describe('isKeyMatch and removeKey', () => {
    const keys = ["Theme", "Detailed Description", "Original Source", "Keywords"];

    it('should match **Theme:** style', async () => {
      const line = "**Theme:**  Multiverse Project";
      expect(isKeyMatch(line, "Theme")).toBe(true);
      expect(removeKey(line, "Theme")).toBe("Multiverse Project");
    });

    it('should match **Theme**: style', async () => {
      const line = "**Theme**:  Multiverse Project";
      expect(isKeyMatch(line, "Theme")).toBe(true);
      expect(removeKey(line, "Theme")).toBe("Multiverse Project");
    });

    it('should match plain style', async () => {
      const line = "Theme: Multiverse Project";
      expect(isKeyMatch(line, "Theme")).toBe(true);
      expect(removeKey(line, "Theme")).toBe("Multiverse Project");
    });

    it('should match list item style', async () => {
      const line = "* **Detailed Description:**  The user";
      expect(isKeyMatch(line, "Detailed Description")).toBe(true);
      expect(removeKey(line, "Detailed Description")).toBe("The user");
    });
  });

});
