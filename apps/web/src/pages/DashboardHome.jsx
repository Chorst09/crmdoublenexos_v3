import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Building2,
  Calculator,
  CheckCircle2,
  Crown,
  Landmark,
  Shield,
  Target,
  TrendingUp,
  Users,
  Workflow,
  Zap,
} from 'lucide-react';
import { getDefaultRouteForUser } from '../utils/permissions';

/*
 * Home publica do CRM NEXOS, construida com o metodo Scrollcraft
 * (.claude/skills/scroll-craft) em React/Tailwind, sem a engine da skill.
 *
 * Jornada: reconhecimento (hero em camadas com telas reais do sistema e o
 * funil recortado como plano frontal) -> tour fixado em que a tela do produto
 * troca conforme a rolagem (movimento-assinatura) -> alcance (modulos em pan
 * lateral) -> pico (a frase que fica) -> escolha (planos) -> fechamento.
 * As imagens sao capturas do proprio sistema com dados de demonstracao,
 * guardadas em public/landing.
 */

const IMG = (name) => `/landing/${name}`;

const TOUR = [
  {
    id: 'b2b',
    tag: 'B2B Privado',
    icon: Building2,
    title: 'O funil inteiro, visível de relance.',
    text: 'Leads, oportunidades, propostas e contratos no mesmo fluxo. A equipe enxerga onde cada negociação está, a temperatura do pipeline e o que falta para fechar.',
    points: ['Funil e pipeline por etapa', 'Propostas comerciais', 'Contratos e pós-venda'],
    image: IMG('dashboard-b2b.webp'),
    alt: 'Dashboard Comercial B2B do CRM NEXOS com funil de vendas, termômetro do pipeline e desempenho da equipe',
  },
  {
    id: 'b2g',
    tag: 'B2G Governo',
    icon: Landmark,
    title: ['Editais chegam.', 'Prazos vencem.', 'Você não perde nenhum.'],
    text: 'Monitoramento de editais, análise de viabilidade com IA, documentação e atas acompanhadas em um módulo feito para quem vende para o governo.',
    points: ['Monitoramento de editais', 'Análise de edital com IA', 'Atas de registro de preços'],
    image: IMG('dashboard-b2g.webp'),
    alt: 'Dashboard Estratégico B2G do CRM NEXOS com funil de licitações da análise ao resultado',
  },
  {
    id: 'presales',
    tag: 'Pré-Vendas',
    icon: Calculator,
    title: 'Preço de serviço gerenciado em minutos.',
    text: 'Calculadoras de NOC, SOC e SIEM, Service Desk e Outsourcing de Impressão usam as configurações tributárias da empresa e mostram a composição do preço antes da proposta.',
    points: ['Calculadoras especializadas', 'Solicitações de orçamento', 'Dimensionamento técnico'],
    image: IMG('calculadora-noc.webp'),
    alt: 'Calculadora de NOC, SOC e SIEM do CRM NEXOS com mensalidade sugerida e composição do preço',
  },
  {
    id: 'management',
    tag: 'Gestão Comercial',
    icon: BarChart3,
    title: 'Metas, equipe e resultado no mesmo painel.',
    text: 'Produtos, vendedores, comissões e relatórios em gráficos que a diretoria lê em segundos, sem montar planilha no fim do mês.',
    points: ['Metas e performance', 'Comissões', 'Relatórios avançados'],
    image: IMG('graficos.webp'),
    alt: 'Gráficos de gestão comercial do CRM NEXOS com barras 3D, rosca em perspectiva e série temporal',
  },
];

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

const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function useReveal() {
  const ref = useRef(null);
  useEffect(() => {
    const root = ref.current;
    if (!root) return undefined;
    const items = root.querySelectorAll('[data-reveal]');
    if (prefersReducedMotion() || !('IntersectionObserver' in window)) {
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

/* Hero: publica --lp-p (rolagem 0..1) e --lp-mx/--lp-my (ponteiro -1..1). */
function useHeroDepth() {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return undefined;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const p = Math.min(1, Math.max(0, window.scrollY / Math.max(1, el.offsetHeight)));
        el.style.setProperty('--lp-p', p.toFixed(4));
      });
    };
    const finePointer = window.matchMedia('(pointer: fine)').matches;
    const onMove = (e) => {
      const r = el.getBoundingClientRect();
      const mx = ((e.clientX - r.left) / r.width) * 2 - 1;
      const my = ((e.clientY - r.top) / r.height) * 2 - 1;
      el.style.setProperty('--lp-mx', mx.toFixed(3));
      el.style.setProperty('--lp-my', my.toFixed(3));
    };
    const onLeave = () => {
      el.style.setProperty('--lp-mx', '0');
      el.style.setProperty('--lp-my', '0');
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    if (finePointer) {
      el.addEventListener('pointermove', onMove);
      el.addEventListener('pointerleave', onLeave);
    }
    return () => {
      window.removeEventListener('scroll', onScroll);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
      cancelAnimationFrame(raf);
    };
  }, []);
  return ref;
}

/* Tour fixado: o capitulo ativo segue a rolagem dentro da secao. */
function useTourStep(count) {
  const ref = useRef(null);
  const [step, setStep] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const travel = Math.max(1, r.height - window.innerHeight);
        const p = Math.min(1, Math.max(0, -r.top / travel));
        el.style.setProperty('--lp-tour-p', p.toFixed(4));
        setStep(Math.min(count - 1, Math.floor(p * count)));
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [count]);
  return [ref, step];
}

function PriceCount({ value, label }) {
  const ref = useRef(null);
  const [shown, setShown] = useState(label);
  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return undefined;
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

function BrowserFrame({ children, label, className = '' }) {
  return (
    <div className={`lp-frame ${className}`}>
      <div className="lp-frame-bar" aria-hidden="true">
        <span className="lp-dot" /><span className="lp-dot" /><span className="lp-dot" />
        <span className="lp-frame-url">{label}</span>
      </div>
      <div className="lp-frame-screen">{children}</div>
    </div>
  );
}

function TourTitle({ title, id }) {
  if (Array.isArray(title)) {
    return (
      <h3 id={id} className="lp-tour-title">
        {title.map((line, i) => (
          <span key={line} className={`lp-kinetic${i === title.length - 1 ? ' lp-kinetic-accent' : ''}`}>{line}</span>
        ))}
      </h3>
    );
  }
  return <h3 id={id} className="lp-tour-title">{title}</h3>;
}

export default function DashboardHome() {
  const navigate = useNavigate();
  const pageRef = useReveal();
  const heroRef = useHeroDepth();
  const [tourRef, step] = useTourStep(TOUR.length);

  useEffect(() => {
    try {
      const userRaw = localStorage.getItem('user');
      const token = localStorage.getItem('token');
      // Se ja estiver logado, vai direto para a primeira area permitida.
      if (userRaw && token) navigate(getDefaultRouteForUser(JSON.parse(userRaw)));
    } catch {
      // Ignora erro de parse ou armazenamento privado
    }
  }, [navigate]);

  const goToStep = (i) => {
    const el = tourRef.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const travel = Math.max(1, el.offsetHeight - window.innerHeight);
    window.scrollTo({ top: top + ((i + 0.5) / TOUR.length) * travel, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  };

  return (
    <div ref={pageRef} className="lp-root">
      <style>{LP_CSS}</style>

      <header className="lp-header">
        <Link to="/" className="lp-brand" aria-label="CRM NEXOS, página inicial">
          <span className="lp-brand-mark">CRM</span>
          <span className="lp-brand-text">
            <strong>CRM NEXOS</strong>
            <small>Gestão Comercial Completa</small>
          </span>
        </Link>
        <nav className="lp-nav" aria-label="Seções da página">
          <a href="#tour">Produto</a>
          <a href="#modulos">Módulos</a>
          <a href="#planos">Planos</a>
        </nav>
        <Link to="/login" className="lp-btn lp-btn-ghost lp-btn-sm">Entrar</Link>
      </header>

      <main>
        {/* Ato 1 · Reconhecimento: hero em camadas com telas reais */}
        <section ref={heroRef} className="lp-hero" aria-labelledby="lp-hero-title">
          <div className="lp-plane lp-plane-bg" aria-hidden="true">
            <span className="lp-orb lp-orb-a" />
            <span className="lp-orb lp-orb-b" />
            <span className="lp-grid" />
          </div>

          <div className="lp-hero-copy">
            <p className="lp-kicker">CRM comercial para B2B e B2G</p>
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
              <a href="#tour" className="lp-btn lp-btn-ghost">Ver o sistema por dentro</a>
            </div>
          </div>

          <div className="lp-hero-stage" aria-hidden="true">
            <div className="lp-stage-back">
              <BrowserFrame label="crm nexos · dashboard comercial B2B">
                <img src={IMG('dashboard-b2b.webp')} alt="" width="1500" height="980" fetchPriority="high" />
              </BrowserFrame>
            </div>
            <div className="lp-stage-mid">
              <img className="lp-funnel" src={IMG('funil-b2b-recorte.webp')} alt="" width="646" height="409" />
              <span className="lp-funnel-shadow" />
            </div>
            <div className="lp-stage-front">
              <div className="lp-chip lp-chip-a"><Target size={15} /> Oportunidade avançou de etapa</div>
              <div className="lp-chip lp-chip-b"><Shield size={15} /> Certidão dentro da validade</div>
              <div className="lp-chip lp-chip-c"><TrendingUp size={15} /> Meta da equipe no painel</div>
            </div>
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

        {/* Ato 2 · Movimento-assinatura: a tela do produto troca com a rolagem */}
        <section
          id="tour"
          ref={tourRef}
          className="lp-tour"
          style={{ '--lp-steps': TOUR.length }}
          aria-labelledby="lp-tour-title"
        >
          <div className="lp-tour-sticky">
            <div className="lp-tour-copy">
              <h2 id="lp-tour-title" className="lp-tour-kicker">O sistema por dentro</h2>
              <div className="lp-tour-tabs" role="tablist" aria-label="Módulos do tour">
                {TOUR.map((c, i) => (
                  <button
                    key={c.id}
                    type="button"
                    role="tab"
                    aria-selected={step === i}
                    className={`lp-tour-tab${step === i ? ' is-active' : ''}`}
                    onClick={() => goToStep(i)}
                  >
                    {c.tag}
                  </button>
                ))}
                <span className="lp-tour-rail" aria-hidden="true"><i /></span>
              </div>
              <div className="lp-tour-chapters">
                {TOUR.map((c, i) => {
                  const Icon = c.icon;
                  return (
                    <article
                      key={c.id}
                      className={`lp-tour-chapter${step === i ? ' is-active' : ''}`}
                      aria-labelledby={`lp-tour-${c.id}`}
                    >
                      <p className="lp-tag"><Icon size={15} /> {c.tag}</p>
                      <TourTitle title={c.title} id={`lp-tour-${c.id}`} />
                      <p className="lp-tour-text">{c.text}</p>
                      <ul className="lp-checks">
                        {c.points.map((pt) => (
                          <li key={pt}><CheckCircle2 size={17} aria-hidden="true" /> {pt}</li>
                        ))}
                      </ul>
                      <figure className="lp-tour-shot-mobile">
                        <BrowserFrame label={`crm nexos · ${c.tag.toLowerCase()}`}>
                          <img src={c.image} alt={c.alt} loading="lazy" width="1500" height="980" />
                        </BrowserFrame>
                      </figure>
                    </article>
                  );
                })}
              </div>
            </div>

            <div className="lp-tour-stage">
              <BrowserFrame label={`crm nexos · ${TOUR[step].tag.toLowerCase()}`} className="lp-tour-frame">
                {TOUR.map((c, i) => (
                  <img
                    key={c.id}
                    src={c.image}
                    alt={step === i ? c.alt : ''}
                    aria-hidden={step !== i}
                    loading="lazy"
                    width="1500"
                    height="980"
                    className={`lp-tour-img${step === i ? ' is-active' : ''}${i < step ? ' is-past' : ''}`}
                  />
                ))}
              </BrowserFrame>
              {step === 1 && (
                <img className="lp-tour-funnel" src={IMG('funil-b2g-recorte.webp')} alt="" aria-hidden="true" width="658" height="506" />
              )}
            </div>
          </div>
        </section>

        {/* Ato 3 · Alcance: pan lateral de módulos */}
        <section id="modulos" className="lp-act" aria-labelledby="lp-range-title">
          <div data-reveal className="lp-act-head">
            <h2 id="lp-range-title">Quatro frentes, uma operação só.</h2>
            <p>Deslize para o lado: cada módulo resolve uma parte do seu dia comercial.</p>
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

        {/* Ato 4 · Escolha: planos com count */}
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
        <p>© {new Date().getFullYear()} CRM NEXOS · B2B, B2G, Pré-Vendas e Gestão</p>
        <p>Telas do sistema com dados de demonstração.</p>
      </footer>
    </div>
  );
}

const LP_CSS = `
.lp-root{--lp-p:0;--lp-mx:0;--lp-my:0;background:var(--crm-bg-base);color:var(--crm-ink);font-family:inherit;overflow-x:clip}
.lp-root a:focus-visible,.lp-root button:focus-visible{outline:3px solid var(--crm-ring);outline-offset:3px;border-radius:8px}
.lp-sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.lp-header{position:sticky;top:0;z-index:30;display:flex;align-items:center;gap:1.5rem;padding:.9rem clamp(1rem,4vw,3rem);background:rgb(var(--crm-surface-2-rgb)/.82);backdrop-filter:blur(16px);border-bottom:1px solid var(--crm-border)}
.lp-brand{display:flex;align-items:center;gap:.6rem;color:var(--crm-ink);text-decoration:none;font-size:1.15rem}
.lp-nav{display:flex;gap:1.4rem;margin-left:auto}
.lp-nav a{color:var(--crm-muted);text-decoration:none;font-weight:600}
.lp-nav a:hover{color:var(--crm-ink)}
.lp-btn{display:inline-flex;align-items:center;gap:.5rem;padding:.8rem 1.4rem;border-radius:999px;font-weight:700;text-decoration:none;transition:transform .25s ease,box-shadow .25s ease}
.lp-btn:hover{transform:translateY(-2px)}
.lp-btn-primary{background:var(--crm-accent);color:#fff;box-shadow:0 14px 30px -14px rgb(var(--crm-accent-rgb)/.8)}
.lp-btn-ghost{border:1px solid var(--crm-border);color:var(--crm-ink);background:rgb(var(--crm-surface-rgb)/.6)}
.lp-plane{position:absolute;inset:0;pointer-events:none}
.lp-plane-bg{z-index:0;transform:translateY(calc(var(--lp-p)*40px))}
.lp-orb{position:absolute;border-radius:50%;filter:blur(60px);opacity:.55}
.lp-orb-a{width:34rem;height:34rem;left:-10rem;top:-12rem;background:rgb(var(--crm-accent-rgb)/.35)}
.lp-orb-b{width:30rem;height:30rem;right:-8rem;top:-6rem;background:rgba(14,116,144,.35)}
.lp-grid{position:absolute;inset:0;background-image:linear-gradient(var(--crm-border) 1px,transparent 1px),linear-gradient(90deg,var(--crm-border) 1px,transparent 1px);background-size:56px 56px;mask-image:radial-gradient(ellipse 80% 70% at 50% 30%,#000 30%,transparent 75%);opacity:.5}
.lp-kicker{letter-spacing:.14em;text-transform:uppercase;font-size:.78rem;font-weight:800;color:var(--crm-accent-ink);margin:0 0 1rem}
.lp-hero h1{font-size:clamp(2.4rem,6.2vw,4.6rem);line-height:1.04;font-weight:900;letter-spacing:-.02em;margin:0}
.lp-hero-line2{display:block;color:var(--crm-accent)}
.lp-lede{font-size:clamp(1.05rem,2vw,1.3rem);color:var(--crm-muted);max-width:36rem;margin:1.4rem 0 2rem;line-height:1.55}
.lp-cta-row{display:flex;flex-wrap:wrap;gap:.9rem}
.lp-cta-center{justify-content:center}
.lp-chip{position:absolute;display:flex;align-items:center;gap:.45rem;padding:.55rem .9rem;border-radius:999px;background:rgb(var(--crm-surface-rgb)/.92);border:1px solid var(--crm-border);box-shadow:0 16px 34px -18px rgba(2,6,23,.45);font-size:.85rem;font-weight:600}
.lp-panel{background:rgb(var(--crm-surface-rgb)/.96);border:1px solid var(--crm-border);border-radius:1.1rem;box-shadow:0 30px 60px -30px rgba(2,6,23,.5);padding:1rem}
.lp-panel-head{display:flex;align-items:center;gap:.4rem;margin-bottom:.9rem}
.lp-dot{width:.6rem;height:.6rem;border-radius:50%;background:var(--crm-border)}
.lp-panel-title{margin-left:.5rem;font-size:.8rem;font-weight:700;color:var(--crm-muted)}
.lp-strip{border-block:1px solid var(--crm-border);overflow:hidden;padding:1rem 0;background:rgb(var(--crm-surface-rgb)/.55)}
.lp-strip-track{display:flex;gap:3rem;width:max-content;animation:lp-drift 26s linear infinite;font-weight:800;letter-spacing:.08em;text-transform:uppercase;font-size:.85rem;color:var(--crm-muted)}
.lp-strip-track span{display:flex;align-items:center;gap:3rem}
.lp-strip-track i{width:.45rem;height:.45rem;border-radius:50%;background:var(--crm-accent)}
@keyframes lp-drift{to{transform:translateX(-50%)}}
.lp-act{padding:clamp(3.5rem,9vh,6rem) clamp(1rem,5vw,4rem);max-width:80rem;margin:0 auto}
.lp-tag{display:inline-flex;align-items:center;gap:.45rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;font-size:.78rem;color:var(--crm-accent-ink);margin:0 0 1rem}
.lp-act h2,.lp-peak h2,.lp-close h2{font-size:clamp(1.9rem,4.2vw,3.1rem);line-height:1.12;font-weight:900;letter-spacing:-.02em;margin:0 0 1rem}
.lp-checks{list-style:none;padding:0;margin:1.6rem 0 0;display:grid;gap:.7rem;font-weight:600}
.lp-checks li{display:flex;align-items:center;gap:.6rem}
.lp-checks svg{color:var(--crm-accent);flex:none}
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
.lp-brand-mark{display:grid;place-items:center;width:2.6rem;height:2.6rem;border-radius:.8rem;border:1px solid var(--crm-border);background:rgb(var(--crm-surface-rgb)/.9);font-weight:900;font-size:.78rem;letter-spacing:-.02em}
.lp-brand-text{display:grid;line-height:1.15}
.lp-brand-text strong{font-size:1.05rem;font-weight:900}
.lp-brand-text small{font-size:.75rem;color:var(--crm-muted)}
.lp-btn-sm{padding:.6rem 1.1rem}
.lp-hero{position:relative;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:clamp(1.5rem,4vw,3.5rem);align-items:center;padding:clamp(3rem,8vh,5.5rem) clamp(1rem,5vw,4rem) clamp(4rem,10vh,6.5rem);isolation:isolate;min-height:calc(100svh - 4.6rem);max-width:96rem;margin:0 auto}
.lp-hero-copy{position:relative;z-index:4;max-width:40rem}
.lp-hero-stage{position:relative;z-index:1;aspect-ratio:1500/1120;perspective:1600px}
.lp-stage-back,.lp-stage-mid,.lp-stage-front{position:absolute;inset:0;transition:transform .35s cubic-bezier(.2,.7,.2,1)}
.lp-stage-back{transform:translate3d(calc(var(--lp-mx)*-10px),calc(var(--lp-my)*-8px + var(--lp-p)*30px),0) rotateY(-12deg) rotateX(5deg);transform-origin:70% 50%}
.lp-stage-back .lp-frame{width:100%}
.lp-stage-mid{z-index:2;transform:translate3d(calc(var(--lp-mx)*18px),calc(var(--lp-my)*14px + var(--lp-p)*-60px),0)}
.lp-funnel{position:absolute;left:-9%;bottom:-2%;width:56%;height:auto;filter:drop-shadow(0 28px 26px rgba(2,6,23,.45))}
.lp-funnel-shadow{position:absolute;left:3%;bottom:-6%;width:32%;height:5%;border-radius:50%;background:radial-gradient(closest-side,rgba(2,6,23,.38),transparent);filter:blur(4px)}
.lp-stage-front{z-index:3;pointer-events:none;transform:translate3d(calc(var(--lp-mx)*30px),calc(var(--lp-my)*22px + var(--lp-p)*-110px),0)}
.lp-chip-a{right:-2%;top:6%}
.lp-chip-b{right:4%;bottom:10%}
.lp-chip-c{left:30%;top:-6%}
.lp-frame{background:#0b1322;border:1px solid rgba(148,163,184,.22);border-radius:1rem;overflow:hidden;box-shadow:0 1px 0 rgba(255,255,255,.08) inset,0 40px 80px -40px rgba(2,6,23,.65),0 18px 36px -24px rgba(2,6,23,.45)}
.dark .lp-frame{border-color:rgba(125,238,255,.2);box-shadow:0 0 0 1px rgba(125,238,255,.05),0 40px 90px -40px rgba(34,211,238,.35),0 18px 36px -24px rgba(0,0,0,.6)}
.lp-frame-bar{display:flex;align-items:center;gap:.38rem;padding:.55rem .8rem;background:#111b2e;border-bottom:1px solid rgba(148,163,184,.16)}
.lp-frame-bar .lp-dot{background:rgba(148,163,184,.35)}
.lp-frame-url{margin-left:.6rem;font-size:.72rem;font-weight:600;color:#8f9caf;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lp-frame-screen{position:relative;line-height:0}
.lp-frame-screen img{display:block;width:100%;height:auto}
.lp-tour{position:relative;height:calc(var(--lp-steps)*85vh + 15vh);border-top:1px solid var(--crm-border)}
.lp-tour-sticky{position:sticky;top:4.6rem;height:calc(100vh - 4.6rem);display:grid;grid-template-columns:minmax(0,.85fr) minmax(0,1.25fr);gap:clamp(1.5rem,4vw,3.5rem);align-items:center;padding:0 clamp(1rem,5vw,4rem);max-width:96rem;margin:0 auto}
.lp-tour-kicker{font-size:.78rem!important;letter-spacing:.14em;text-transform:uppercase;font-weight:800!important;color:var(--crm-muted);margin:0 0 1rem!important}
.lp-tour-tabs{position:relative;display:flex;flex-wrap:wrap;gap:.4rem;margin-bottom:1.8rem;padding-bottom:.8rem}
.lp-tour-tab{border:1px solid var(--crm-border);background:rgb(var(--crm-surface-rgb)/.6);color:var(--crm-muted);font-weight:700;font-size:.82rem;padding:.4rem .85rem;border-radius:999px;cursor:pointer;transition:color .25s,background .25s,border-color .25s}
.lp-tour-tab:hover{color:var(--crm-ink)}
.lp-tour-tab.is-active{color:#fff;background:var(--crm-accent);border-color:var(--crm-accent)}
.lp-tour-rail{position:absolute;left:0;right:0;bottom:0;height:2px;background:var(--crm-border);border-radius:2px;overflow:hidden}
.lp-tour-rail i{display:block;height:100%;width:calc(var(--lp-tour-p,0)*100%);background:linear-gradient(90deg,var(--crm-accent),#0e7490)}
.lp-tour-chapters{display:grid}
.lp-tour-chapter{grid-area:1/1;opacity:0;transform:translateY(18px);transition:opacity .45s ease,transform .45s ease;pointer-events:none}
.lp-tour-chapter.is-active{opacity:1;transform:none;pointer-events:auto}
.lp-tour-title{font-size:clamp(1.9rem,3.6vw,2.9rem);line-height:1.1;font-weight:900;letter-spacing:-.02em;margin:0 0 1rem}
.lp-tour-text{color:var(--crm-muted);font-size:1.08rem;line-height:1.6;max-width:34rem;margin:0}
.lp-tour-chapter.is-active .lp-kinetic{animation:lp-line .6s both}
.lp-tour-chapter.is-active .lp-kinetic:nth-child(2){animation-delay:.12s}
.lp-tour-chapter.is-active .lp-kinetic:nth-child(3){animation-delay:.24s}
@keyframes lp-line{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.lp-tour-shot-mobile{display:none;margin:1.6rem 0 0}
.lp-tour-stage{position:relative}
.lp-tour-frame .lp-frame-screen{aspect-ratio:1500/980;overflow:hidden}
.lp-tour-img{position:absolute;inset:0;width:100%;height:100%!important;object-fit:cover;object-position:top left;opacity:0;transform:scale(1.06) translateY(2%);transition:opacity .6s ease,transform .9s cubic-bezier(.2,.7,.2,1)}
.lp-tour-img.is-past{transform:scale(.97) translateY(-2%)}
.lp-tour-img.is-active{opacity:1;transform:none}
.lp-tour-funnel{position:absolute;left:-7%;bottom:-9%;width:38%;height:auto;filter:drop-shadow(0 24px 22px rgba(2,6,23,.5));animation:lp-pop .7s cubic-bezier(.2,.7,.2,1) both}
@keyframes lp-pop{from{opacity:0;transform:translateY(30px) scale(.92)}to{opacity:1;transform:none}}
@media (max-width:1100px){
  .lp-chip-a{right:0}
  .lp-chip-c{display:none}
}
@media (max-width:900px){
  .lp-nav{display:none}
  .lp-hero{grid-template-columns:1fr;min-height:0;padding-top:2.6rem}
  .lp-hero-stage{margin:0 0 0 6%;aspect-ratio:1500/1080}
  .lp-stage-back{transform:none}
  .lp-stage-mid,.lp-stage-front{transform:none}
  .lp-funnel{left:-10%;width:50%}
  .lp-stage-front{display:none}
  .lp-tour{height:auto}
  .lp-tour-sticky{position:static;height:auto;grid-template-columns:1fr;padding:3.5rem clamp(1rem,5vw,4rem)}
  .lp-tour-tabs,.lp-tour-stage{display:none}
  .lp-tour-chapters{gap:3.5rem}
  .lp-tour-chapter{grid-area:auto;opacity:1;transform:none;pointer-events:auto}
  .lp-tour-shot-mobile{display:block}
}
@media (prefers-reduced-motion:reduce){
  .lp-strip-track{animation:none}
  .lp-plane-bg,.lp-stage-back,.lp-stage-mid,.lp-stage-front{transform:none;transition:none}
  .lp-stage-back{transform:rotateY(-12deg) rotateX(5deg)}
  [data-reveal]{opacity:1;transform:none;transition:none}
  .lp-btn,.lp-tour-chapter,.lp-tour-img{transition:none}
  .lp-btn:hover{transform:none}
  .lp-tour-chapter.is-active .lp-kinetic,.lp-tour-funnel{animation:none}
}
`;
