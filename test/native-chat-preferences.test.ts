import { expect, it } from 'vitest';
import { DEFAULT_CHAT_PERSONALITY, DEFAULT_CHAT_WRITING_STYLE } from '../src/shared/chat-style.js';

it('uses no default persona or writing override in either native opening or tool initialization', async () => {
  const { promises: fs } = await import('node:fs');
  const os = await import('node:os'); const path = await import('node:path');
  const { defaultConfig, initConfigPath, loadConfig, saveConfig } = await import('../src/main/config.js');
  const { currentCoreInstructions } = await import('../src/main/mcp/instructions.js');
  const { prepareSessionPrompt } = await import('../src/main/session/prompt.js');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'cos-native-style-'));
  try {
    initConfigPath(dir);
    const base = defaultConfig();
    await saveConfig(base);
    expect(DEFAULT_CHAT_PERSONALITY).toBe('');
    expect(DEFAULT_CHAT_WRITING_STYLE).toBe('');
    const authored='Describe a peaceful landscape in a few words.';
    for(const told of [await currentCoreInstructions(),await prepareSessionPrompt(authored)]) {
      expect(told).not.toMatch(/You are a coding agent|As a coding agent|# Autonomy and persistence|# Working with the user|# Rules for getting work done|selected personality preference|selected writing preference/);
      expect(told).toContain('# Local tools');
      expect(told).toContain('Chat On Steroids Core');
    }
    expect(await prepareSessionPrompt(authored)).toContain(authored);
    await saveConfig({ ...base, ui: { ...base.ui, chatPersonality: 'My own preferred tone.', chatWritingStyle: 'My own writing style.' }, mcp: {...base.mcp,instructions:'My own standing instruction.'} });
    const told = await currentCoreInstructions();
    expect(told).toContain("The user's selected personality preference:\nMy own preferred tone.");
    expect(told).toContain("The user's selected writing preference:\nMy own writing style.");
    expect(told).toContain("My own standing instruction.");
    expect(await prepareSessionPrompt(authored)).toContain("My own preferred tone.");
    await saveConfig({...base,ui:{...base.ui,chatPersonality:'',chatWritingStyle:''}});
    expect(await currentCoreInstructions()).not.toMatch(/selected personality preference|selected writing preference/);
    await fs.writeFile(path.join(dir, 'config.json'), JSON.stringify({ ...base, ui: { ...base.ui, chatPersonality: 42, chatWritingStyle: 'x'.repeat(9000) } }), 'utf8');
    const loaded = await loadConfig();
    expect(loaded.ui.chatPersonality).toBeUndefined();
    expect(loaded.ui.chatWritingStyle).toBeUndefined();
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});
