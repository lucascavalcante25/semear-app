import { ReactNode, Suspense, createContext, useContext, useEffect, useMemo, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { useAutenticacao } from "@/contexts/AuthContext";
import { createPortal } from "react-dom";
import { BannerTesteGratis } from "@/components/comercial/BannerTesteGratis";
import { BotaoFlutuanteSuporte } from "@/components/suporte/BotaoFlutuanteSuporte";
import { useIgrejaConfiguracao } from "@/contexts/IgrejaContext";
import { ProvedorSidebarLayout, useSidebarLayout } from "@/contexts/SidebarLayoutContext";
import { useTituloDocumento } from "@/hooks/use-titulo-documento";
import { Cabecalho } from "./Header";
import { NavegacaoInferior } from "./BottomNav";
import { BarraLateral } from "./Sidebar";
import { useEhMobile } from "@/hooks/use-mobile";
import { ModalInformativoLogin } from "@/components/informativo/ModalInformativoLogin";
import { ModalAvisoEscalaLogin } from "@/components/escalas/ModalAvisoEscalaLogin";
import { ModalCompletarCadastro } from "@/components/perfil/ModalCompletarCadastro";
import { cn } from "@/lib/utils";

type Largura = "padrao" | "ampla";

interface LayoutAppProps {
  children: ReactNode;
  /** `ampla` usa quase toda a área útil (ex.: grade de grupos em Louvores). */
  largura?: Largura;
}

/**
 * Presente quando a página está dentro do layout persistente (rotas da igreja).
 * Aí o menu, o topo e os modais ficam montados entre as páginas e só o conteúdo troca.
 */
const ContextoLayoutPersistente = createContext<{ definirLargura: (l: Largura) => void } | null>(null);

function LayoutAppInterno({ children, largura = "padrao" }: LayoutAppProps) {
  const isMobile = useEhMobile();
  const { aberta: sidebarAberta } = useSidebarLayout();
  const { nomeExibicao } = useIgrejaConfiguracao();
  useTituloDocumento({ igreja: nomeExibicao, area: "produto" });

  const navegacaoFixa =
    typeof document !== "undefined"
      ? createPortal(
          <>
            <Cabecalho />
            {isMobile && <NavegacaoInferior />}
          </>,
          document.body,
        )
      : null;

  const mostrarSidebarDesktop = !isMobile && sidebarAberta;

  return (
    <div className="min-h-screen bg-background">
      {navegacaoFixa}

      <div className="flex min-w-0 pt-14 md:pt-16">
        {mostrarSidebarDesktop && <BarraLateral />}

        <main
          className={cn(
            "flex-1 min-w-0 overflow-x-clip pb-[calc(5rem+env(safe-area-inset-bottom,0px))] md:pb-6 transition-[margin] duration-200",
            mostrarSidebarDesktop ? "md:ml-64" : "md:ml-0",
          )}
        >
          <div
            className={cn(
              "w-full mx-auto px-3 sm:px-4 md:px-6 py-4 md:py-6",
              largura === "ampla" ? "max-w-none" : "max-w-4xl",
            )}
          >
            <BannerTesteGratis />
            {children}
          </div>
        </main>
      </div>

      <BotaoFlutuanteSuporte />
      <ModalInformativoLogin />
      <ModalAvisoEscalaLogin />
      <ModalCompletarCadastro />
    </div>
  );
}

/**
 * As páginas continuam usando `<LayoutApp>`. Dentro do layout persistente ele só repassa
 * o conteúdo (e informa a largura); fora dele, monta o layout completo como antes.
 */
export function LayoutApp(props: LayoutAppProps) {
  const persistente = useContext(ContextoLayoutPersistente);
  const largura = props.largura ?? "padrao";
  useEffect(() => {
    persistente?.definirLargura(largura);
  }, [persistente, largura]);

  if (persistente) {
    return <>{props.children}</>;
  }
  return (
    <ProvedorSidebarLayout>
      <LayoutAppInterno {...props} />
    </ProvedorSidebarLayout>
  );
}

function CarregandoConteudo() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-live="polite">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      <span className="sr-only">Carregando…</span>
    </div>
  );
}

/** Volta ao topo ao trocar de página (antes acontecia porque a página inteira era remontada). */
function RolarAoTopo() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return null;
}

/**
 * Rota-pai das páginas da igreja: menu lateral, topo, banners e modais de aviso
 * montam uma vez só; ao navegar, só o conteúdo (Outlet) é trocado.
 */
export function LayoutPersistente() {
  const { user } = useAutenticacao();
  const [largura, setLargura] = useState<Largura>("padrao");
  const contexto = useMemo(() => ({ definirLargura: setLargura }), []);
  const conteudo = (
    <Suspense fallback={<CarregandoConteudo />}>
      <Outlet />
    </Suspense>
  );

  // Sem login (ou super admin), quem decide o redirecionamento é o RequerAutenticacao de cada rota.
  if (!user || user.role === "super_admin") {
    return conteudo;
  }

  return (
    <ContextoLayoutPersistente.Provider value={contexto}>
      <ProvedorSidebarLayout>
        <RolarAoTopo />
        <LayoutAppInterno largura={largura}>{conteudo}</LayoutAppInterno>
      </ProvedorSidebarLayout>
    </ContextoLayoutPersistente.Provider>
  );
}
