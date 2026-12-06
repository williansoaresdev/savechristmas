# Save the Christmas

Jogo de combate em terceira pessoa (visão por trás e do alto) feito com **three.js**, rodando 100% no navegador, sem backend.
Nazaré, Ano 0, pôr do sol: escolha um dos três Reis Magos e proteja a manjedoura dos soldados romanos — até enfrentar Herodes, o Grande.

- Idiomas: English, Português (BR), Español, Italiano (detecta o idioma do sistema e permite trocar)
- Gráficos 100% procedurais (sem arquivos de modelo/textura), áudio 100% sintetizado (Web Audio, sem arquivos de som)
- Desktop (teclado + mouse) e celular (joystick virtual + botões de toque)

## Controles

| Ação | Desktop | Celular |
| --- | --- | --- |
| Mover | `WASD` / setas | joystick (metade esquerda da tela) |
| Espada | clique esquerdo / `J` (segure para repetir) | botão ⚔ |
| Poder do Rei Mago | clique direito / `K` / `E` | botão do poder |
| Esquiva | `Espaço` / `Shift` | botão ➤ |
| Pausa | `Esc` / `P` | (pausa automática ao sair da aba) |

No celular a mira é automática no inimigo mais próximo.

## Os Reis Magos e seus presentes

| Rei | Presente | Poder | Passiva |
| --- | --- | --- | --- |
| Melquior | Ouro | **Julgamento Dourado** — onda de moedas que empurra/atordoa e escudo dourado por 4 s | +30% de dano da espada, mais vida |
| Gaspar | Incenso | **Fumaça Sagrada** — nuvem que retarda, queima e atordoa | movimento e ataque mais rápidos |
| Baltazar | Mirra | **Luz Curativa** — cura 40% da vida e raio de luz que atravessa inimigos | golpes de espada curam |

## Progressão

4 níveis (soldados → cavalaria → bigas) e o chefe final, **Herodes, o Grande**. Ao perder, "Tentar novamente" reinicia a fase atual; "Início" volta à tela inicial. Ao vencer, é possível jogar com os outros dois Reis.

## Rodando localmente

Requer Node.js 18+.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # gera ./dist
npm run preview    # serve o build localmente
```

Dica: adicione `?q=low` à URL para forçar o modo de qualidade reduzida (útil em máquinas fracas).

## Hospedando no Render (grátis) — passo a passo

O jogo é um **Static Site**: o Render roda `npm run build` e publica a pasta `dist`. O plano de sites estáticos é gratuito.

1. **Suba o código para o GitHub** (o repositório já existe). Na pasta do projeto:
   ```bash
   git add .
   git commit -m "Save the Christmas"
   git push origin main
   ```
2. Crie uma conta em <https://render.com> (pode entrar com o GitHub) e, se solicitado, autorize o acesso ao repositório `savechristmas`.
3. No painel (Dashboard) clique em **New +** → **Static Site**.
4. Escolha **Build and deploy from a Git repository**, selecione o repositório `savechristmas` e clique em **Connect**.
5. Preencha:
   - **Name**: `save-the-christmas` (vira parte da URL: `save-the-christmas.onrender.com`)
   - **Branch**: `main`
   - **Root Directory**: deixe em branco
   - **Build Command**: `npm ci && npm run build`
   - **Publish Directory**: `dist`
6. Clique em **Create Static Site** (o plano de static sites é gratuito). Acompanhe os logs; ao ver "Your site is live 🎉", abra a URL `https://<nome>.onrender.com`.
7. Pronto: a cada `git push` na branch `main`, o Render refaz o deploy automaticamente.

### Alternativa: Blueprint (`render.yaml`)

O repositório já inclui um `render.yaml`. Em vez dos passos 3–6: **New +** → **Blueprint** → selecione o repositório → **Apply**.

### Observações

- Sites estáticos no Render não "dormem" (diferente de Web Services gratuitos) e têm HTTPS automático.
- Não há variáveis de ambiente nem backend a configurar.
- O áudio só inicia após o primeiro clique (política dos navegadores) — por isso a tela inicial tem o botão "Começar".
- Se o build falhar por versão do Node, em **Environment** adicione `NODE_VERSION` = `20`.
- Domínio próprio (opcional): **Settings → Custom Domains**.
