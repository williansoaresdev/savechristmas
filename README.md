# Save the Christmas

Jogo de ação pixel-art, visão de cima (top-down), no estilo de *The Legend of Zelda: A Link to the Past*.
Nazaré, Ano 0: escolha um dos Três Reis Magos e defenda o presépio contra os soldados de Herodes.

- Sem backend. Vite + JavaScript puro + Canvas 2D.
- Todos os sprites são gerados por código (nenhum arquivo de imagem).
- Música e efeitos sonoros sintetizados com Web Audio.
- Idiomas: Português (BR), English, Español, Italiano (detecção automática).

## Os Reis Magos

| Rei | Presente | Estilo |
| --- | --- | --- |
| Melquior | Ouro | Resistente; poder: anel dourado que fere e cria escudo |
| Gaspar | Incenso | Rápido; poder: nuvem de incenso que atordoa e causa dano |
| Baltazar | Mirra | Cura; poder: cura e raio; espada recupera vida |

## Controles

| Ação | Teclado / Mouse | Celular |
| --- | --- | --- |
| Mover | WASD / setas | joystick |
| Espada | J / clique | botão Espada |
| Poder | K / E / botão direito | botão Poder |
| Esquiva | Espaço / Shift | botão Esquiva |
| Pausar | Esc / P | — |

## Rodar localmente

```bash
npm install
npm run dev
```

Build de produção: `npm run build` (gera `dist/`).

## Publicar no Render (grátis)

1. Suba o projeto para um repositório no GitHub.
2. Em https://render.com, crie uma conta e clique em **New + → Static Site**.
3. Conecte o GitHub e selecione o repositório.
4. Configure (o `render.yaml` já traz isso):
   - **Build Command:** `npm ci && npm run build`
   - **Publish Directory:** `dist`
5. Clique em **Create Static Site**. Em alguns minutos o jogo estará em `https://<nome>.onrender.com`.
6. Cada `git push` na branch principal publica uma nova versão automaticamente.

## Versão 3D

A versão anterior em three.js está preservada na branch `3d-version`.
