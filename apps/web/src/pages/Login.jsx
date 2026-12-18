import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { API_BASE_URL, API_ENDPOINTS, getHeaders } from '../config/api';
import {
  ArrowRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  FileText,
  Filter,
  Lock,
  Mail,
  Monitor,
  Moon,
  Sun,
  Trophy,
  UserPlus,
} from 'lucide-react';
import { useTheme } from '../theme/ThemeProvider';
import { getDefaultRouteForUser } from '../utils/permissions';

/*
 * Login do CRM NEXOS construido com o metodo Scrollcraft
 * (.claude/skills/scroll-craft), em React, sem a engine da skill.
 * Briefing e roteiro: scrollcraft/builds/login/BRIEF.md
 *
 * O formulario fica sempre a mao (doca fixa a direita no desktop, logo
 * depois do hero no celular). Quem quiser rolar atravessa cinco atos:
 *   1. hero em camadas (foto, painel holografico, cards flutuantes, nevoa)
 *   2. revelacao por mascara circular (visao executiva)
 *   3. pipeline fixado: um negocio atravessa o funil conforme a rolagem
 *      (movimento-assinatura) ate virar "Ganho"
 *   4. galeria em pan lateral guiada pela rolagem vertical
 *   5. fechamento: a rede azul se aproxima e o negocio ganho e entregue ao
 *      formulario, que acende.
 * Fotos: Unsplash (licenca Unsplash), otimizadas em public/login.
 */

const resolvePublicUrl = (maybeRelativeUrl) => {
  if (!maybeRelativeUrl) return null;
  if (/^https?:\/\//i.test(maybeRelativeUrl)) return maybeRelativeUrl;

  if (/^https?:\/\//i.test(API_BASE_URL)) {
    const base = API_BASE_URL.replace(/\/api\/?$/i, '');
    return `${base}${maybeRelativeUrl}`;
  }

  return maybeRelativeUrl;
};

const FORM_MODE = {
  LOGIN: 'login',
  FORGOT: 'forgot'
};

const IMG = (name) => `/login/${name}`;

const STAGES = [
  {
    name: 'Prospecção',
    title: 'Todo lead entra pelo mesmo lugar.',
    text: 'Importação, cadastro ou integração: a oportunidade já nasce ligada à empresa e ao vendedor.',
    cards: ['Prefeitura Municipal', 'Rede de Clínicas'],
  },
  {
    name: 'Qualificação',
    title: 'Qualificar é decidir rápido.',
    text: 'Histórico, atividades e próximo passo no próprio card. Nada de caçar planilha.',
    cards: ['Escola Técnica', 'Cooperativa Agro'],
  },
  {
    name: 'Proposta',
    title: 'A proposta sai do próprio CRM.',
    text: 'Calculadoras de precificação e templates montam a proposta com o padrão da casa.',
    cards: ['Distribuidora Sul'],
  },
  {
    name: 'Fechado',
    title: 'Fechou. Todo mundo vê.',
    text: 'O ganho segue direto para metas, comissões e pós-venda.',
    cards: ['Hospital Regional'],
  },
];

const GALLERY = [
  { img: 'empresas.webp', tag: 'Empresas', title: 'Cada conta com a sua história', text: 'Contatos, contratos e oportunidades da empresa numa só ficha.' },
  { img: 'atividades.webp', tag: 'Atividades', title: 'A agenda que puxa o follow-up', text: 'Reuniões, ligações e tarefas lembradas antes de esfriar.' },
  { img: 'propostas.webp', tag: 'Propostas', title: 'Do cálculo ao PDF', text: 'Precificação, aprovação e envio sem sair da oportunidade.' },
  { img: 'metas.webp', tag: 'Metas', title: 'O time inteiro na mesma régua', text: 'Metas, performance e comissões por vendedor.' },
  { img: 'b2g.webp', tag: 'B2G', title: 'Editais no mesmo funil', text: 'Busca e análise de editais lado a lado com o B2B.' },
];

const clamp01 = (n) => Math.min(1, Math.max(0, n));
const ease = (t) => t * t * (3 - 2 * t);

/* Converte o progresso do ato do pipeline (0..1) em posicao continua 0..3,
   com pausas em cada etapa para o leitor absorver a legenda. */
const pipeStage = (p) => {
  const t = clamp01(p) * 3.6;
  if (t >= 3) return 3;
  const base = Math.floor(t);
  return base + ease(clamp01((t - base - 0.3) / 0.55));
};

function useScrollcraft(rootRef, onStage) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = window.matchMedia('(pointer: fine)');
    const acts = Array.from(root.querySelectorAll('[data-act]'));
    const hero = root.querySelector('[data-act="hero"]');
    const pipe = root.querySelector('[data-act="pipe"]');
    const board = pipe?.querySelector('.lg-board');
    const traveler = pipe?.querySelector('.lg-traveler');
    const slots = pipe ? Array.from(pipe.querySelectorAll('.lg-slot')) : [];
    const pan = root.querySelector('[data-act="pan"]');
    const track = pan?.querySelector('.lg-track');
    let raf = 0;
    let lastStage = -1;

    const placeTraveler = (s) => {
      if (!traveler || !slots.length) return;
      const i = Math.floor(s);
      const f = s - i;
      const a = slots[i];
      const b = slots[Math.min(slots.length - 1, i + 1)];
      const x = a.offsetLeft + (b.offsetLeft - a.offsetLeft) * f;
      const y = a.offsetTop + (b.offsetTop - a.offsetTop) * f - Math.sin(Math.PI * f) * 28;
      traveler.style.width = `${a.offsetWidth}px`;
      traveler.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${Math.sin(Math.PI * f) * -4}deg)`;
      traveler.classList.toggle('is-moving', f > 0.02 && f < 0.98);
    };

    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      const still = reduce.matches;
      acts.forEach((el) => {
        const r = el.getBoundingClientRect();
        const travel = r.height > vh + 1 ? r.height - vh : Math.max(1, r.height);
        const p = still ? Number(el.dataset.still ?? 1) : clamp01(-r.top / travel);
        el.style.setProperty('--p', p.toFixed(4));
        el.classList.toggle('is-on', r.top < vh * 0.7 && r.bottom > vh * 0.3);
        if (el === pipe) {
          const s = still ? 3 : pipeStage(p);
          placeTraveler(s);
          const stage = Math.round(s);
          if (stage !== lastStage) {
            lastStage = stage;
            onStage(stage);
          }
        }
        if (el.dataset.act === 'close') {
          root.classList.toggle('lg-handoff', still || p > 0.55);
        }
      });
      const max = Math.max(1, document.documentElement.scrollHeight - vh);
      root.style.setProperty('--page', clamp01(window.scrollY / max).toFixed(4));
    };

    const measure = () => {
      if (track && pan) {
        const dist = Math.max(0, track.scrollWidth - track.parentElement.clientWidth);
        pan.style.setProperty('--pan-dist', `${dist}px`);
      }
      update();
    };

    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    const onMove = (e) => {
      if (reduce.matches || !finePointer.matches || !hero) return;
      const r = hero.getBoundingClientRect();
      hero.style.setProperty('--mx', (((e.clientX - r.left) / r.width) * 2 - 1).toFixed(3));
      hero.style.setProperty('--my', (((e.clientY - r.top) / r.height) * 2 - 1).toFixed(3));
    };
    const onLeave = () => {
      hero?.style.setProperty('--mx', '0');
      hero?.style.setProperty('--my', '0');
    };

    measure();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measure);
    reduce.addEventListener?.('change', measure);
    hero?.addEventListener('pointermove', onMove);
    hero?.addEventListener('pointerleave', onLeave);
    const imgs = Array.from(root.querySelectorAll('img'));
    imgs.forEach((img) => img.addEventListener('load', measure, { once: true }));
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measure);
      reduce.removeEventListener?.('change', measure);
      hero?.removeEventListener('pointermove', onMove);
      hero?.removeEventListener('pointerleave', onLeave);
      imgs.forEach((img) => img.removeEventListener('load', measure));
      if (raf) cancelAnimationFrame(raf);
    };
  }, [rootRef, onStage]);
}

const Words = ({ text, base = 0 }) =>
  text.split(' ').map((w, i) => (
    <span key={`${w}-${i}`}>
      <span className="lg-w" style={{ '--i': base + i }}>{w}</span>{' '}
    </span>
  ));

const Login = () => {
  const [mode, setMode] = useState(FORM_MODE.LOGIN);
  const [loginData, setLoginData] = useState({ email: '', password: '' });
  const [forgotData, setForgotData] = useState({
    email: '',
    newPassword: '',
    confirmPassword: '',
    recoveryCode: ''
  });
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', message: '' });
  const [branding, setBranding] = useState({ appName: 'CRM NEXOS', logoUrl: null });
  const [stage, setStage] = useState(0);
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, resolvedTheme, toggleTheme } = useTheme();
  const rootRef = useRef(null);
  const emailRef = useRef(null);
  const dockRef = useRef(null);

  useScrollcraft(rootRef, setStage);

  useEffect(() => {
    if (location.state?.message) {
      setFeedback({ type: 'success', message: location.state.message });
    }
  }, [location.state]);

  useEffect(() => {
    const loadBranding = async () => {
      try {
        const res = await fetch(API_ENDPOINTS.settings);
        if (!res.ok) {
          // Se falhar, usa valores padrão
          return;
        }
        const data = await res.json();
        setBranding({
          appName: data?.appName || 'CRM NEXOS',
          logoUrl: data?.logoUrl || null
        });
      } catch (error) {
        // Silenciosamente usa valores padrão se houver erro
        console.log('Usando branding padrão');
      }
    };
    loadBranding();
  }, []);

  const setModeWithCleanup = (nextMode) => {
    setMode(nextMode);
    setFeedback({ type: '', message: '' });
  };

  const handleLoginChange = (e) => {
    setLoginData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
  };

  const handleForgotChange = (e) => {
    setForgotData((prev) => ({
      ...prev,
      [e.target.name]: e.target.value
    }));
  };

  const goToForm = () => {
    setModeWithCleanup(FORM_MODE.LOGIN);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    dockRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    setTimeout(() => emailRef.current?.focus({ preventScroll: true }), reduce ? 0 : 450);
  };

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setFeedback({ type: '', message: '' });

    try {
      const response = await fetch(API_ENDPOINTS.auth.login, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          email: String(loginData.email || '').trim(),
          password: String(loginData.password || '').trim()
        })
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        localStorage.setItem('token', data.token);
        localStorage.setItem('user', JSON.stringify(data.user));
        // Pequeno delay para permitir que extensões de navegador
        // (gerenciadores de senha, etc.) concluam operações assíncronas
        // antes da navegação.
        await new Promise((r) => setTimeout(r, 150));
        return navigate(getDefaultRouteForUser(data.user));
      } else {
        const errorMsg = data.error === 'Credenciais inválidas'
          ? 'Email ou senha inválidos. Para o usuário Master, utilize Admin@2026.'
          : (data.error || 'Erro ao fazer login');
        setFeedback({ type: 'error', message: errorMsg });
      }
    } catch (error) {
      console.error('Erro no login:', error);
      setFeedback({ type: 'error', message: 'Erro de conexão. Tente novamente.' });
    } finally {
      setLoading(false);
    }
  };

  const handleForgotSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setFeedback({ type: '', message: '' });

    try {
      const response = await fetch(API_ENDPOINTS.auth.forgotPassword, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify(forgotData)
      });

      const data = await response.json().catch(() => ({}));

      if (response.ok) {
        setFeedback({ type: 'success', message: 'Senha redefinida. Faça login com a nova senha.' });
        setLoginData((prev) => ({ ...prev, email: forgotData.email }));
        setMode(FORM_MODE.LOGIN);
      } else {
        setFeedback({ type: 'error', message: data.error || 'Não foi possível redefinir a senha' });
      }
    } catch (error) {
      console.error('Erro ao recuperar senha:', error);
      setFeedback({ type: 'error', message: 'Erro de conexão. Tente novamente.' });
    } finally {
      setLoading(false);
    }
  };

  const modeTitle = mode === FORM_MODE.FORGOT ? 'Recuperar senha' : 'Entrar';
  const modeSubtitle =
    mode === FORM_MODE.FORGOT
      ? 'Defina uma nova senha com código de recuperação.'
      : 'Acesse sua conta para continuar.';
  const logo = resolvePublicUrl(branding.logoUrl);

  return (
    <div className="lg-root" ref={rootRef}>
      <style>{LG_CSS}</style>

      <header className="lg-brand">
        <div className="lg-brand-mark">
          {logo ? <img src={logo} alt="" /> : <span>CRM</span>}
        </div>
        <div className="lg-brand-text">
          <strong>{branding.appName}</strong>
          <small>Conexões inteligentes para resultados extraordinários.</small>
        </div>
      </header>

      <main>
        {/* Ato 1: hero em camadas */}
        <section className="lg-act lg-hero" data-act="hero" data-still="0" aria-labelledby="lg-hero-title">
          <div className="lg-stick">
            <div className="lg-plane lg-hero-photo" aria-hidden="true">
              <img src={IMG('hero.webp')} alt="" fetchpriority="high" />
            </div>
            <div className="lg-plane lg-hero-grade" aria-hidden="true" />
            <div className="lg-plane lg-hero-glow" aria-hidden="true">
              <i className="lg-orb lg-orb-a" />
              <i className="lg-orb lg-orb-b" />
            </div>

            <div className="lg-story-col lg-hero-copy">
              <h1 id="lg-hero-title">
                <span className="lg-hero-l1">Cada negociação,</span>
                <span className="lg-hero-l2">no lugar certo.</span>
              </h1>
              <p className="lg-lede">
                Funil, propostas, metas e pós-venda no mesmo CRM. Entre e continue de onde parou.
              </p>
              <p className="lg-hero-beat" aria-hidden="true">
                Do primeiro contato ao contrato assinado.
              </p>
            </div>

            <div className="lg-plane lg-holo" aria-hidden="true">
              <div className="lg-holo-frame">
                <div className="lg-holo-bar"><i /><i /><i /><span>Dashboard B2B</span></div>
                <img src={'/landing/dashboard-b2b.webp'} alt="" />
                <div className="lg-holo-sheen" />
              </div>
            </div>

            <div className="lg-plane lg-chips" aria-hidden="true">
              <div className="lg-chip lg-chip-a"><UserPlus size={16} /> Nova oportunidade <b>Prefeitura Municipal</b></div>
              <div className="lg-chip lg-chip-b"><FileText size={16} /> Proposta enviada</div>
              <div className="lg-chip lg-chip-c"><CalendarClock size={16} /> Reunião de kickoff hoje</div>
              <div className="lg-chip lg-chip-d"><Filter size={18} /></div>
            </div>
            <div className="lg-plane lg-haze" aria-hidden="true" />
          </div>
        </section>

        {/* Formulario: doca fixa no desktop, logo apos o hero no celular */}
        <aside className="lg-dock" id="acesso" aria-label="Acesso ao sistema">
          <div className="lg-dock-progress" aria-hidden="true"><i /></div>
          <div className="lg-card" ref={dockRef}>
            <div className="lg-card-head">
              <div>
                <h2>{modeTitle}</h2>
                <p>{modeSubtitle}</p>
              </div>
              <button
                type="button"
                onClick={toggleTheme}
                className="crm-btn crm-btn-secondary h-10 px-3"
                title={`Tema: ${theme} (ativo: ${resolvedTheme})`}
                aria-label="Alternar tema"
              >
                {theme === 'system' ? (
                  <Monitor className="h-4 w-4" />
                ) : resolvedTheme === 'dark' ? (
                  <Moon className="h-4 w-4" />
                ) : (
                  <Sun className="h-4 w-4" />
                )}
              </button>
            </div>

            <div className="lg-tabs" role="tablist" aria-label="Modo do formulário">
              <button
                type="button"
                role="tab"
                aria-selected={mode === FORM_MODE.LOGIN}
                onClick={() => setModeWithCleanup(FORM_MODE.LOGIN)}
                className={mode === FORM_MODE.LOGIN ? 'is-active' : ''}
              >
                Entrar
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === FORM_MODE.FORGOT}
                onClick={() => setModeWithCleanup(FORM_MODE.FORGOT)}
                className={mode === FORM_MODE.FORGOT ? 'is-active' : ''}
              >
                Esqueci
              </button>
            </div>

            {feedback.message && (
              <div
                role={feedback.type === 'error' ? 'alert' : 'status'}
                className={`lg-feedback ${feedback.type === 'success' ? 'is-ok' : 'is-error'}`}
              >
                {feedback.message}
              </div>
            )}

            {mode === FORM_MODE.LOGIN && (
              <form className="lg-form" onSubmit={handleLoginSubmit}>
                <div>
                  <label htmlFor="login-email">Email</label>
                  <div className="lg-field">
                    <Mail className="lg-field-icon" />
                    <input
                      ref={emailRef}
                      id="login-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      placeholder="seuemail@empresa.com"
                      className="crm-input pl-10"
                      value={loginData.email}
                      onChange={handleLoginChange}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="login-password">Senha</label>
                  <div className="lg-field">
                    <Lock className="lg-field-icon" />
                    <input
                      id="login-password"
                      name="password"
                      type="password"
                      autoComplete="current-password"
                      required
                      placeholder="Sua senha"
                      className="crm-input pl-10"
                      value={loginData.password}
                      onChange={handleLoginChange}
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="crm-btn crm-btn-primary lg-submit disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {loading ? 'Entrando...' : 'Entrar'}
                </button>
              </form>
            )}

            {mode === FORM_MODE.FORGOT && (
              <form className="lg-form" onSubmit={handleForgotSubmit}>
                <div>
                  <label htmlFor="forgot-email">Email</label>
                  <div className="lg-field">
                    <Mail className="lg-field-icon" />
                    <input
                      id="forgot-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      required
                      placeholder="seuemail@empresa.com"
                      className="crm-input pl-10"
                      value={forgotData.email}
                      onChange={handleForgotChange}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="forgot-new-password">Nova senha</label>
                  <div className="lg-field">
                    <Lock className="lg-field-icon" />
                    <input
                      id="forgot-new-password"
                      name="newPassword"
                      type="password"
                      autoComplete="new-password"
                      minLength={6}
                      required
                      placeholder="Mínimo de 6 caracteres"
                      className="crm-input pl-10"
                      value={forgotData.newPassword}
                      onChange={handleForgotChange}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="forgot-confirm-password">Confirmar nova senha</label>
                  <div className="lg-field">
                    <Lock className="lg-field-icon" />
                    <input
                      id="forgot-confirm-password"
                      name="confirmPassword"
                      type="password"
                      autoComplete="new-password"
                      minLength={6}
                      required
                      placeholder="Repita a nova senha"
                      className="crm-input pl-10"
                      value={forgotData.confirmPassword}
                      onChange={handleForgotChange}
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="forgot-recovery-code">Código de recuperação</label>
                  <input
                    id="forgot-recovery-code"
                    name="recoveryCode"
                    type="password"
                    required
                    placeholder="Informe o código do administrador"
                    className="crm-input"
                    value={forgotData.recoveryCode}
                    onChange={handleForgotChange}
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="crm-btn crm-btn-primary lg-submit disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {loading ? 'Redefinindo...' : 'Redefinir senha'}
                </button>
              </form>
            )}

            {mode === FORM_MODE.LOGIN && (
              <div className="lg-quick">
                <div className="lg-quick-label">Acesso Rápido (Demonstração):</div>
                <div className="lg-quick-grid">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginData({ email: 'admin@crm.com', password: 'admin123' });
                      setFeedback({ type: '', message: '' });
                    }}
                  >
                    👑 Master (admin@crm.com)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setLoginData({ email: 'chorstconsult@gmail.com', password: 'Admin@2026' });
                      setFeedback({ type: '', message: '' });
                    }}
                  >
                    👑 Master (chorstconsult)
                  </button>
                </div>
              </div>
            )}

            <div className="lg-card-foot">
              {mode === FORM_MODE.LOGIN ? (
                <button type="button" onClick={() => setModeWithCleanup(FORM_MODE.FORGOT)}>
                  Esqueci minha senha
                </button>
              ) : (
                <button type="button" onClick={() => setModeWithCleanup(FORM_MODE.LOGIN)}>
                  Voltar para login
                </button>
              )}
            </div>

            <div className="lg-delivery" aria-hidden="true">
              <Trophy size={14} /> Link dedicado · Grupo Horizonte · <b>Ganho</b>
            </div>
          </div>
          <p className="lg-tip">Dica: se estiver em modo privado, o armazenamento local pode ser limitado.</p>
        </aside>

        {/* Ato 2: revelacao por mascara */}
        <section className="lg-act lg-reveal" data-act="reveal" aria-labelledby="lg-reveal-title">
          <div className="lg-stick">
            <div className="lg-plane lg-reveal-photo" aria-hidden="true">
              <img src={IMG('analytics.webp')} alt="" loading="lazy" />
            </div>
            <div className="lg-plane lg-reveal-scrim" aria-hidden="true" />
            <div className="lg-story-col lg-reveal-copy">
              <p className="lg-eyebrow"><BarChart3 size={16} /> Visão executiva</p>
              <h2 id="lg-reveal-title"><Words text="Os números da operação antes da reunião começar." /></h2>
              <p>Dashboards B2B e B2G, funil por etapa e metas por vendedor, atualizados a cada movimentação do time.</p>
            </div>
            <div className="lg-plane lg-reveal-funnel" aria-hidden="true">
              <img src={'/landing/funil-b2b-recorte.webp'} alt="" loading="lazy" />
            </div>
          </div>
        </section>

        {/* Ato 3: pipeline fixado (movimento-assinatura) */}
        <section className={`lg-act lg-pipe stage-${stage}`} data-act="pipe" data-still="1" aria-labelledby="lg-pipe-title">
          <div className="lg-stick">
            <div className="lg-plane lg-pipe-photo" aria-hidden="true">
              <img className="lg-pipe-team" src={IMG('time.webp')} alt="" loading="lazy" />
              <img className="lg-pipe-won" src={IMG('ganho.webp')} alt="" loading="lazy" />
            </div>
            <div className="lg-plane lg-pipe-scrim" aria-hidden="true" />
            <div className="lg-story-col lg-pipe-inner">
              <h2 id="lg-pipe-title" className="lg-sr-only">Como um negócio atravessa o funil</h2>
              <div className="lg-captions">
                {STAGES.map((s, i) => (
                  <div key={s.name} className={`lg-caption ${stage === i ? 'is-active' : ''}`} aria-hidden={stage !== i}>
                    <p className="lg-caption-step">{s.name}</p>
                    <h3><Words text={s.title} /></h3>
                    <p>{s.text}</p>
                  </div>
                ))}
              </div>
              <div className="lg-board" aria-hidden="true">
                {STAGES.map((s, i) => (
                  <div key={s.name} className={`lg-col ${stage === i ? 'is-target' : ''}`}>
                    <div className="lg-col-head"><span>{s.name}</span><i>{s.cards.length + (stage === i ? 1 : 0)}</i></div>
                    <div className="lg-slot" />
                    {s.cards.map((c, j) => (
                      <div key={c} className={`lg-deal ${j > 0 ? 'lg-deal-extra' : ''}`}>
                        <b>{c}</b><span>Responsável: equipe B2B</span>
                      </div>
                    ))}
                  </div>
                ))}
                <div className={`lg-traveler ${stage === 3 ? 'is-won' : ''}`}>
                  <b>Link dedicado</b>
                  <span>{stage === 3 ? <><CheckCircle2 size={13} /> Ganho</> : 'Grupo Horizonte'}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Ato 4: galeria em pan lateral */}
        <section className="lg-act lg-pan" data-act="pan" aria-labelledby="lg-pan-title">
          <div className="lg-stick">
            <div className="lg-story-col lg-pan-head">
              <h2 id="lg-pan-title">Tudo que o comercial toca, num lugar só.</h2>
            </div>
            <div className="lg-pan-view">
              <ul className="lg-track">
                {GALLERY.map((g, i) => (
                  <li key={g.tag} className="lg-shot" style={{ '--i': i }}>
                    <img src={IMG(g.img)} alt="" loading="lazy" />
                    <div className="lg-shot-copy">
                      <p className="lg-shot-tag">{g.tag}</p>
                      <h3>{g.title}</h3>
                      <p>{g.text}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* Ato 5: fechamento e entrega ao formulario */}
        <section className="lg-act lg-close" data-act="close" aria-labelledby="lg-close-title">
          <div className="lg-stick">
            <div className="lg-plane lg-close-photo" aria-hidden="true">
              <img src={IMG('rede.webp')} alt="" loading="lazy" />
            </div>
            <div className="lg-plane lg-close-scrim" aria-hidden="true" />
            <div className="lg-story-col lg-close-copy">
              <h2 id="lg-close-title">Tudo pronto.<br />Falta você.</h2>
              <p>Seu funil está esperando do outro lado.</p>
              <button type="button" className="lg-cta" onClick={goToForm}>
                Entrar agora <ArrowRight size={18} />
              </button>
            </div>
            <div className="lg-plane lg-handoff-card" aria-hidden="true">
              <div><Trophy size={14} /> Link dedicado · Grupo Horizonte · <b>Ganho</b></div>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

const LG_CSS = `
.lg-root{--dock:clamp(23rem,31vw,29rem);--gut:clamp(1.25rem,4.5vw,4.5rem);--canvas:#060a14;--ink:#f3f6fb;--ink-soft:#b4c0d3;--orange:#ff7a00;--teal:#22d3ee;--p:0;--mx:0;--my:0;--page:0;position:relative;background:var(--canvas);color:var(--ink);overflow-x:clip;font-family:'Space Grotesk','Segoe UI',sans-serif}
.lg-root h1,.lg-root h2,.lg-root h3{font-family:'Fraunces','Space Grotesk',serif;text-wrap:balance;margin:0}
.lg-root p{text-wrap:pretty}
.lg-root :focus-visible{outline:3px solid var(--orange);outline-offset:3px}
.lg-sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}

/* marca */
.lg-brand{position:absolute;z-index:20;top:clamp(1rem,4vh,2.4rem);left:var(--gut);display:flex;align-items:center;gap:.9rem}
.lg-brand-mark{display:grid;place-items:center;width:3.1rem;height:3.1rem;border-radius:1rem;background:rgba(10,15,28,.62);border:1px solid rgba(255,255,255,.14);backdrop-filter:blur(14px);font-weight:800;font-size:.9rem;overflow:hidden}
.lg-brand-mark img{width:2.1rem;height:2.1rem;object-fit:contain}
.lg-brand-text{display:grid;line-height:1.2}
.lg-brand-text strong{font-family:'Fraunces',serif;font-size:1.45rem;letter-spacing:-.01em}
.lg-brand-text small{color:var(--ink-soft);font-size:.82rem}

/* atos */
.lg-act{position:relative;height:calc(var(--len,200) * 1svh)}
.lg-stick{position:sticky;top:0;height:100svh;overflow:hidden;isolation:isolate}
.lg-plane{position:absolute;inset:0;pointer-events:none}
.lg-plane img{width:100%;height:100%;object-fit:cover;display:block}
.lg-story-col{position:relative;z-index:3;margin-right:var(--dock);padding-inline:var(--gut)}

/* ato 1: hero em camadas */
.lg-hero{--len:175}
.lg-hero-photo{z-index:0;transform:translate3d(calc(var(--mx)*-10px),calc(var(--my)*-8px + var(--p)*-50px),0) scale(calc(1.16 - var(--p)*.1));transition:transform .5s cubic-bezier(.2,.7,.2,1)}
.lg-hero-photo img{object-position:60% 55%;filter:brightness(.62) saturate(.92) contrast(1.05)}
.lg-hero-grade{z-index:1;background:linear-gradient(100deg,rgba(6,10,20,.94) 0%,rgba(6,10,20,.78) 30%,rgba(6,10,20,.2) 58%,rgba(6,10,20,.55) 78%,rgba(6,10,20,.9) 100%),radial-gradient(ellipse 60% 60% at 10% 0%,rgba(255,122,0,.28),transparent 70%),radial-gradient(ellipse 50% 60% at 70% 100%,rgba(34,211,238,.2),transparent 70%)}
.lg-hero-glow{z-index:1;transform:translate3d(0,calc(var(--p)*-90px),0)}
.lg-orb{position:absolute;border-radius:50%;filter:blur(70px);opacity:.5}
.lg-orb-a{width:30rem;height:30rem;left:-8rem;top:-10rem;background:rgba(255,122,0,.42)}
.lg-orb-b{width:26rem;height:26rem;left:42%;bottom:-12rem;background:rgba(34,211,238,.32)}
.lg-hero-copy{display:flex;flex-direction:column;justify-content:center;height:100%;padding-bottom:22svh;max-width:calc(44rem + 2 * var(--gut))}
.lg-hero h1{font-size:clamp(2.6rem,5.4vw,5rem);line-height:1.02;letter-spacing:-.025em;transform:translate3d(0,calc(var(--p)*-70px),0) scale(calc(1 - var(--p)*.08));transform-origin:0 50%;opacity:calc(1 - var(--p)*1.3)}
.lg-hero h1 span{display:block}
.lg-hero-l2{color:var(--orange)}
.lg-lede{margin:1.4rem 0 0;max-width:31rem;font-size:clamp(1.02rem,1.4vw,1.2rem);line-height:1.6;color:#d3dbe8;opacity:calc(1 - var(--p)*1.8)}
.lg-hero-beat{position:absolute;left:var(--gut);bottom:18%;margin:0;font-family:'Fraunces',serif;font-size:clamp(1.8rem,3.4vw,3rem);line-height:1.1;max-width:30rem;opacity:clamp(0,calc((var(--p) - .45)*3),1);transform:translate3d(0,calc((1 - var(--p))*60px),0)}
.lg-holo{z-index:2;right:var(--dock);left:auto;width:calc((100vw - var(--dock)) * .47);top:auto;bottom:3svh;height:auto;margin-right:calc(var(--gut) * .5);perspective:1400px;transform:translate3d(calc(var(--mx)*16px),calc(var(--my)*12px + var(--p)*-26svh),0);transition:transform .45s cubic-bezier(.2,.7,.2,1)}
.lg-holo-frame{position:relative;border-radius:1rem;padding:.55rem;background:linear-gradient(160deg,rgba(34,211,238,.22),rgba(15,23,42,.55));border:1px solid rgba(125,231,255,.45);box-shadow:0 40px 80px -30px rgba(0,0,0,.8),0 0 0 1px rgba(34,211,238,.12),0 24px 60px -20px rgba(34,211,238,.35);backdrop-filter:blur(8px);transform:rotateY(calc(-18deg + var(--p)*14deg)) rotateX(calc(9deg - var(--p)*7deg));transform-origin:30% 60%;opacity:.95}
.lg-holo-frame img{width:100%;height:auto;border-radius:.55rem;display:block;opacity:.9}
.lg-holo-bar{display:flex;align-items:center;gap:.35rem;padding:.25rem .4rem .55rem;font-size:.72rem;font-weight:600;color:#bff4ff}
.lg-holo-bar i{width:.5rem;height:.5rem;border-radius:50%;background:rgba(191,244,255,.45)}
.lg-holo-bar span{margin-left:.4rem}
.lg-holo-sheen{position:absolute;inset:0;border-radius:1rem;background:linear-gradient(115deg,transparent 30%,rgba(255,255,255,.14) 45%,transparent 60%);background-size:250% 100%;background-position:calc(100% - var(--p)*100%) 0}
.lg-chips{z-index:4}
.lg-chip{position:absolute;display:flex;align-items:center;gap:.5rem;padding:.6rem .95rem;border-radius:.9rem;background:rgba(9,14,28,.72);border:1px solid rgba(125,231,255,.3);backdrop-filter:blur(12px);color:#e8f6ff;font-size:.85rem;box-shadow:0 18px 36px -18px rgba(0,0,0,.8);white-space:nowrap}
.lg-chip svg{color:var(--teal);flex:none}
.lg-chip b{color:#fff;font-weight:700}
.lg-chip-a{right:calc(var(--dock) + 36%);bottom:32svh;transform:translate3d(calc(var(--mx)*26px),calc(var(--my)*20px + var(--p)*-44svh),0)}
.lg-chip-b{right:calc(var(--dock) + 2%);bottom:40svh;transform:translate3d(calc(var(--mx)*34px),calc(var(--my)*26px + var(--p)*-58svh),0)}
.lg-chip-b svg{color:var(--orange)}
.lg-chip-c{right:calc(var(--dock) + 41%);bottom:7svh;transform:translate3d(calc(var(--mx)*40px),calc(var(--my)*30px + var(--p)*-70svh),0)}
.lg-chip-d{right:calc(var(--dock) + 2%);bottom:4svh;width:4.4rem;height:4.4rem;justify-content:center;border-radius:50%;filter:blur(1.5px);transform:translate3d(calc(var(--mx)*60px),calc(var(--my)*44px + var(--p)*-95svh),0) scale(1.3)}
.lg-haze{z-index:5;top:auto;height:26svh;background:linear-gradient(to top,var(--canvas),transparent)}

/* doca do formulario */
.lg-dock{position:fixed;z-index:30;top:0;right:0;bottom:0;width:var(--dock);display:flex;flex-direction:column;justify-content:center;padding:1.5rem clamp(1.1rem,2vw,2rem);background:linear-gradient(90deg,rgba(6,10,20,0),rgba(6,10,20,.5) 18%,rgba(6,10,20,.78));overflow-y:auto}
.lg-dock-progress{position:absolute;left:0;top:12svh;bottom:12svh;width:2px;background:rgba(255,255,255,.1);border-radius:2px}
.lg-dock-progress i{position:absolute;inset:0;transform-origin:top;transform:scaleY(var(--page));background:linear-gradient(var(--orange),var(--teal));border-radius:2px}
.lg-card{position:relative;background:rgb(var(--crm-surface-rgb) / .9);color:var(--crm-ink);border:1px solid var(--crm-border);border-radius:1.5rem;padding:1.6rem;box-shadow:0 40px 80px -36px rgba(0,0,0,.9);backdrop-filter:blur(18px);transition:box-shadow .6s ease,border-color .6s ease}
.lg-card-head{display:flex;align-items:flex-start;justify-content:space-between;gap:1rem;margin-bottom:1.2rem}
.lg-card-head h2{font-size:2rem;line-height:1.1;color:var(--crm-ink)}
.lg-card-head p{margin:.3rem 0 0;font-size:.9rem;color:var(--crm-muted)}
.lg-tabs{display:grid;grid-template-columns:1fr 1fr;gap:.25rem;padding:.25rem;border:1px solid var(--crm-border);border-radius:.85rem;margin-bottom:1.1rem}
.lg-tabs button{border-radius:.6rem;padding:.5rem;font-size:.8rem;font-weight:700;color:var(--crm-muted);transition:background-color .2s ease,color .2s ease}
.lg-tabs button.is-active{background:var(--crm-accent);color:#fff}
.lg-feedback{margin-bottom:1rem;border-radius:1rem;padding:.75rem 1rem;font-size:.88rem}
.lg-feedback.is-ok{border:1px solid rgba(16,185,129,.35);background:rgba(16,185,129,.12)}
.lg-feedback.is-error{border:1px solid rgba(239,68,68,.35);background:rgba(239,68,68,.12)}
.lg-form{display:grid;gap:1rem}
.lg-form label{display:block;margin-bottom:.45rem;font-size:.88rem;font-weight:700;color:var(--crm-ink)}
.lg-field{position:relative}
.lg-field-icon{position:absolute;left:.8rem;top:50%;transform:translateY(-50%);width:1rem;height:1rem;color:var(--crm-muted);pointer-events:none}
.lg-submit{width:100%;min-height:3rem;font-size:1rem}
.lg-quick{margin-top:1.1rem;padding-top:1rem;border-top:1px solid var(--crm-border)}
.lg-quick-label{font-size:.75rem;font-weight:600;color:var(--crm-muted);margin-bottom:.5rem}
.lg-quick-grid{display:grid;grid-template-columns:1fr 1fr;gap:.5rem}
.lg-quick-grid button{border:1px solid var(--crm-border);background:rgb(var(--crm-surface-rgb) / .6);border-radius:.6rem;padding:.45rem .4rem;font-size:.72rem;font-weight:600;color:var(--crm-ink);transition:background-color .2s ease,color .2s ease}
.lg-quick-grid button:hover{background:var(--crm-accent);color:#fff}
.lg-card-foot{margin-top:1rem;display:flex;justify-content:flex-end;font-size:.8rem}
.lg-card-foot button{color:var(--crm-accent);font-weight:600}
.lg-card-foot button:hover{text-decoration:underline}
.lg-tip{margin:.9rem .3rem 0;font-size:.75rem;color:var(--ink-soft)}
.lg-delivery{position:absolute;left:1.2rem;top:-1rem;display:flex;align-items:center;gap:.35rem;padding:.35rem .7rem;border-radius:999px;background:#059669;color:#fff;font-size:.72rem;opacity:0;transform:translate3d(-40px,6px,0) scale(.9);transition:opacity .5s ease,transform .6s cubic-bezier(.2,.9,.25,1.2)}
.lg-handoff .lg-card{border-color:rgba(255,122,0,.7);box-shadow:0 0 0 4px rgba(255,122,0,.18),0 40px 80px -36px rgba(0,0,0,.9)}
.lg-handoff .lg-delivery{opacity:1;transform:none}

/* ato 2: revelacao */
.lg-reveal{--len:230}
.lg-reveal-photo{z-index:0;clip-path:circle(calc(6% + var(--p)*110%) at 64% 52%);transform:scale(calc(1.25 - var(--p)*.25))}
.lg-reveal-photo img{object-position:60% 40%;filter:brightness(.55) saturate(1.1)}
.lg-reveal-scrim{z-index:1;background:linear-gradient(90deg,rgba(6,10,20,.96) 0%,rgba(6,10,20,.82) 34%,rgba(6,10,20,.1) 62%,rgba(6,10,20,.72) 100%)}
.lg-reveal-copy{display:flex;flex-direction:column;justify-content:center;height:100%;max-width:calc(36rem + 2 * var(--gut))}
.lg-reveal-copy h2{font-size:clamp(2rem,3.8vw,3.4rem);line-height:1.08;letter-spacing:-.02em}
.lg-reveal-copy > p:last-child{margin:1.2rem 0 0;max-width:30rem;color:#cfd8e6;line-height:1.6;font-size:1.05rem;opacity:clamp(0,calc((var(--p) - .35)*4),1);transform:translate3d(0,calc((1 - clamp(0,calc((var(--p) - .35)*4),1))*20px),0)}
.lg-eyebrow{display:inline-flex;align-items:center;gap:.45rem;margin:0 0 1rem;color:var(--teal);font-weight:700;letter-spacing:.12em;text-transform:uppercase;font-size:.78rem}
.lg-w{display:inline-block;opacity:0;transform:translate3d(0,.5em,0);transition:opacity .5s ease calc(var(--i)*55ms),transform .6s cubic-bezier(.2,.8,.2,1) calc(var(--i)*55ms)}
.lg-reveal.is-on .lg-w,.lg-caption.is-active .lg-w{opacity:1;transform:none}
.lg-reveal-funnel{z-index:2;left:auto;right:calc(var(--dock) + 3%);top:auto;bottom:8svh;width:min(26vw,24rem);height:auto;opacity:clamp(0,calc((var(--p) - .45)*3),1);transform:translate3d(0,calc((1 - var(--p))*40svh),0) rotate(calc((1 - var(--p))*-8deg))}
.lg-reveal-funnel img{height:auto;filter:drop-shadow(0 30px 40px rgba(0,0,0,.6));border-radius:1rem}

/* ato 3: pipeline */
.lg-pipe{--len:340}
.lg-pipe-photo img{position:absolute;inset:0;transition:opacity 1s ease,transform 1.2s ease}
.lg-pipe-team{filter:brightness(.42) saturate(.8);transform:scale(calc(1.08 - var(--p)*.06))}
.lg-pipe-won{opacity:0;filter:brightness(.5) saturate(1);transform:scale(1.1)}
.lg-pipe.stage-3 .lg-pipe-won{opacity:1;transform:scale(1.02)}
.lg-pipe.stage-3 .lg-pipe-team{opacity:0}
.lg-pipe-scrim{z-index:1;background:linear-gradient(180deg,rgba(6,10,20,.85),rgba(6,10,20,.55) 40%,rgba(6,10,20,.9)),radial-gradient(ellipse 70% 60% at 40% 80%,rgba(34,211,238,.18),transparent 70%)}
.lg-pipe-inner{display:grid;grid-template-rows:auto 1fr;gap:2rem;height:100%;padding-top:clamp(5rem,14svh,8rem);padding-bottom:6svh}
.lg-captions{display:grid;min-height:9.5rem}
.lg-caption{grid-area:1/1;max-width:36rem;opacity:0;transition:opacity .4s ease}
.lg-caption.is-active{opacity:1}
.lg-caption-step{margin:0 0 .6rem;color:var(--orange);font-weight:700;letter-spacing:.12em;text-transform:uppercase;font-size:.78rem}
.lg-caption h3{font-size:clamp(1.8rem,3.2vw,2.8rem);line-height:1.08;letter-spacing:-.02em}
.lg-caption > p:last-child{margin:.8rem 0 0;color:#cfd8e6;line-height:1.55;max-width:32rem}
.lg-board{position:relative;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:clamp(.6rem,1.2vw,1rem);align-content:start}
.lg-col{border-radius:1rem;padding:.75rem;background:rgba(10,16,30,.6);border:1px solid rgba(125,231,255,.16);backdrop-filter:blur(10px);display:grid;gap:.55rem;align-content:start;transition:border-color .4s ease,background-color .4s ease}
.lg-col.is-target{border-color:rgba(255,122,0,.6);background:rgba(30,18,10,.55)}
.lg-col-head{display:flex;justify-content:space-between;align-items:center;font-size:.8rem;font-weight:700;color:#e6eef9;padding:0 .2rem .2rem}
.lg-col-head i{font-style:normal;font-size:.72rem;min-width:1.4rem;text-align:center;padding:.1rem .4rem;border-radius:999px;background:rgba(255,255,255,.1)}
.lg-slot{height:4.1rem;border-radius:.75rem;border:1px dashed rgba(255,255,255,.14)}
.lg-deal{display:grid;gap:.2rem;padding:.7rem .8rem;border-radius:.75rem;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.08);font-size:.78rem;color:#c3cede}
.lg-deal b{color:#f1f5fb;font-size:.84rem}
.lg-traveler{position:absolute;left:0;top:0;z-index:2;height:4.1rem;display:grid;align-content:center;gap:.2rem;padding:.7rem .8rem;border-radius:.75rem;background:linear-gradient(135deg,#ff8a1f,#ff6a00);color:#1a0d02;box-shadow:0 18px 40px -14px rgba(255,122,0,.75);font-size:.78rem;will-change:transform;transition:background .5s ease,box-shadow .5s ease}
.lg-traveler b{font-size:.86rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.lg-traveler span{display:flex;align-items:center;gap:.3rem;font-weight:600}
.lg-traveler.is-moving{box-shadow:0 30px 50px -16px rgba(255,122,0,.85)}
.lg-traveler.is-won{background:linear-gradient(135deg,#34d399,#059669);color:#022c1c;box-shadow:0 18px 40px -14px rgba(16,185,129,.8)}

/* ato 4: pan */
.lg-pan{--len:330}
.lg-pan .lg-stick{display:grid;grid-template-rows:auto 1fr;align-content:center;gap:2rem;background:radial-gradient(ellipse 60% 50% at 30% 20%,rgba(255,122,0,.12),transparent 70%),var(--canvas)}
.lg-pan-head{padding-top:clamp(4rem,10svh,6rem)}
.lg-pan-head h2{font-size:clamp(2rem,3.6vw,3.2rem);line-height:1.08;letter-spacing:-.02em;max-width:34rem}
.lg-pan-view{position:relative;z-index:2;margin-right:var(--dock);overflow:hidden;min-height:0}
.lg-track{display:flex;gap:1.25rem;margin:0;padding:0 var(--gut);list-style:none;width:max-content;transform:translate3d(calc(var(--p) * var(--pan-dist,0px) * -1),0,0);will-change:transform}
.lg-shot{position:relative;flex:none;width:clamp(17rem,30vw,25rem);height:min(56svh,32rem);border-radius:1.3rem;overflow:hidden;background:#0c1222;transform:translate3d(0,calc(sin((var(--p) * 3 + var(--i)) * 1rad) * 14px),0)}
.lg-shot img{position:absolute;inset:0;width:125%;max-width:none;height:100%;object-fit:cover;transform:translate3d(calc(var(--p) * -18% + var(--i) * 2%),0,0);filter:brightness(.78)}
.lg-shot::after{content:'';position:absolute;inset:0;background:linear-gradient(to top,rgba(6,10,20,.95) 8%,rgba(6,10,20,.25) 55%,transparent)}
.lg-shot-copy{position:absolute;z-index:1;left:0;right:0;bottom:0;padding:1.3rem}
.lg-shot-tag{margin:0 0 .4rem;color:var(--teal);font-weight:700;letter-spacing:.12em;text-transform:uppercase;font-size:.72rem}
.lg-shot h3{font-size:1.45rem;line-height:1.15}
.lg-shot-copy > p:last-child{margin:.5rem 0 0;color:#cfd8e6;font-size:.92rem;line-height:1.5}

/* ato 5: fechamento */
.lg-close{--len:170}
.lg-close-photo{transform:scale(calc(1.45 - var(--p)*.45));transform-origin:65% 50%}
.lg-close-photo img{filter:brightness(calc(.5 + var(--p)*.35)) saturate(1.2)}
.lg-close-scrim{z-index:1;background:linear-gradient(90deg,rgba(6,10,20,.92) 0%,rgba(6,10,20,.6) 40%,rgba(6,10,20,.2) 70%,rgba(6,10,20,.6))}
.lg-close-copy{display:flex;flex-direction:column;justify-content:center;align-items:flex-start;height:100%}
.lg-close-copy h2{font-size:clamp(2.6rem,5.6vw,5.2rem);line-height:1;letter-spacing:-.03em;opacity:clamp(0,calc(var(--p)*2.2),1);transform:translate3d(0,calc((1 - clamp(0,calc(var(--p)*2.2),1))*40px),0)}
.lg-close-copy p{margin:1.2rem 0 2rem;font-size:1.15rem;color:#cfd8e6;opacity:clamp(0,calc((var(--p) - .2)*3),1)}
.lg-cta{display:inline-flex;align-items:center;gap:.6rem;padding:.95rem 1.6rem;border-radius:999px;background:var(--orange);color:#140a02;font-weight:700;font-size:1rem;box-shadow:0 16px 36px -14px rgba(255,122,0,.8);transition:transform .25s ease,box-shadow .25s ease}
.lg-cta:hover{transform:translateY(-2px);box-shadow:0 22px 44px -14px rgba(255,122,0,.9)}
.lg-handoff-card{z-index:4;display:flex;align-items:center;justify-content:flex-end;right:var(--dock)}
.lg-handoff-card div{display:flex;align-items:center;gap:.4rem;padding:.6rem 1rem;border-radius:.8rem;background:linear-gradient(135deg,#34d399,#059669);color:#022c1c;font-size:.85rem;box-shadow:0 18px 40px -14px rgba(16,185,129,.8);opacity:clamp(0,min(calc((var(--p) - .2)*4),calc((.75 - var(--p))*4)),1);transform:translate3d(calc((var(--p) - .5) * 60vw),calc(sin(var(--p) * 3.1416rad) * -60px),0)}

/* celular e tablet: o formulario vem logo depois do hero */
@media (max-width:1023px){
  .lg-root{--dock:0px}
  .lg-hero{height:auto}
  .lg-hero .lg-stick{position:relative;height:clamp(30rem,72svh,40rem)}
  .lg-hero-copy{justify-content:flex-start;padding-top:clamp(6.5rem,15svh,8rem)}
  .lg-hero h1{font-size:clamp(2.3rem,9.5vw,3.4rem);opacity:1}
  .lg-lede{opacity:1;font-size:1rem}
  .lg-hero-beat{display:none}
  .lg-holo{width:min(70vw,26rem);right:-8vw;bottom:5rem;margin:0}
  .lg-chip-a,.lg-chip-c{display:none}
  .lg-chip-b{right:auto;left:var(--gut);bottom:6rem}
  .lg-chip-d{right:auto;left:auto;right:6vw;top:5.5rem;bottom:auto;width:3.4rem;height:3.4rem}
  .lg-haze{height:9rem}
  .lg-hero-grade{background:linear-gradient(180deg,rgba(6,10,20,.92) 0%,rgba(6,10,20,.7) 45%,rgba(6,10,20,.35) 70%,rgba(6,10,20,.85) 100%),radial-gradient(ellipse 80% 50% at 0% 0%,rgba(255,122,0,.28),transparent 70%)}
  .lg-dock{position:relative;inset:auto;width:auto;max-width:34rem;margin:-4.5rem auto 0;padding:0 var(--gut) 3rem;background:none;overflow:visible}
  .lg-dock-progress,.lg-handoff-card{display:none}
  .lg-reveal{--len:170}
  .lg-reveal-copy{justify-content:flex-start;padding-top:12svh}
  .lg-reveal-scrim{background:linear-gradient(180deg,rgba(6,10,20,.95) 0%,rgba(6,10,20,.7) 45%,rgba(6,10,20,.25) 75%,rgba(6,10,20,.8))}
  .lg-reveal-funnel{width:62vw;right:4vw}
  .lg-pipe{--len:300}
  .lg-pipe-inner{padding-top:9svh;gap:1.2rem}
  .lg-captions{min-height:11rem}
  .lg-board{grid-template-columns:1fr 1fr}
  .lg-deal-extra{display:none}
  .lg-pan{--len:auto;height:auto}
  .lg-pan .lg-stick{position:relative;height:auto;padding-bottom:4rem}
  .lg-pan-view{overflow-x:auto;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;scrollbar-width:none}
  .lg-track{transform:none}
  .lg-shot{scroll-snap-align:center;width:78vw;height:26rem;transform:none}
  .lg-shot img{width:100%;transform:none}
  .lg-close{--len:130}
}
@media (max-width:420px){
  .lg-brand-text small{display:none}
  .lg-caption h3{font-size:1.65rem}
  .lg-col{padding:.55rem}
  .lg-quick-grid{grid-template-columns:1fr}
}

/* movimento reduzido: tudo visivel, sem trechos fixados */
@media (prefers-reduced-motion:reduce){
  .lg-act{height:auto}
  .lg-stick{position:relative;height:auto;min-height:100svh}
  .lg-hero-photo,.lg-holo,.lg-chip,.lg-hero-glow,.lg-close-photo,.lg-reveal-photo,.lg-reveal-funnel,.lg-track,.lg-shot,.lg-shot img,.lg-handoff-card div{transform:none !important;transition:none !important}
  .lg-hero-beat{display:none}
  .lg-hero h1,.lg-lede{transform:none;opacity:1}
  .lg-hero-copy,.lg-reveal-copy,.lg-close-copy{min-height:100svh}
  .lg-pipe-inner{min-height:100svh}
  .lg-reveal-photo{clip-path:none}
  .lg-w{opacity:1;transform:none;transition:none}
  .lg-caption{grid-area:auto;opacity:1;margin-bottom:1.2rem}
  .lg-captions{min-height:0}
  .lg-pan-view{overflow-x:auto}
  .lg-handoff-card{display:none}
  .lg-traveler,.lg-delivery,.lg-card{transition:none}
}
`;

export default Login;
