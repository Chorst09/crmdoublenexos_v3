import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Brain,
  Building2,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Crown,
  FileSignature,
  FileText,
  Handshake,
  Landmark,
  Shield,
  Sparkles,
  Target,
  TrendingUp,
  Users,
  Workflow,
  Zap,
} from 'lucide-react';

/*
 * LandingPreview: piloto Scrollcraft da nova home publica.
 * Rota temporaria /landing-preview. A home atual (/) nao e tocada.
 *
 * Metodo da skill aplicado em React/Tailwind, sem a engine dela:
 * jornada em atos, hero em camadas com planos independentes e tipografia
 * entre planos, dispositivos variados (parallax, reveal, kinetic, pan,
 * count), um pico emocional antes dos planos e fechamento que resolve.
 * Conteudo real reaproveitado da home atual, sem metricas inventadas:
 * os paineis sao mockups construidos com componentes e rotulos qualitativos.
 */

const MODULES = [
  {
    id: 'b2b',
    name: 'B2B Privado',
    tagline: 'Vendas corporativas',
    description:
      'Gestão completa do ciclo de vendas para empresas privadas, desde a prospecção até o fechamento e o pós-venda.',
    icon: Building2,
    features: ['Pipeline visual de vendas', 'Propostas comerciais', 'Contratos e pós-venda'],
  },
  {
    id: 'b2g',
    name: 'B2G Governo',
    tagline: 'Licitações e editais',
    description:
      'Monitoramento de editais, análise de viabilidade, gestão documental e acompanhamento de atas de registro de preços.',
    icon: Landmark,
    features: ['Monitoramento de editais', 'Análise com IA', 'Gestão de documentação'],
  },
  {
    id: 'management',
    name: 'Gestão Comercial',
    tagline: 'Controle e performance',
    description:
      'Produtos, equipe de vendas, comissões, metas e relatórios em uma visão única da operação comercial.',
    icon: BarChart3,
    features: ['Gestão de vendedores', 'Metas e performance', 'Relatórios avançados'],
  },
  {
    id: 'presales',
    name: 'Pré-Vendas',
    tagline: 'Suporte técnico-comercial',
    description:
      'Análise técnica, calculadoras de dimensionamento e gestão de solicitações para acelerar o processo comercial.',
    icon: Calculator,
    features: ['Solicitações de orçamento', 'Calculadoras especializadas', 'Dimensionamento'],
  },
];

const PLANS = [
  { id: 'b2b', name: 'B2B Privado', price: 98, priceLabel: 'R$ 98', description: 'Gestão completa de vendas corporativas', icon: Building2, features: ['Pipeline visual de vendas', 'Gestão de oportunidades', 'Propostas e contratos', 'Relatórios e análise de performance'] },
  { id: 'b2g', name: 'B2G Governo', price: 110.9, priceLabel: 'R$ 110,90', description: 'Licitações e oportunidades públicas', icon: Landmark, features: ['Monitoramento de editais', 'Análise com IA', 'Gestão de documentação', 'Atas de registro de preços'] },
  { id: 'presales', name: 'Pré-Vendas', price: 105.9, priceLabel: 'R$ 105,90', description: 'Suporte técnico-comercial especializado', icon: Calculator, features: ['Solicitações de orçamento', 'Calculadoras especializadas', 'Análise técnica', 'Registro de oportunidades'] },
  { id: 'management', name: 'Gestão', price: 129.9, priceLabel: 'R$ 129,90', description: 'Projetos, kickoff e operação em uma visão única', icon: Workflow, features: ['Gestão de projetos e fases', 'Kickoff interno e externo', 'Painéis executivos por projeto', 'Relatórios operacionais'] },
  { id: 'automation', name: 'Automações', price: 149.9, priceLabel: 'R$ 149,90', description: 'Workflows, gatilhos e integrações para escalar processos', icon: Zap, features: ['Construtor de workflows', 'Gatilhos por evento e data', 'Integrações com sistemas externos', 'Monitoramento de execuções'] },
  { id: 'completo', name: 'Plano Completo', price: 289.9, priceLabel: 'R$ 289,90', description: 'Todos os módulos em um único plano', icon: Crown, highlight: true, features: ['B2B + B2G + Pré-Vendas + Gestão + Automações', 'Usuários ilimitados', 'Suporte prioritário', 'Integrações API'] },
];

function useReveal() {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    const items = root.querySelectorAll('[data-reveal]');
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      items.forEach((el) => el.classList.add('lp-in'));
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add('lp-in');
          io.unobserve(e.target);
        }
      }),
      { threshold: 0.18 },
    );
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);
  return ref;
}

function useHeroParallax() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const p = Math.min(1, Math.max(0, window.scrollY / Math.max(1, el.offsetHeight)));
        el.style.setProperty('--lp-p', p.toFixed(4));
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return ref;
}

function PriceCount({ value, label }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(label);
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let raf = 0;
    const io = new IntersectionObserver((entries) => {
      if (!entries[0].isIntersecting) return;
      io.disconnect();
      const start = performance.now();
      const tick = (now) => {
        const t = Math.min(1, (now - start) / 900);
        const eased = 1 - Math.pow(1 - t, 3);
        const current = value * eased;
        setShown(
          `R$ ${current.toLocaleString('pt-BR', { minimumFractionDigits: value % 1 ? 2 : 0, maximumFractionDigits: value % 1 ? 2 : 0 })}`,
        );
        if (t < 1) raf = requestAnimationFrame(tick);
        else setShown(label);
      };
      raf = requestAnimationFrame(tick);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [value, label]);
  return <span ref={ref}>{shown}</span>;
}

function MockPipeline() {
  const columns = [
    { title: 'Prospecção', cards: ['Empresa Alfa', 'Grupo Vetor'] },
    { title: 'Proposta', cards: ['Indústria Prisma'] },
    { title: 'Negociação', cards: ['Rede Horizonte'] },
    { title: 'Fechamento', cards: ['Construtora Lume'] },
  ];
  return (
    <div className="lp-panel" aria-hidden="true">
      <div className="lp-panel-head">
        <span className="lp-dot" /><span className="lp-dot" /><span className="lp-dot" />
        <span className="lp-panel-title">Pipeline B2B</span>
      </div>
      <div className="lp-kanban">
        {columns.map((col) => (
          <div key={col.title} className="lp-col">
            <p className="lp-col-title">{col.title}</p>
            {col.cards.map((card) => (
              <div key={card} className="lp-card">
                <p>{card}</p>
                <span className="lp-bar"><i /></span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function MockEditais() {
  const rows = [
    { icon: FileText, title: 'Pregão eletrônico', meta: 'Propostas abertas', tone: 'ok' },
    { icon: Brain, title: 'Análise de edital com IA', meta: 'Requisitos mapeados', tone: 'info' },
    { icon: ClipboardList, title: 'Documentação e certidões', meta: 'Validades acompanhadas', tone: 'warn' },
    { icon: Landmark, title: 'Ata de registro de preços', meta: 'Vigência monitorada', tone: 'ok' },
  ];
  return (
    <div className="lp-panel" aria-hidden="true">
      <div className="lp-panel-head">
        <span className="lp-dot" /><span className="lp-dot" /><span className="lp-dot" />
        <span className="lp-panel-title">GovFlow · Editais</span>
      </div>
      <ul className="lp-rows">
        {rows.map((row) => {
          const Icon = row.icon;
          return (
            <li key={row.title}>
              <span className={`lp-row-icon lp-tone-${row.tone}`}><Icon size={16} /></span>
              <span className="lp-row-text"><strong>{row.title}</strong><small>{row.meta}</small></span>
              <span className={`lp-badge lp-tone-${row.tone}`}>ativo</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default function LandingPreview() {
  const pageRef = useReveal();
  const heroRef = useHeroParallax();

  return (
    <div ref={pageRef} className="lp-root">
      <style>{LP_CSS}</style>

      <header className="lp-header">
        <Link to="/landing-preview" className="lp-brand" aria-label="Nexos CRM, prévia da nova home">
          <span className="lp-brand-mark"><Sparkles size={18} /></span>
          <span>Nexos<strong>CRM</strong></span>
        </Link>
        <nav className="lp-nav" aria-label="Seções da prévia">
          <a href="#modulos">Módulos</a>
          <a href="#planos">Planos</a>
        </nav>
        <Link to="/login" className="lp-btn lp-btn-ghost">Entrar</Link>
      </header>

      <main>
        {/* Ato 1 · Reconhecimento: hero em camadas, tipografia entre planos */}
        <section ref={heroRef} className="lp-hero" aria-labelledby="lp-hero-title">
          <div className="lp-plane lp-plane-bg" aria-hidden="true">
            <span className="lp-orb lp-orb-a" />
            <span className="lp-orb lp-orb-b" />
            <span className="lp-grid" />
          </div>
          <div className="lp-hero-copy">
            <p className="lp-kicker">CRM comercial completo</p>
            <h1 id="lp-hero-title">
              Venda para empresas.
              <span className="lp-hero-line2">Ganhe licitações.</span>
              Gerencie tudo num só lugar.
            </h1>
            <p className="lp-lede">
              B2B, B2G, pré-vendas e gestão conectados: da prospecção ao contrato,
              do edital à ata, sem planilha paralela.
            </p>
            <div className="lp-cta-row">
              <a href="#planos" className="lp-btn lp-btn-primary">
                Ver planos <ArrowRight size={18} aria-hidden="true" />
              </a>
              <Link to="/login" className="lp-btn lp-btn-ghost">Já sou cliente</Link>
            </div>
          </div>
          <div className="lp-plane lp-plane-mid" aria-hidden="true">
            <MockPipeline />
          </div>
          <div className="lp-plane lp-plane-front" aria-hidden="true">
            <div className="lp-chip lp-chip-a"><Target size={15} /> Oportunidade avançou de etapa</div>
            <div className="lp-chip lp-chip-b"><Shield size={15} /> Certidão dentro da validade</div>
            <div className="lp-chip lp-chip-c"><TrendingUp size={15} /> Meta da equipe no painel</div>
          </div>
        </section>

        {/* Faixa de módulos: drift horizontal contido */}
        <section className="lp-strip" aria-label="Módulos do sistema">
          <div className="lp-strip-track" aria-hidden="true">
            {[...MODULES, ...MODULES].map((m, i) => (
              <span key={`${m.id}-${i}`}>{m.name}<i /></span>
            ))}
          </div>
          <p className="lp-sr-only">Módulos: B2B Privado, B2G Governo, Gestão Comercial e Pré-Vendas.</p>
        </section>

        {/* Ato 2 · Substância B2B: split com reveal */}
        <section id="modulos" className="lp-act lp-split" aria-labelledby="lp-b2b-title">
          <div data-reveal className="lp-act-copy">
            <p className="lp-tag"><Building2 size={15} /> B2B Privado</p>
            <h2 id="lp-b2b-title">O pipeline inteiro, visível de relance.</h2>
            <p>
              Cada oportunidade com etapa, responsável, proposta e contrato no mesmo
              fluxo. O time enxerga onde cada negociação está e o que falta para fechar.
            </p>
            <ul className="lp-checks">
              <li><CheckCircle2 size={17} /> Pipeline visual de vendas</li>
              <li><FileSignature size={17} /> Propostas comerciais</li>
              <li><Handshake size={17} /> Contratos e pós-venda</li>
            </ul>
          </div>
          <div data-reveal className="lp-act-visual lp-reveal-right">
            <MockPipeline />
          </div>
        </section>

        {/* Ato 3 · Tensão e virada B2G: kinetic, linhas que se montam */}
        <section className="lp-act lp-b2g" aria-labelledby="lp-b2g-title">
          <div data-reveal className="lp-b2g-copy">
            <p className="lp-tag"><Landmark size={15} /> B2G Governo</p>
            <h2 id="lp-b2g-title">
              <span className="lp-kinetic">Editais chegam.</span>
              <span className="lp-kinetic">Prazos vencem.</span>
              <span className="lp-kinetic lp-kinetic-accent">Você não perde nenhum.</span>
            </h2>
            <p>
              Monitoramento de editais, análise de viabilidade com IA, documentação e
              atas acompanhadas em um módulo feito para quem vende para o governo.
            </p>
          </div>
          <div data-reveal className="lp-act-visual">
            <MockEditais />
          </div>
        </section>

        {/* Ato 4 · Alcance: pan lateral de módulos */}
        <section className="lp-act" aria-labelledby="lp-range-title">
          <div data-reveal className="lp-act-head">
            <h2 id="lp-range-title">Quatro frentes, uma operação só.</h2>
            <p>Arraste para o lado: cada módulo resolve uma parte do seu dia comercial.</p>
          </div>
          <div className="lp-pan" role="list" aria-label="Módulos">
            {MODULES.map((m) => {
              const Icon = m.icon;
              return (
                <article key={m.id} role="listitem" className="lp-module">
                  <span className="lp-module-icon"><Icon size={22} /></span>
                  <p className="lp-module-tag">{m.tagline}</p>
                  <h3>{m.name}</h3>
                  <p>{m.description}</p>
                  <ul>
                    {m.features.map((f) => <li key={f}>{f}</li>)}
                  </ul>
                </article>
              );
            })}
          </div>
        </section>

        {/* Pico: a frase que fica */}
        <section className="lp-peak" aria-labelledby="lp-peak-title">
          <div data-reveal>
            <Users size={28} aria-hidden="true" />
            <h2 id="lp-peak-title">
              É o CRM onde a venda privada e a licitação pública
              <span> moram na mesma casa.</span>
            </h2>
            <p>Pré-vendas dimensiona, gestão acompanha, automações avisam. Ninguém trabalha no escuro.</p>
          </div>
        </section>

        {/* Ato 5 · Escolha: planos com count */}
        <section id="planos" className="lp-act" aria-labelledby="lp-plans-title">
          <div data-reveal className="lp-act-head">
            <h2 id="lp-plans-title">Escolha o plano ideal para o tamanho da sua operação</h2>
            <p>Comece por um módulo ou leve a plataforma completa.</p>
          </div>
          <div className="lp-plans">
            {PLANS.map((plan) => {
              const Icon = plan.icon;
              return (
                <article key={plan.id} data-reveal className={`lp-plan${plan.highlight ? ' lp-plan-highlight' : ''}`}>
                  {plan.highlight && <p className="lp-plan-flag">Mais completo</p>}
                  <span className="lp-module-icon"><Icon size={20} /></span>
                  <h3>{plan.name}</h3>
                  <p className="lp-plan-desc">{plan.description}</p>
                  <p className="lp-price">
                    <PriceCount value={plan.price} label={plan.priceLabel} />
                    <span>/mês</span>
                  </p>
                  <ul>
                    {plan.features.map((f) => (
                      <li key={f}><CheckCircle2 size={16} aria-hidden="true" /> {f}</li>
                    ))}
                  </ul>
                  <Link
                    to={`/checkout?plan=${plan.id}`}
                    className={`lp-btn ${plan.highlight ? 'lp-btn-primary' : 'lp-btn-ghost'}`}
                    aria-label={`Assinar o plano ${plan.name} por ${plan.priceLabel} por mês`}
                  >
                    Assinar {plan.name}
                  </Link>
                </article>
              );
            })}
          </div>
        </section>

        {/* Fechamento: resolve e segura */}
        <section className="lp-close" aria-labelledby="lp-close-title">
          <div data-reveal>
            <h2 id="lp-close-title">Sua operação comercial, inteira, a partir de hoje.</h2>
            <p>Entre com sua conta ou escolha um plano para começar.</p>
            <div className="lp-cta-row lp-cta-center">
              <a href="#planos" className="lp-btn lp-btn-primary">
                Ver planos <ArrowRight size={18} aria-hidden="true" />
              </a>
              <Link to="/login" className="lp-btn lp-btn-ghost">Entrar no sistema</Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <p>Nexos CRM · B2B, B2G, Pré-Vendas e Gestão</p>
        <p className="lp-footer-note">Prévia da nova home em avaliação. A página atual segue em <Link to="/">/</Link>.</p>
      </footer>
    </div>
  );
}

const LP_CSS = `
.lp-root{--lp-p:0;background:var(--crm-bg-base);color:var(--crm-ink);font-family:inherit;overflow-x:clip}
.lp-root a:focus-visible,.lp-root button:focus-visible{outline:3px solid var(--crm-ring);outline-offset:3px;border-radius:8px}
.lp-sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.lp-header{position:sticky;top:0;z-index:30;display:flex;align-items:center;gap:1.5rem;padding:.9rem clamp(1rem,4vw,3rem);background:rgb(var(--crm-surface-2-rgb)/.82);backdrop-filter:blur(16px);border-bottom:1px solid var(--crm-border)}
.lp-brand{display:flex;align-items:center;gap:.6rem;color:var(--crm-ink);text-decoration:none;font-size:1.15rem}
.lp-brand strong{color:var(--crm-accent)}
.lp-brand-mark{display:grid;place-items:center;width:2.3rem;height:2.3rem;border-radius:.7rem;background:linear-gradient(135deg,var(--crm-accent),#0e7490);color:#fff}
.lp-nav{display:flex;gap:1.4rem;margin-left:auto}
.lp-nav a{color:var(--crm-muted);text-decoration:none;font-weight:600}
.lp-nav a:hover{color:var(--crm-ink)}
.lp-btn{display:inline-flex;align-items:center;gap:.5rem;padding:.8rem 1.4rem;border-radius:999px;font-weight:700;text-decoration:none;transition:transform .25s ease,box-shadow .25s ease}
.lp-btn:hover{transform:translateY(-2px)}
.lp-btn-primary{background:var(--crm-accent);color:#fff;box-shadow:0 14px 30px -14px rgb(var(--crm-accent-rgb)/.8)}
.lp-btn-ghost{border:1px solid var(--crm-border);color:var(--crm-ink);background:rgb(var(--crm-surface-rgb)/.6)}
.lp-hero{position:relative;padding:clamp(3.5rem,9vh,6.5rem) clamp(1rem,5vw,4rem) clamp(4rem,10vh,7rem);isolation:isolate}
.lp-plane{position:absolute;inset:0;pointer-events:none}
.lp-plane-bg{z-index:0;transform:translateY(calc(var(--lp-p)*40px))}
.lp-orb{position:absolute;border-radius:50%;filter:blur(60px);opacity:.55}
.lp-orb-a{width:34rem;height:34rem;left:-10rem;top:-12rem;background:rgb(var(--crm-accent-rgb)/.35)}
.lp-orb-b{width:30rem;height:30rem;right:-8rem;top:-6rem;background:rgba(14,116,144,.35)}
.lp-grid{position:absolute;inset:0;background-image:linear-gradient(var(--crm-border) 1px,transparent 1px),linear-gradient(90deg,var(--crm-border) 1px,transparent 1px);background-size:56px 56px;mask-image:radial-gradient(ellipse 80% 70% at 50% 30%,#000 30%,transparent 75%);opacity:.5}
.lp-hero-copy{position:relative;z-index:2;max-width:46rem}
.lp-kicker{letter-spacing:.14em;text-transform:uppercase;font-size:.78rem;font-weight:800;color:var(--crm-accent-ink);margin:0 0 1rem}
.lp-hero h1{font-size:clamp(2.4rem,6.2vw,4.6rem);line-height:1.04;font-weight:900;letter-spacing:-.02em;margin:0}
.lp-hero-line2{display:block;color:var(--crm-accent)}
.lp-lede{font-size:clamp(1.05rem,2vw,1.3rem);color:var(--crm-muted);max-width:36rem;margin:1.4rem 0 2rem;line-height:1.55}
.lp-cta-row{display:flex;flex-wrap:wrap;gap:.9rem}
.lp-cta-center{justify-content:center}
.lp-plane-mid{z-index:1;display:flex;align-items:flex-start;justify-content:flex-end;padding:clamp(2rem,8vh,5rem) clamp(1rem,4vw,3.5rem) 0;transform:translateY(calc(var(--lp-p)*-56px))}
.lp-plane-mid .lp-panel{width:min(34rem,52vw);transform:rotate(-2deg)}
.lp-plane-front{z-index:3;transform:translateY(calc(var(--lp-p)*-110px))}
.lp-chip{position:absolute;display:flex;align-items:center;gap:.45rem;padding:.55rem .9rem;border-radius:999px;background:rgb(var(--crm-surface-rgb)/.92);border:1px solid var(--crm-border);box-shadow:0 16px 34px -18px rgba(2,6,23,.45);font-size:.85rem;font-weight:600}
.lp-chip-a{right:6%;top:16%}
.lp-chip-b{right:30%;bottom:14%}
.lp-chip-c{left:44%;top:8%}
.lp-panel{background:rgb(var(--crm-surface-rgb)/.96);border:1px solid var(--crm-border);border-radius:1.1rem;box-shadow:0 30px 60px -30px rgba(2,6,23,.5);padding:1rem}
.lp-panel-head{display:flex;align-items:center;gap:.4rem;margin-bottom:.9rem}
.lp-dot{width:.6rem;height:.6rem;border-radius:50%;background:var(--crm-border)}
.lp-panel-title{margin-left:.5rem;font-size:.8rem;font-weight:700;color:var(--crm-muted)}
.lp-kanban{display:grid;grid-template-columns:repeat(4,1fr);gap:.6rem}
.lp-col-title{font-size:.72rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--crm-muted);margin:0 0 .5rem}
.lp-card{background:var(--crm-surface-2);border:1px solid var(--crm-border);border-radius:.7rem;padding:.6rem;margin-bottom:.5rem}
.lp-card p{margin:0 0 .5rem;font-size:.8rem;font-weight:600}
.lp-bar{display:block;height:.35rem;border-radius:999px;background:var(--crm-chart-track);overflow:hidden}
.lp-bar i{display:block;height:100%;width:64%;border-radius:inherit;background:linear-gradient(90deg,var(--crm-accent),#0e7490)}
.lp-rows{list-style:none;margin:0;padding:0;display:grid;gap:.55rem}
.lp-rows li{display:flex;align-items:center;gap:.8rem;background:var(--crm-surface-2);border:1px solid var(--crm-border);border-radius:.8rem;padding:.7rem .9rem}
.lp-row-icon{display:grid;place-items:center;width:2.1rem;height:2.1rem;border-radius:.6rem;flex:none}
.lp-row-text{display:grid;flex:1}
.lp-row-text strong{font-size:.92rem}
.lp-row-text small{color:var(--crm-muted)}
.lp-badge{font-size:.7rem;font-weight:800;letter-spacing:.05em;text-transform:uppercase;padding:.25rem .55rem;border-radius:999px}
.lp-tone-ok{background:rgba(5,150,105,.14);color:#047857}
.lp-tone-info{background:rgba(14,116,144,.14);color:var(--crm-accent-ink)}
.lp-tone-warn{background:rgb(var(--crm-accent-rgb)/.16);color:#c2410c}
.lp-strip{border-block:1px solid var(--crm-border);overflow:hidden;padding:1rem 0;background:rgb(var(--crm-surface-rgb)/.55)}
.lp-strip-track{display:flex;gap:3rem;width:max-content;animation:lp-drift 26s linear infinite;font-weight:800;letter-spacing:.08em;text-transform:uppercase;font-size:.85rem;color:var(--crm-muted)}
.lp-strip-track span{display:flex;align-items:center;gap:3rem}
.lp-strip-track i{width:.45rem;height:.45rem;border-radius:50%;background:var(--crm-accent)}
@keyframes lp-drift{to{transform:translateX(-50%)}}
.lp-act{padding:clamp(3.5rem,9vh,6rem) clamp(1rem,5vw,4rem);max-width:80rem;margin:0 auto}
.lp-split{display:grid;grid-template-columns:1fr 1.1fr;gap:clamp(2rem,5vw,4.5rem);align-items:center}
.lp-tag{display:inline-flex;align-items:center;gap:.45rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;font-size:.78rem;color:var(--crm-accent-ink);margin:0 0 1rem}
.lp-act h2,.lp-peak h2,.lp-close h2{font-size:clamp(1.9rem,4.2vw,3.1rem);line-height:1.12;font-weight:900;letter-spacing:-.02em;margin:0 0 1rem}
.lp-act-copy p,.lp-b2g-copy p,.lp-act-head p{color:var(--crm-muted);font-size:1.08rem;line-height:1.6;max-width:34rem}
.lp-checks{list-style:none;padding:0;margin:1.6rem 0 0;display:grid;gap:.7rem;font-weight:600}
.lp-checks li{display:flex;align-items:center;gap:.6rem}
.lp-checks svg{color:var(--crm-accent);flex:none}
.lp-b2g{display:grid;grid-template-columns:1.05fr 1fr;gap:clamp(2rem,5vw,4.5rem);align-items:center}
.lp-kinetic{display:block}
.lp-kinetic-accent{color:var(--crm-accent)}
.lp-act-head{max-width:44rem;margin-bottom:2.2rem}
.lp-pan{display:flex;gap:1.1rem;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:1rem;scrollbar-width:thin}
.lp-module{scroll-snap-align:start;flex:0 0 min(21rem,84vw);background:rgb(var(--crm-surface-rgb)/.9);border:1px solid var(--crm-border);border-radius:1.2rem;padding:1.6rem}
.lp-module-icon{display:inline-grid;place-items:center;width:2.8rem;height:2.8rem;border-radius:.85rem;background:var(--crm-accent-soft);color:#c2410c;margin-bottom:1rem}
.lp-module-tag{margin:0;font-size:.75rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--crm-muted)}
.lp-module h3,.lp-plan h3{margin:.35rem 0 .6rem;font-size:1.35rem;font-weight:800}
.lp-module p{color:var(--crm-muted);line-height:1.55}
.lp-module ul{list-style:none;padding:0;margin:1rem 0 0;display:grid;gap:.45rem;font-weight:600;font-size:.95rem}
.lp-peak{padding:clamp(4.5rem,12vh,8rem) clamp(1rem,5vw,4rem);text-align:center;background:radial-gradient(ellipse 70% 90% at 50% 0%,rgb(var(--crm-accent-rgb)/.16),transparent 65%)}
.lp-peak svg{color:var(--crm-accent)}
.lp-peak h2{max-width:52rem;margin:1.2rem auto 1rem}
.lp-peak h2 span{color:var(--crm-accent)}
.lp-peak p{color:var(--crm-muted);font-size:1.1rem}
.lp-plans{display:grid;grid-template-columns:repeat(auto-fit,minmax(16.5rem,1fr));gap:1.1rem}
.lp-plan{position:relative;background:rgb(var(--crm-surface-rgb)/.92);border:1px solid var(--crm-border);border-radius:1.2rem;padding:1.6rem;display:flex;flex-direction:column}
.lp-plan-highlight{border-color:var(--crm-accent);box-shadow:0 26px 50px -28px rgb(var(--crm-accent-rgb)/.65)}
.lp-plan-flag{position:absolute;top:-.8rem;right:1.2rem;margin:0;background:var(--crm-accent);color:#fff;font-size:.72rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;padding:.3rem .7rem;border-radius:999px}
.lp-plan-desc{color:var(--crm-muted);margin:0;line-height:1.5}
.lp-price{font-size:2.1rem;font-weight:900;margin:1.1rem 0}
.lp-price span{font-size:.95rem;font-weight:600;color:var(--crm-muted)}
.lp-plan ul{list-style:none;padding:0;margin:0 0 1.6rem;display:grid;gap:.55rem;flex:1}
.lp-plan li{display:flex;gap:.55rem;align-items:flex-start;line-height:1.45}
.lp-plan li svg{color:#047857;flex:none;margin-top:.15rem}
.lp-plan .lp-btn{justify-content:center}
.lp-close{padding:clamp(4.5rem,12vh,7.5rem) clamp(1rem,5vw,4rem);text-align:center}
.lp-close p{color:var(--crm-muted);font-size:1.1rem;margin-bottom:2rem}
.lp-footer{border-top:1px solid var(--crm-border);padding:2rem clamp(1rem,5vw,4rem);display:flex;flex-wrap:wrap;gap:.6rem 2rem;justify-content:space-between;color:var(--crm-muted);font-size:.92rem}
.lp-footer a{color:var(--crm-accent-ink);font-weight:700}
[data-reveal]{opacity:0;transform:translateY(26px);transition:opacity .7s ease,transform .7s ease}
[data-reveal].lp-reveal-right{transform:translateX(34px)}
[data-reveal].lp-in{opacity:1;transform:none}
@media (max-width:900px){
  .lp-nav{display:none}
  .lp-hero{padding-top:3rem}
  .lp-plane-mid{position:relative;inset:auto;padding:2.2rem 0 0;justify-content:stretch;transform:none}
  .lp-plane-mid .lp-panel{width:100%;transform:none}
  .lp-plane-front{display:none}
  .lp-kanban{grid-template-columns:repeat(2,1fr)}
  .lp-split,.lp-b2g{grid-template-columns:1fr}
  .lp-act-visual{order:2}
}
@media (prefers-reduced-motion:reduce){
  .lp-strip-track{animation:none}
  .lp-plane-bg,.lp-plane-mid,.lp-plane-front{transform:none}
  [data-reveal]{opacity:1;transform:none;transition:none}
  .lp-btn{transition:none}
  .lp-btn:hover{transform:none}
}
`;
