import {
  ArrowRight,
  Bot,
  CheckCircle2,
  Cpu,
  KeyRound,
  Layers,
  ShieldCheck,
} from 'lucide-react';

const TECH_STACK = [
  'React 19',
  'TypeScript 7',
  'Vite 8',
  'Tailwind CSS v4',
  'Framer Motion',
  'Lucide Icons',
  'React Markdown + GFM',
  'KaTeX Math',
  'Node.js RS256 JWT',
  'IBM watsonx Orchestrate',
];

const CAPABILITIES = [
  'Live IBM watsonx Orchestrate agent mounted in persistent liquid-glass #wxo-root dock',
  'RS256 JWT Embed Security with proactive refresh before expiry',
  'Deduplicated msg.messageId reply tracking & flow-notice filtering',
  'Interactive Practice Quiz with strict JSON/Markdown validation, scoring & retry',
  'Revision Notes Studio (2/5/13/16-mark answers, search & vector PDF export)',
  'Lazy-loaded Markdown, GFM tables, copyable code blocks & KaTeX equations',
  'English, Tamil (தமிழ்), and Tanglish across Beginner, Intermediate & Advanced levels',
];

export function AboutProjectSection() {
  return (
    <div className="space-y-6">
      <section className="glass-panel rounded-[26px] p-6 sm:p-8">
        <span className="inline-flex items-center rounded-full bg-ibm-soft px-3 py-1 text-[11px] font-semibold text-ibm">
          IBM AICTE Internship Project
        </span>
        <h2 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-ink sm:text-[30px]">
          About EduSimplify AI
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">
          An educational AI workspace powered directly by your deployed <strong>IBM watsonx Orchestrate</strong> agent. The underlying LLM model (e.g., IBM Granite or your chosen foundation model) is managed server-side inside IBM watsonx Orchestrate Agent Builder — never replaced or mocked in the browser.
        </p>
      </section>

      <section className="glass-panel rounded-[26px] p-6 sm:p-7">
        <div className="flex items-center gap-2">
          <Layers className="size-4 text-ibm" aria-hidden="true" />
          <h3 className="text-[15px] font-semibold text-ink">System Architecture</h3>
        </div>

        <div className="mt-5 flex flex-col items-stretch gap-3 lg:flex-row lg:items-center">
          <div className="glass-subtle flex-1 rounded-[20px] p-4">
            <div className="flex size-9 items-center justify-center rounded-xl bg-ibm-soft text-ibm">
              <Cpu className="size-4" aria-hidden="true" />
            </div>
            <p className="mt-3 text-xs font-semibold text-ink">Liquid-Glass React Workspace</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-ink-muted">
              Code-split 7-section app (<code className="font-mono">#root</code>) paired with persistent docked IBM container (<code className="font-mono">#wxo-root</code>).
            </p>
          </div>

          <ArrowRight className="mx-auto size-4 shrink-0 rotate-90 text-ink-muted lg:rotate-0" />

          <div className="glass-subtle flex-1 rounded-[20px] p-4">
            <div className="flex size-9 items-center justify-center rounded-xl bg-warn-bg text-warn">
              <KeyRound className="size-4" aria-hidden="true" />
            </div>
            <p className="mt-3 text-xs font-semibold text-ink">Local RS256 JWT Server</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-ink-muted">
              Node.js endpoint (<code className="font-mono">/api/wxo-token</code>) signing short-lived RS256 JWTs with gitignored <code className="font-mono">private.pem</code>.
            </p>
          </div>

          <ArrowRight className="mx-auto size-4 shrink-0 rotate-90 text-ink-muted lg:rotate-0" />

          <div className="glass-subtle flex-1 rounded-[20px] p-4">
            <div className="flex size-9 items-center justify-center rounded-xl bg-ok-bg text-ok">
              <Bot className="size-4" aria-hidden="true" />
            </div>
            <p className="mt-3 text-xs font-semibold text-ink">IBM watsonx Orchestrate</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-ink-muted">
              Live deployed agent (<code className="font-mono">au-syd</code>). Verifies JWT via <code className="font-mono">public.pem</code> and handles chat, model routing &amp; PDFs.
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="glass-panel rounded-[22px] p-6">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="size-4 text-ok" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-ink">Verified Capabilities</h3>
          </div>
          <ul className="mt-4 space-y-2.5 text-xs leading-relaxed text-ink-muted">
            {CAPABILITIES.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-ok" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="space-y-4">
          <section className="glass-panel rounded-[22px] p-6">
            <h3 className="text-sm font-semibold text-ink">Tech Stack</h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {TECH_STACK.map((tech) => (
                <span
                  key={tech}
                  className="glass-subtle rounded-full px-3 py-1 text-[11.5px] font-medium text-ink"
                >
                  {tech}
                </span>
              ))}
            </div>
          </section>

          <section className="glass-panel rounded-[22px] p-6">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-ibm" aria-hidden="true" />
              <h3 className="text-sm font-semibold text-ink">Security Hygiene</h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">
              Zero API keys, IAM credentials, or private keys exist inside frontend code or <code className="font-mono">VITE_*</code> variables. Raw JWT tokens are never logged or rendered.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
