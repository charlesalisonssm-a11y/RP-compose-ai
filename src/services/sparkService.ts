import type { ComposeParams } from "./geminiService";

/**
 * Modo Spark: em vez de chamar uma API com chave, o app envia o pedido
 * para uma fila local (endpoint do servidor de desenvolvimento) e aguarda
 * o Spark processar a composicao com a habilidade de geracao de imagens
 * dele, devolvendo o resultado para a mesma tela.
 *
 * Isso so funciona rodando no computador do Spark (npm run dev).
 * Fora daqui, use o modo Gemini com a sua propria chave.
 */
export async function generateWithSpark(
  params: ComposeParams,
  onStatus?: (message: string) => void
): Promise<string> {
  const response = await fetch("/api/spark/compose", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });

  if (!response.ok) {
    throw new Error(
      "Modo Spark indisponivel: ele so funciona com o app rodando no computador do Spark (npm run dev)."
    );
  }

  const { id } = (await response.json()) as { id: string };
  onStatus?.("Pedido enviado para o Spark. Aguardando a composicao...");

  const deadline = Date.now() + 15 * 60 * 1000;
  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    const poll = await fetch(`/api/spark/compose/${id}`);
    if (!poll.ok) continue;
    const data = (await poll.json()) as {
      status: "pending" | "processing" | "done" | "error";
      image?: string;
      error?: string;
    };
    if (data.status === "done" && data.image) return data.image;
    if (data.status === "error") {
      throw new Error(data.error || "O Spark nao conseguiu gerar a imagem.");
    }
    onStatus?.(
      data.status === "processing"
        ? "O Spark esta compondo sua imagem..."
        : "Pedido na fila do Spark. Aguardando..."
    );
  }

  throw new Error(
    "Tempo esgotado aguardando o Spark. O pedido continua na fila; tente novamente em alguns minutos."
  );
}
