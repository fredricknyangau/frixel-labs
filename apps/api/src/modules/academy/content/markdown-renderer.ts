import MarkdownIt from 'markdown-it';
import type Token from 'markdown-it/lib/token.mjs';
import container from 'markdown-it-container';
import { createHighlighter, type Highlighter } from 'shiki';
import { STAGES } from '../domain/capstone.js';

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
  /** Capstone milestone keys referenced by `:::project milestone=<key>` containers. */
  milestones: string[];
}

/** Thrown for malformed notebook containers; the publisher reports it with the file name. */
export class MarkdownContentError extends Error {}

/**
 * Notebook containers (docs 02 §3, §10), in addition to the callouts:
 *   ::: retrieval Optional heading     -> prompt ... `---` ... explanation (hidden until revealed)
 *   ::: margin Optional label          -> a margin note
 *   ::: project milestone=<stage-key>  -> "Apply this to your capstone" with a link
 * The output uses fixed markup only; author text is escaped by markdown-it (html:false).
 */
const STAGE_BY_KEY = new Map<string, (typeof STAGES)[number]>(STAGES.map((s) => [s.key, s]));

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

    // Retrieval prompt: everything before a line `---` is the prompt, everything after is hidden in <details>.
    md.use(container, 'retrieval', {
      render(tokens: Token[], idx: number) {
        const token = tokens[idx]!;
        if (token.nesting === 1) {
          const title = token.info.trim().slice('retrieval'.length).trim() || 'Think first';
          return `<div class="retrieval" data-retrieval><p class="retrieval-label">${md.utils.escapeHtml(title)}</p>\n`;
        }
        return '</details></div>\n';
      },
    });
    md.use(container, 'margin', {
      render(tokens: Token[], idx: number) {
        const token = tokens[idx]!;
        if (token.nesting === 1) {
          const label = token.info.trim().slice('margin'.length).trim() || 'Margin note';
          return `<aside class="margin-note" data-margin><p class="margin-note-label">${md.utils.escapeHtml(label)}</p>\n`;
        }
        return '</aside>\n';
      },
    });
    md.use(container, 'project', {
      validate: (params: string) => /^project\b/.test(params.trim()),
      render(tokens: Token[], idx: number, _o: unknown, env: { milestones?: string[] }) {
        const token = tokens[idx]!;
        if (token.nesting === 1) {
          const key = /milestone=([a-z-]+)/.exec(token.info)?.[1] ?? '';
          const stage = STAGE_BY_KEY.get(key);
          if (!stage) throw new MarkdownContentError(`:::project needs milestone=<${[...STAGE_BY_KEY.keys()].join('|')}> (got "${key}")`);
          (env.milestones ??= []).push(key);
          token.meta = { stage };
          return `<aside class="callout callout-project" data-callout="project" data-milestone="${key}"><p class="callout-title">Apply this to your capstone</p>\n`;
        }
        const stage = (tokens.slice(0, idx).reverse().find((t) => t.type === 'container_project_open')?.meta as { stage: (typeof STAGES)[number] }).stage;
        // `__capstone__` is replaced by the API with the learner's capstone slug when it is served (kebab-case, validated).
        return `<p><a class="project-link" data-project-link href="/learn/capstone/__capstone__#stage-${stage.stage}">Open the ${md.utils.escapeHtml(stage.title)} milestone</a></p>\n</aside>\n`;
      },
    });

    // Inside a retrieval block, the first `---` splits prompt from explanation.
    md.core.ruler.push('retrieval_split', (state) => {
      const tokens = state.tokens;
      let open = -1;
      for (let i = 0; i < tokens.length; i++) {
        const t = tokens[i]!;
        if (t.type === 'container_retrieval_open') { open = i; continue; }
        if (t.type === 'container_retrieval_close') {
          if (open !== -1) throw new MarkdownContentError(':::retrieval needs a line with `---` between the prompt and the explanation');
          continue;
        }
        if (open !== -1 && t.type === 'hr') {
          const split = new state.Token('html_block', '', 0);
          // Generated markup only (never author text).
          split.content = '<details class="retrieval-reveal"><summary>Reveal the explanation</summary>\n';
          tokens.splice(i, 1, split);
          open = -1;
        }
      }
    });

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
      const env: { toc?: TocEntry[]; milestones?: string[] } = {};
      const html = md.render(source, env);
      return { html, toc: env.toc ?? [], milestones: [...new Set(env.milestones ?? [])] };
    },
    renderInline(source: string): string {
      return md.renderInline(source);
    },
  };
}

export type MarkdownRenderer = Awaited<ReturnType<typeof createRenderer>>;
