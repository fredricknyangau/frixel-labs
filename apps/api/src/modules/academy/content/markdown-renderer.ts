import MarkdownIt from 'markdown-it';
import type Token from 'markdown-it/lib/token.mjs';
import container from 'markdown-it-container';
import { createHighlighter, type Highlighter } from 'shiki';

/**
 * Markdown -> HTML at PUBLISH time (ADR-0013).
 *
 * Security: `html: false` means raw HTML typed in a Markdown file is escaped,
 * not passed through. The web app renders this HTML directly, which is only
 * safe because of this setting. Do not enable `html`, and do not add plugins
 * that emit author-controlled attributes, without revisiting ADR-0013.
 */
export const CALLOUT_TYPES = ['definition', 'warning', 'example', 'tip', 'checkpoint'] as const;
export type CalloutType = (typeof CALLOUT_TYPES)[number];

const CALLOUT_LABELS: Record<CalloutType, string> = {
  definition: 'Definition',
  warning: 'Warning',
  example: 'Worked example',
  tip: 'Tip',
  checkpoint: 'Checkpoint',
};

export interface TocEntry {
  id: string;
  text: string;
  level: number;
}

export interface RenderedMarkdown {
  html: string;
  toc: TocEntry[];
}

const LANGS = ['sql', 'bash', 'shell', 'json', 'ts', 'typescript', 'text', 'yaml', 'ini'];

let highlighterPromise: Promise<Highlighter> | undefined;
/** Shiki loads grammars/themes once (slow), then highlighting is synchronous. */
function getHighlighter(): Promise<Highlighter> {
  highlighterPromise ??= createHighlighter({ themes: ['github-dark'], langs: LANGS });
  return highlighterPromise;
}

export function slugifyHeading(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-') || 'section'
  );
}

export async function createRenderer() {
  const highlighter = await getHighlighter();

  function build() {
    const md = new MarkdownIt({
      html: false, // <-- the security-critical line (see header)
      linkify: false,
      typographer: false,
      highlight(code, lang) {
        const language = LANGS.includes(lang) ? lang : 'text';
        // shiki escapes the code itself; output is a <pre class="shiki ...">.
        return highlighter.codeToHtml(code, { lang: language, theme: 'github-dark' });
      },
    });

    // Callouts: ::: warning Optional title \n ... \n :::
    for (const type of CALLOUT_TYPES) {
      md.use(container, type, {
        render(tokens: Token[], idx: number) {
          const token = tokens[idx]!;
          if (token.nesting === 1) {
            const title = token.info.trim().slice(type.length).trim() || CALLOUT_LABELS[type];
            return `<aside class="callout callout-${type}" data-callout="${type}"><p class="callout-title">${md.utils.escapeHtml(title)}</p>\n`;
          }
          return '</aside>\n';
        },
      });
    }

    // External links: safe rel; only http(s)/mailto/relative allowed.
    const defaultLink = md.renderer.rules.link_open ?? ((tokens, idx, options, _env, self) => self.renderToken(tokens, idx, options));
    md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
      const token = tokens[idx]!;
      const href = String(token.attrGet('href') ?? '');
      if (/^https?:\/\//i.test(href)) {
        token.attrSet('rel', 'noopener noreferrer');
      } else if (!/^(#|\/|mailto:)/i.test(href)) {
        token.attrSet('href', '#'); // drop javascript:, data:, etc.
      }
      return defaultLink(tokens, idx, options, env, self);
    };

    // Heading ids (for the outline, deep links and "section" references).
    md.core.ruler.push('heading_ids', (state) => {
      const used = new Map<string, number>();
      const toc: TocEntry[] = [];
      const tokens = state.tokens;
      for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i]!;
        if (token.type !== 'heading_open') continue;
        const text = tokens[i + 1]?.content ?? '';
        const base = slugifyHeading(text);
        const count = used.get(base) ?? 0;
        used.set(base, count + 1);
        const id = count === 0 ? base : `${base}-${count + 1}`;
        token.attrSet('id', id);
        toc.push({ id, text, level: Number(token.tag.slice(1)) });
      }
      (state.env as { toc?: TocEntry[] }).toc = toc;
    });
    return md;
  }

  const md = build();
  return {
    renderBlock(source: string): RenderedMarkdown {
      const env: { toc?: TocEntry[] } = {};
      const html = md.render(source, env);
      return { html, toc: env.toc ?? [] };
    },
    renderInline(source: string): string {
      return md.renderInline(source);
    },
  };
}

export type MarkdownRenderer = Awaited<ReturnType<typeof createRenderer>>;
