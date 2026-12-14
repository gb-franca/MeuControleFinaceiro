# Meu Dashboard Financeiro

Painel financeiro pessoal, estático e sem backend. Os registros ficam no `localStorage` do navegador e podem ser exportados para um backup JSON.

## Executar localmente

O projeto usa módulos JavaScript nativos e precisa ser aberto por um servidor HTTP local:

```bash
npm run serve
```

Depois, acesse `http://127.0.0.1:4173`.

Não há dependências para instalar. Para validar as regras de negócio e a migração dos dados:

```bash
npm test
```

## Recursos

- fluxo de caixa mensal com receitas, despesas e aportes;
- edição e correção de movimentações já registradas;
- busca por descrição e filtro por tipo de movimentação;
- comparação dos principais resultados com o mês anterior;
- distribuição por seis potes adaptados à renda de estágio e a uma rotina com poucos compromissos fixos;
- percentuais dos potes personalizáveis, com validação do total de 100%;
- taxa de poupança, margem de segurança e comprometimento futuro;
- estimativa de renda passiva e número da independência;
- metas com valor atual, alvo e prazo;
- atualização de progresso, alvo e prazo das metas existentes;
- alertas de limites e próximos passos;
- exportação e importação de backup JSON;
- migração automática dos formatos de dados `1.0` e `1.1`;
- interface responsiva e acessível, sem bibliotecas externas.

## Privacidade e backup

Os dados não saem do navegador. Como o `localStorage` está vinculado ao navegador e ao endereço usado para abrir o painel, exporte um backup periodicamente e antes de limpar dados do navegador ou trocar de dispositivo.

O bloqueio de acesso deve ser configurado na hospedagem (por exemplo, Cloudflare Access); esconder a interface com uma senha em JavaScript não oferece proteção real.
