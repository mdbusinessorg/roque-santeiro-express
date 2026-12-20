# Aquisição de referências para o catálogo Roque

## Lotes de referências de retalho

O colector `scripts/discover-roque-retail-batch.mjs` obtém listagens públicas de NCR Angola, Ekton Market, Ta Cuiar e Megáfrica (LEGO). Executar `node scripts/discover-roque-retail-batch.mjs <oportunidades.json>` para registar nome, referência, preço em Kz, estado apresentado pelo retalhista, data e fotografias ligadas à própria listagem. Referências com fotos genéricas, com correspondência ambígua ou reguladas não entram no lote.

`node scripts/roque-retail-batch.mjs --prepare <oportunidades.json> <pasta> <quantidade>` compara o catálogo existente, valida e prepara até oito ângulos distintos por produto. Rever `prepared.json` antes de publicar com `node scripts/roque-retail-batch.mjs --apply <prepared.json> <offset> <quantidade até 50>`, depois de aplicar a migração de proveniência. Os comandos de preparação/publicação lêem a credencial de gestão do ambiente.

Estas listagens ficam **sob encomenda**, sem stock inventado e com prazo a confirmar. O preço público do retalhista é uma referência, não um custo de aquisição confirmado; a proveniência guarda-o com o fornecedor em estado `unverified`. O preço Roque segue a tabela de acréscimos existente sem ultrapassar 40% da referência. A disponibilidade do retalhista não é uma promessa de disponibilidade da Roque.
A lista `roque-competitor-reference-seed.json` preserva os 121 preços concorrentes indicados no caderno de encargos, em Kz. São referências de investigação não verificadas, não custos de compra, nem produtos publicados. Não foi indicado um URL de oferta por produto ou uma data de verificação; os campos estão vazios até confirmação. O intervalo de preço comunicado foi preservado, sem escolher um preço fictício.

## Publicação de um produto

1. Confirmar fabricante, modelo, variante e SKU. Pesquisar o catálogo existente antes de criar uma referência.
2. Registar o URL e a data de verificação de uma oferta equivalente, disponibilidade e condições de entrega. Manter o seu preço separado do custo de fornecedor.
3. Confirmar fornecedor, disponibilidade e custo de aquisição da referência. Verificar a autorização aplicável antes de vender artigos regulados.
4. Obter fotografias reais da variante exacta, com direito de publicação. Dar preferência ao fornecedor ou à marca autorizada. Registar a proveniência e a data de verificação. Sem foto exacta autorizada, manter em rascunho.
5. Antes de publicar, comparar o preço calculado sobre o custo total com o teto comercial. Se a margem mínima não for viável, não baixar automaticamente o preço nem publicar a oferta.

Prioridade: cuidados de pele, maquilhagem, organização, ténis, bolsas, higiene menstrual e testes de gravidez autorizados. A seguir, aumentar a variedade noutras categorias. Uma referência activa conta para a meta de 500; uma referência concorrente ou um rascunho não conta.
