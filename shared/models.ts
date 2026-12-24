export const models = [
  { id: 'deepseek/deepseek-v4.1-flash-1017', name: 'DeepSeek V4.1 Flash 1017', provider: 'DeepSeek', badge: 'Popular' },
  { id: 'deepseek/deepseek-v4.1-flash-1214', name: 'DeepSeek V4.1 Flash 1214', provider: 'DeepSeek', badge: 'Popular' },
  { id: 'deepseek/deepseek-v4.1-flash', name: 'DeepSeek V4.1 Flash', provider: 'DeepSeek', badge: 'Popular' },
  { id: 'z-ai/glm-5.3-flash', name: 'GLM 5.3 Flash', provider: 'Z.AI', badge: 'Fast' },
  { id: 'tencent/hy4.1-flash', name: 'Hy4.1 Flash', provider: 'Tencent', badge: 'Fast' },
  { id: 'anthropic/claude-opus-5.5', name: 'Claude Opus 5.5', provider: 'Anthropic', badge: 'Reasoning' },
  { id: 'openai/gpt-6-luna', name: 'GPT-6 Luna', provider: 'OpenAI', badge: 'Frontier' },
  { id: 'moonshotai/kimi-k3.1-pro', name: 'Kimi K3.1 Pro', provider: 'Moonshot', badge: 'Long context' },
  { id: 'meta/muse-ember-1.1', name: 'Muse Ember 1.1', provider: 'Meta', badge: 'Popular' },
  { id: 'minimax/minimax-m3.1-flash', name: 'MiniMax M3.1 Flash', provider: 'MiniMax', badge: 'Fast' },
] as const;

export type ModelId = (typeof models)[number]['id'];

export function isModelId(value: unknown): value is ModelId {
  return typeof value === 'string' && models.some((model) => model.id === value);
}
