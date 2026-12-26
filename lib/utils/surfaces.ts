const SURFACE_LABELS: Record<string, string> = {
  'openai/gpt-6-luna': 'ChatGPT',
  'openai/gpt-5': 'ChatGPT',
  'google/gemini-3.5-flash-lite': 'Gemini',
  'google/gemini-2.5-flash': 'Gemini',
  'anthropic/claude-haiku-5.5': 'Claude',
  'anthropic/claude-sonnet-4': 'Claude',
  'serpapi/google-ai-overview': 'Google AI 개요',
  'serpapi/google-ai-mode': 'Google AI 모드',
  'serpapi/bing-copilot': 'Bing Copilot',
  'serpapi/naver-ai-mode': '네이버 AI탭',
  'serpapi/naver-ai-overview': '네이버 AI 브리핑',
};

export function formatSurfaceLabel(surface: string): string {
  const trimmed = surface.trim();
  if (SURFACE_LABELS[trimmed]) return SURFACE_LABELS[trimmed];
  const lower = trimmed.toLowerCase();
  if (lower.includes('gpt') || lower.includes('openai') || lower.includes('chatgpt')) return 'ChatGPT';
  if (lower.includes('gemini')) return 'Gemini';
  if (lower.includes('claude') || lower.includes('anthropic')) return 'Claude';
  if (lower.includes('google-ai-overview')) return 'Google AI 개요';
  if (lower.includes('google-ai-mode')) return 'Google AI 모드';
  if (lower.includes('bing-copilot') || lower.includes('copilot')) return 'Bing Copilot';
  if (lower.includes('naver-ai-mode')) return '네이버 AI탭';
  if (lower.includes('naver-ai-overview')) return '네이버 AI 브리핑';
  if (lower.includes('perplexity')) return 'Perplexity';
  return trimmed;
}
