import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { usarAutenticacao } from "@/contexts/AuthContext";
import { obterAssinaturaAcesso } from "@/modules/admin/api";
import { Loader2 } from "lucide-react";

const ROTAS_LIBERADAS_BLOQUEIO = ["/assinatura-bloqueada", "/suporte", "/configuracoes"];

type AssinaturaGuardProps = {
  children: React.ReactNode;
};

/** Status da assinatura guardado entre as páginas (o backend também bloqueia; aqui é só a tela). */
type StatusCache = { usuario: string; acessoPermitido: boolean; mensagem: string | null; em: number };
let cacheAssinatura: StatusCache | null = null;
const VALIDADE_CACHE_MS = 5 * 60 * 1000;

/** Para testes e logout: força nova consulta. */
export function limparCacheAssinatura() {
  cacheAssinatura = null;
}

export function GuardAssinatura({ children }: AssinaturaGuardProps) {
  const { user } = usarAutenticacao();
  const location = useLocation();
  const chaveUsuario = user?.id ?? "";
  const cacheValido = cacheAssinatura && cacheAssinatura.usuario === chaveUsuario ? cacheAssinatura : null;
  // Só mostra o carregando na primeira verificação; depois usa o que já sabe e revalida em segundo plano.
  const [carregando, setCarregando] = useState(!cacheValido);
  const [acessoPermitido, setAcessoPermitido] = useState(cacheValido?.acessoPermitido ?? true);
  const [mensagem, setMensagem] = useState<string | null>(cacheValido?.mensagem ?? null);

  const rotaLiberada = ROTAS_LIBERADAS_BLOQUEIO.some(
    (r) => location.pathname === r || location.pathname.startsWith(`${r}/`),
  );

  useEffect(() => {
    if (!user || user.role === "super_admin") {
      setCarregando(false);
      setAcessoPermitido(true);
      return;
    }
    const atual = cacheAssinatura && cacheAssinatura.usuario === chaveUsuario ? cacheAssinatura : null;
    if (atual && Date.now() - atual.em < VALIDADE_CACHE_MS) {
      setAcessoPermitido(atual.acessoPermitido);
      setMensagem(atual.mensagem);
      setCarregando(false);
      return;
    }

    let cancelado = false;
    const verificar = async () => {
      if (!atual) setCarregando(true);
      try {
        const status = await obterAssinaturaAcesso();
        const permitido = status.acessoPermitido !== false;
        cacheAssinatura = { usuario: chaveUsuario, acessoPermitido: permitido, mensagem: status.mensagem ?? null, em: Date.now() };
        if (!cancelado) {
          setAcessoPermitido(permitido);
          setMensagem(status.mensagem ?? null);
        }
      } catch {
        if (!cancelado) {
          setAcessoPermitido(true);
        }
      } finally {
        if (!cancelado) setCarregando(false);
      }
    };
    void verificar();
    return () => {
      cancelado = true;
    };
  }, [user, chaveUsuario, location.pathname]);

  if (carregando) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!acessoPermitido && !rotaLiberada) {
    return <Navigate to="/assinatura-bloqueada" state={{ mensagem }} replace />;
  }

  return <>{children}</>;
}
