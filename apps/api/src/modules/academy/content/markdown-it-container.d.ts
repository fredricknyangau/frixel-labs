// Minimal typings for markdown-it-container (no @types package installed: keeps dependencies small).
declare module 'markdown-it-container' {
  import type MarkdownIt from 'markdown-it';
  import type Token from 'markdown-it/lib/token.mjs';
  interface ContainerOptions {
    render?: (tokens: Token[], idx: number, options: unknown, env: any) => string; // eslint-disable-line @typescript-eslint/no-explicit-any
    marker?: string;
    validate?: (params: string) => boolean;
  }
  const plugin: (md: MarkdownIt, name: string, options?: ContainerOptions) => void;
  export default plugin;
}
