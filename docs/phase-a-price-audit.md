# Fase A — auditoria de preços da loja Roque

Consulta só de leitura em produção. Universo: os 84 produtos com `products.status = 'active'` da loja oficial `roque-santeiro-express`. Gilberto e Muralha ficaram fora do universo. Nenhum preço foi alterado.

## Acréscimo sobre a referência registada

Os 84 produtos têm URL e valor em `roque_product_sources`: NCR Angola (64), Angoshop (10), Zopo (6), oraimo Angola (3) e Ellau (1). `source_cost` é o valor capturado na importação; pode ser preço público de retalho, não um custo de fornecedor contratado, e não inclui custos adicionais da Roque. O cálculo é `100 × (preço Roque / valor registado − 1)`, não margem de lucro.

| Acréscimo | Produtos |
|---|---:|
| Menos de 20% | 4 |
| 20% a menos de 30% | 32 |
| 30% a menos de 40% | 34 |
| 40% a menos de 50% | 1 |
| 50% ou mais | 13 |

Mínimo **15,1%**, mediana **31,2%** e máximo **129,7%**.

## Impacto da regra candidata e comparação de retalho

Triagem inicial: reduzir apenas os 14 produtos acima de 40% do valor registado, arredondando para baixo à centena de Kz. Os 70 restantes não seriam alterados por esta simulação. Para os 14, confira também a comparação com preços anunciados de variantes iguais em Angola; ausência de valor inequívoco não é prova de que o produto esteja acima do mercado. A coluna de retalho inclui promoções identificáveis, sem portes da Roque; disponibilidade e preço final devem ser revistos antes da decisão.

| Produto | Registado | Roque | Teto simulado | Referência pública consultada (Kz) |
|---|---:|---:|---:|---|
| Apoio de pulso Manhattan preto | 6 455,90 | 11 000 | 9 000 | [NCR: 6 455,90 (antes 7 173,01)](https://www.ncrangola.com/apoio-de-pulso-para-teclado-preto/p) |
| Auscultadores Genius HS-200C | 3 988 | 7 000 | 5 500 | [NCR: 3 988 na página; 3 830,40 no índice](https://www.ncrangola.com/auscultadores-hs-200c-c-mic-p-pc-preto/p) |
| Auscultadores Genius HS-300N | 6 493 | 11 000 | 9 000 | [NCR: 6 493](https://www.ncrangola.com/auscultadores-hs-300n-com-micro-jack-3-5mm/p) |
| Cabo LDNIO USB-C com adaptadores | 4 790 | 8 000 | 6 700 | [NCR: 4 790](https://www.ncrangola.com/cabo-usb-c-c-adaptador-usb-a-lightning/p) |
| Cabo LDNIO USB-C / Jack 3,5 mm | 2 473 | 4 000 | 3 400 | [NCR: 2 473](https://www.ncrangola.com/cabo-usb-c-para-jack-3-5mm/p) |
| Cabo LDNIO USB / USB-C 1 m branco | 956,90 | 2 000 | 1 300 | [NCR: 956,90 (antes 986,10)](https://www.ncrangola.com/cabo-usb-para-usb-c-1m-2-1a-branco/p) |
| Cabo Wintech USB-A / Micro USB 10 W | 1 306 | 3 000 | 1 800 | [NCR: 1 306](https://www.ncrangola.com/cabo-usb-a-para-micro-usb-1-metro-10w/p) |
| Kit teclado + rato Genius KM-170 | 10 945 | 17 000 | 15 300 | [NCR: 10 945](https://www.ncrangola.com/informatica/acessorios-e-perifericos/ratos-e-teclados) |
| Oraimo SpaceBuds Air 2 | 12 900 | 19 000 | 18 000 | [oraimo Angola: ofertas divergentes](https://ao.oraimo.com/best-seller.html); preço actual incerto |
| Pen Drive Wintech 16 GB azul | 5 989 | 10 000 | 8 300 | [NCR: 5 989](https://www.ncrangola.com/pen-drive-16gb-3-0-usb-a-azul/p) |
| Pen Drive Wintech 32 GB vermelha | 8 005 | 13 000 | 11 200 | [NCR: 8 005](https://www.ncrangola.com/pen-drive-32gb-3-0-usb-a-vermelha/p) |
| Rato HP 320M | 11 861 | 18 000 | 16 600 | [NCR: 11 861](https://www.ncrangola.com/informatica/acessorios-e-perifericos/ratos-e-teclados) |
| Teclado Dell KB212-B | 9 746,90 | 16 000 | 13 600 | [NCR: 9 746,90 em promoção; normal 16 244](https://www.ncrangola.com/informatica/acessorios-e-perifericos/ratos-e-teclados) |
| Wintech Mini Pulse 2G preto | 8 226 | 14 000 | 11 500 | [NCR: 8 226](https://www.ncrangola.com/telemovel-mini-pulse-2g-com-camera-radio-fm-lanterna-2-4-1800mah-bt-preto/p) |

Foram consultadas 77 URLs locais. Em 55 páginas da NCR, o preço em Kz dos dados estruturados do produto coincide com o preço anunciado nos metadados; 17 URLs locais não deram uma oferta inequívoca e 5 não responderam à consulta directa. Sete URLs (Zopo e Ellau) não foram consideradas referências locais verificadas. Em 13 casos, todos nesta tabela, o preço Roque era mais de 40% superior ao de uma oferta disponível pelo mesmo produto. Destes, 12 continuam a ultrapassar o limiar quando se usa o preço normal; o Dell está mais caro que a promoção, não que o preço normal. O oraimo não tem confirmação inequívoca. São diferenças face às ofertas encontradas, não estimativas do preço médio nacional.

**Proposta para aprovação:** começar pelos 12 casos claros. Confirmar custo real, taxas, IVA e disponibilidade; comparar o preço total entregue. Usar como teto o menor entre 1,40 × referência registada e 1,15 × preço local comparável não promocional (quando confirmado). Se esse teto ficar abaixo do custo total acrescido da margem mínima aprovada, negociar com o fornecedor ou pausar a oferta em vez de vender com prejuízo. O teto simulado da tabela não aplica ainda a segunda condição, nem é recomendação para alteração automática.
