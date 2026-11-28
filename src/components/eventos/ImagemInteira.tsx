import { cn } from "@/lib/utils";

/**
 * Mostra a imagem inteira (sem cortar) numa faixa de proporção fixa.
 * As sobras são preenchidas com a própria imagem ampliada e desfocada.
 */
export function ImagemInteira({
  src,
  alt,
  className,
  onError,
}: {
  src: string;
  alt: string;
  className?: string;
  onError?: () => void;
}) {
  return (
    <div className={cn("relative w-full overflow-hidden bg-muted", className)}>
      <img src={src} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-xl" />
      <img src={src} alt={alt} className="relative h-full w-full object-contain" onError={onError} />
    </div>
  );
}
