<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/de261d85-69f0-45d3-9c39-020dd0e0fb84

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Modo Spark (sem chave de API)

A tela tem dois motores de geracao:

- **Spark** (padrao): o app envia o pedido para uma fila local
  (`spark-queue/`, ignorada pelo Git) atraves do servidor de
  desenvolvimento, e o Spark processa a composicao com a habilidade de
  geracao de imagens dele, devolvendo o resultado para a mesma tela.
  Funciona apenas rodando com `npm run dev` no computador do Spark.
  Nenhuma chave de API fica no app.
- **Gemini**: chama a API do Gemini com a sua chave `GEMINI_API_KEY`
  definida no ambiente (`.env.local`). Nunca escreva uma chave real no
  codigo: este repositorio e publico. Em producao, prefira um servidor
  proprio (backend/proxy) para a chave nao ir para o navegador.
