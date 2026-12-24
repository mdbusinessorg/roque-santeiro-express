type Match = { categories?: readonly string[]; name?: RegExp };

type Guide = {
  slug: string;
  label: string;
  query: string;
  intro: string;
  tip: string;
  faq: readonly [question: string, answer: string];
  match: Match;
};

type Hub = Guide & { topics: readonly Guide[] };

export const shoppingGuides: readonly Hub[] = [
  {
    slug: "beleza", label: "Beleza", query: "produtos de beleza",
    intro: "Explore opções para cuidar do cabelo, montar uma rotina de pele ou escolher um perfume. Compare formatos, quantidades e preços em kwanzas antes de encomendar.",
    tip: "Comece pelo que já usa no dia a dia. Confira a composição, o volume e as instruções na embalagem antes de trocar de produto.",
    faq: ["Como comparo frascos de tamanhos diferentes?", "Divida o preço pelo volume em mililitros. Um frasco maior só compensa se o conseguir usar dentro do prazo indicado."],
    match: { categories: ["beleza"] },
    topics: [
      {
        slug: "cabelo-crespo", label: "Cabelo crespo", query: "produtos para cabelo crespo",
        intro: "Encontre produtos para lavar, desembaraçar e finalizar cabelo crespo. Escolha de acordo com a sua rotina e com o acabamento que prefere.",
        tip: "Veja se o produto é de enxaguar ou de deixar no cabelo. Se pretende definir o penteado sem pesar os fios, comece com uma pequena quantidade de finalizador.",
        faq: ["Uma pomada para waves substitui um creme de pentear?", "Não: a pomada ajuda a modelar o penteado, enquanto o creme de pentear é usado para facilitar o desembaraço ou a finalização, conforme a fórmula."],
        match: { name: /\b(cabelo crespo|cabelos crespos|creme de pentear|leave in|waves|ativador de caracois|activador de caracois)\b/ },
      },
      {
        slug: "skincare", label: "Cuidados de pele", query: "produtos de skincare",
        intro: "Compare produtos de limpeza, hidratação e protecção solar para uma rotina de cuidados de pele que faça sentido para si.",
        tip: "Confirme se a fórmula é para rosto ou corpo, a textura e a frequência indicada no rótulo. Introduza mudanças na rotina uma de cada vez.",
        faq: ["O protector solar é o mesmo que um hidratante?", "Não necessariamente. Para saber se um hidratante inclui protecção solar, veja se o rótulo indica o factor de protecção e como o aplicar."],
        match: { name: /\b(skincare|serum facial|hidratante facial|limpador facial|protetor solar|protector solar|agua micelar)\b/ },
      },
      {
        slug: "maquilhagem", label: "Maquilhagem", query: "maquilhagem",
        intro: "Compare maquilhagem para rosto, olhos e lábios, desde uma base para o dia a dia até um batom para uma ocasião especial.",
        tip: "Leia a indicação de tom e acabamento. Para bases e correctores, confirme o subtom; as cores no ecrã podem diferir do produto.",
        faq: ["O que muda entre uma base mate e uma luminosa?", "A base mate procura reduzir o brilho visual. A luminosa dá um acabamento mais brilhante. A cobertura depende da fórmula."],
        match: { name: /\b(maquilhagem|maquiagem|batom|blush|rimel|mascara de pestanas|base facial|paleta de sombras|delineador)\b/ },
      },
      {
        slug: "perfumes", label: "Perfumes", query: "perfumes",
        intro: "Compare fragrâncias pelo volume e pela concentração, quer esteja a escolher um perfume para si ou para oferecer.",
        tip: "Compare notas, concentração e volume. Não conte com a mesma duração em todas as peles: a fórmula e as condições de uso influenciam o resultado.",
        faq: ["Qual é a diferença entre eau de parfum e eau de toilette?", "Eau de parfum costuma ter uma concentração aromática maior. Compare o rótulo da fragrância concreta, pois a fórmula varia por fabricante."],
        match: { name: /\b(perfumes?|eau de parfum|eau de toilette|agua de colonia)\b/ },
      },
    ],
  },
  {
    slug: "tecnologia", label: "Tecnologia", query: "tecnologia e acessórios",
    intro: "Compare tecnologia para o trabalho, a casa e o dia a dia. Além do preço em kwanzas, veja o que cada modelo inclui e se funciona com os seus equipamentos.",
    tip: "Confirme o modelo exacto e as ligações antes de comprar. Produtos com nomes parecidos podem usar fichas diferentes ou não incluir cabo e adaptador.",
    faq: ["Como sei se um acessório funciona com o meu equipamento?", "Compare os conectores, protocolos e versões indicados nas fichas. Se a compatibilidade não estiver descrita, confirme com a loja antes de pagar."],
    match: { categories: ["electronica", "informatica", "telemoveis", "tv-audio"] },
    topics: [
      {
        slug: "carregadores", label: "Carregadores", query: "carregadores",
        intro: "Encontre carregadores de tomada, bases de carregamento sem fios e baterias portáteis. Compare potência, portas e os cabos necessários.",
        tip: "Uma ficha USB-C não garante carregamento rápido. Veja se o aparelho e o carregador aceitam o mesmo protocolo, e se o cabo suporta a potência.",
        faq: ["Um carregador USB-C já vem com cabo?", "Nem sempre. Confirme o conteúdo da embalagem na ficha, especialmente se precisa de um cabo USB-C para Lightning ou de um cabo próprio para maior potência."],
        match: { name: /\b(carregador(?:es)?|charger|power bank|powerbank|magsafe)\b/ },
      },
      {
        slug: "fones-bluetooth", label: "Fones Bluetooth", query: "fones Bluetooth",
        intro: "Compare auriculares sem fios e auscultadores Bluetooth para chamadas, música ou deslocações. Veja autonomia, ajuste e qualidade do microfone.",
        tip: "Distinga a autonomia de uma carga da autonomia com a caixa. Para chamadas frequentes, confirme também se o modelo tem microfone e controlos de chamadas.",
        faq: ["Isolamento passivo e cancelamento activo são a mesma coisa?", "Não. O isolamento passivo depende do encaixe e dos materiais; o cancelamento activo usa electrónica para reduzir determinados ruídos."],
        match: { name: /\b(airpods|spacebuds|fitbuds|earbuds|aurvana ace)\b|\b(fones?|auriculares?|auscultadores?)\b.*\b(bluetooth|sem fios|wireless|tws)\b/ },
      },
      {
        slug: "smartwatches", label: "Smartwatches", query: "smartwatches",
        intro: "Compare relógios inteligentes para receber notificações e acompanhar actividades. Veja a dimensão da caixa, autonomia e compatibilidade com o telemóvel.",
        tip: "Antes de decidir, confirme a versão mínima do Android ou iOS, as funções disponíveis com o seu telefone e se o relógio precisa do telefone para registar um percurso.",
        faq: ["Todos os smartwatches com GPS funcionam sem telemóvel?", "Não. Um modelo com GPS integrado pode registar percursos sozinho; outros utilizam o GPS do telemóvel emparelhado."],
        match: { name: /\b(smartwatch(?:es)?|apple watch|galaxy watch|relogio inteligente)\b/ },
      },
    ],
  },
  {
    slug: "casa", label: "Casa", query: "produtos para casa",
    intro: "Veja equipamentos de cozinha, soluções de arrumação e electrodomésticos. Compare as medidas com o espaço disponível antes de encomendar.",
    tip: "Para artigos volumosos, meça também portas e corredores e confirme separadamente o custo de entrega e se há serviço de instalação.",
    faq: ["A entrega inclui montagem ou instalação?", "Não presuma que está incluída. Verifique a ficha ou confirme com a loja antes de concluir a encomenda."],
    match: { categories: ["casa", "electrodomesticos", "eletrodomesticos"] },
    topics: [
      {
        slug: "cozinha", label: "Cozinha", query: "artigos de cozinha",
        intro: "Prepare a cozinha com utensílios e equipamentos para aquecer, cozinhar e organizar refeições. Compare capacidade, dimensões e materiais.",
        tip: "Se utiliza indução, procure a indicação de compatibilidade na base do utensílio. Compare também os cuidados de limpeza indicados pelo fabricante.",
        faq: ["Que medidas devo verificar numa placa de encastre?", "Compare a largura e a profundidade do recorte, a folga para ventilação e as distâncias de segurança no manual do modelo."],
        match: { name: /\b(chaleiras?|panelas?|frigideiras?|fornos?|placas? a gas|placas? de inducao|exaustor(?:es)?|cooking|faqueiros?|talheres|cutelaria|cafeteiras?|tacas?|tabuleiros?)\b/ },
      },
      {
        slug: "organizacao", label: "Organização", query: "organizadores para casa",
        intro: "Encontre soluções de arrumação para aproveitamento de armários, gavetas e despensas. Veja o formato e a altura antes de comparar preços.",
        tip: "Meça primeiro o interior útil do móvel, incluindo dobradiças e guias, e deixe espaço para tirar caixas ou cestos sem os inclinar.",
        faq: ["Devo comprar caixas transparentes ou opacas?", "As transparentes facilitam identificar o conteúdo. Caixas opacas podem ser mais práticas em áreas abertas se usar etiquetas."],
        match: { name: /\b(organizadores?|organizadoras?|caixas? de arrumacao|cestos? de arrumacao|divisorias? de gaveta)\b/ },
      },
      {
        slug: "eletrodomesticos", label: "Electrodomésticos", query: "electrodomésticos",
        intro: "Compare electrodomésticos por capacidade, consumo indicado e tipo de instalação. Veja os preços de aparelhos de bancada e de encastre.",
        tip: "Nos modelos de encastre, compare as medidas do nicho, a ventilação e o tipo de alimentação. Nos de bancada, veja se sobra espaço para usar e limpar o aparelho.",
        faq: ["Como comparo consumo entre aparelhos de tamanhos diferentes?", "Veja o consumo indicado na etiqueta ou ficha técnica e a capacidade útil. Compare o mesmo ciclo ou período de uso sempre que possível."],
        match: { categories: ["electrodomesticos", "eletrodomesticos"] },
      },
    ],
  },
  {
    slug: "moda", label: "Moda", query: "moda e calçado",
    intro: "Explore roupa, calçado e acessórios para diferentes ocasiões. Veja os tamanhos da variante escolhida, os materiais e os preços em kwanzas.",
    tip: "Compare as suas medidas com a tabela da peça, não só com a letra do tamanho. Confirme a política de troca da loja antes de encomendar.",
    faq: ["O tamanho M é igual em todas as lojas?", "Não. O corte e a tabela variam por fabricante. Use as medidas da peça ou a tabela indicada na ficha."],
    match: { categories: ["moda", "calcado"] },
    topics: [
      {
        slug: "vestidos", label: "Vestidos", query: "vestidos",
        intro: "Compare vestidos pela ocasião, comprimento e tecido. Confirme as medidas da variante antes de escolher a cor ou o corte.",
        tip: "Meça peito, cintura e anca. Para tecidos sem elasticidade, confirme a folga indicada e a presença de fecho ou forro.",
        faq: ["Como verifico se um vestido é comprido para mim?", "Compare a medida do ombro até à bainha indicada na ficha com a mesma medida numa peça que já usa."],
        match: { name: /\bvestidos?\b/ },
      },
      {
        slug: "tenis", label: "Ténis", query: "ténis e sapatilhas",
        intro: "Compare ténis para caminhar, treinar ou usar no dia a dia. Veja o material, o tipo de sola e a numeração disponível.",
        tip: "Meça o pé no fim do dia com as meias que vai usar. Use os centímetros para comparar na tabela da marca; os números podem variar.",
        faq: ["Posso usar a mesma numeração em todas as marcas?", "Não conte com isso. Confirme a medida do pé e, quando indicada, a largura do modelo."],
        match: { categories: ["moda", "calcado", "tenis", "sapatilhas"], name: /\b(tenis|sapatilhas?|sneakers?)\b/ },
      },
      {
        slug: "bolsas", label: "Bolsas", query: "bolsas de moda",
        intro: "Compare bolsas de ombro, a tiracolo e de mão. Veja as dimensões e os compartimentos para perceber o que leva consigo.",
        tip: "Para uso diário, compare a largura da abertura e o comprimento da alça; a capacidade interna pode ser menor do que as dimensões exteriores.",
        faq: ["Como confirmo se a bolsa comporta os meus objectos?", "Compare as medidas internas e a abertura com o seu maior objecto, como uma carteira ou um caderno."],
        match: { categories: ["moda", "bolsas"], name: /\b(bolsas?|malas?|carteiras? de mao|bags?|crossbody|satchel|clutch|tote)\b/ },
      },
    ],
  },
  {
    slug: "brinquedos", label: "Brinquedos", query: "brinquedos para crianças",
    intro: "Compare bonecas, carrinhos, jogos educativos e conjuntos de construção. Consulte os preços em kwanzas e as informações de entrega antes de encomendar.",
    tip: "Confira a idade recomendada, o tamanho das peças e se o brinquedo precisa de pilhas antes de escolher.",
    faq: ["Como sei se um brinquedo é indicado para uma criança pequena?", "Siga a faixa etária e os avisos do fabricante. Para crianças pequenas, evite peças pequenas ou destacáveis."],
    match: { categories: ["brinquedos"] },
    topics: [
      {
        slug: "bonecas", label: "Bonecas", query: "bonecas",
        intro: "Explore bonecas e conjuntos e compare o tamanho, os materiais e os acessórios incluídos.",
        tip: "Se a criança já tem roupa ou acessórios de boneca, confirme as medidas para ver se são compatíveis.",
        faq: ["Os acessórios da fotografia vêm incluídos?", "Confira o conteúdo da embalagem na ficha do produto; fotos de apresentação podem mostrar acessórios vendidos separadamente."],
        match: { categories: ["brinquedos"], name: /\b(bonecas?|barbie|baby alive|dolls?|lol surprise|bebe reborn)\b/ },
      },
      {
        slug: "carrinhos", label: "Carrinhos de brincar", query: "carrinhos de brincar",
        intro: "Compare miniaturas, pistas e veículos telecomandados com preços em kwanzas.",
        tip: "Veja a escala do veículo e da pista. Num modelo telecomandado, confira o tipo de pilhas ou bateria.",
        faq: ["Como confirmo se um carrinho serve numa pista?", "Compare as medidas e a compatibilidade indicada pelo fabricante da pista."],
        match: { categories: ["brinquedos"], name: /\b(carrinhos?|carros?|hot wheels|matchbox|veiculo telecomandado|toy cars?|diecast|monster trucks?|toyota|jeep)\b/ },
      },
      {
        slug: "jogos-educativos", label: "Jogos educativos e LEGO", query: "jogos educativos e LEGO",
        intro: "Encontre jogos de memória, puzzles e conjuntos de construção para brincar em casa.",
        tip: "Compare o número de jogadores, o tempo de cada partida e a idade recomendada. Nos conjuntos de construção, confira o número e o tamanho das peças.",
        faq: ["Um jogo de construção é adequado para brincar em família?", "Confira a idade indicada e o nível de dificuldade. Um conjunto com poucas peças pode ser mais fácil de montar em conjunto."],
        match: { categories: ["brinquedos"], name: /\b(lego|puzzles?|quebra cabecas|jogos? educativos?|jogos? de memoria|blocos? de construcao|building blocks?)\b/ },
      },
    ],
  },
  {
    slug: "cuidados-femininos", label: "Cuidados femininos", query: "artigos de cuidados femininos",
    intro: "Consulte artigos de higiene menstrual e testes de gravidez. Compare formatos, unidades por embalagem e instruções do fabricante antes da compra.",
    tip: "Ao receber o produto, confirme que a embalagem está selada e dentro do prazo. Guarde e use apenas como indicado pelo fabricante.",
    faq: ["Onde encontro as instruções de utilização?", "Consulte o folheto ou rótulo da embalagem. Para dúvidas de saúde ou de interpretação de resultados, fale com um profissional de saúde."],
    match: { categories: ["cuidados-femininos", "higiene-feminina"] },
    topics: [
      {
        slug: "higiene-menstrual", label: "Higiene menstrual", query: "produtos de higiene menstrual",
        intro: "Compare pensos higiénicos, tampões e copos menstruais por formato, tamanho e quantidade por embalagem.",
        tip: "Leia as instruções de troca ou limpeza do fabricante. Para comparar embalagens descartáveis, divida o preço pela quantidade de unidades.",
        faq: ["O que devo verificar num penso reutilizável?", "Confirme as dimensões, as indicações de lavagem e secagem e como se prende à roupa interior."],
        match: { name: /\b(pensos? higienicos?|absorventes? menstruais?|copos? menstruais?|tampoes? (?:higienicos?|menstruais?))\b/ },
      },
      {
        slug: "testes-de-gravidez", label: "Testes de gravidez", query: "testes de gravidez",
        intro: "Compare formatos de teste de gravidez, o número de testes por caixa e as instruções incluídas na embalagem.",
        tip: "Verifique a validade, o momento de utilização e o intervalo de leitura indicados no folheto. Se o resultado suscitar dúvidas, procure aconselhamento de saúde.",
        faq: ["Onde vejo quando devo ler o resultado?", "No folheto do modelo. Siga o intervalo indicado e não interprete o teste depois desse período."],
        match: { name: /\b(testes? (?:de )?gravidez|teste hcg)\b/ },
      },
    ],
  },
];

export function resolveShoppingGuide(slug: string, segments: readonly string[] = []) {
  const hub = shoppingGuides.find((entry) => entry.slug === slug);
  if (!hub || segments.length > 1) return null;
  const topic = segments.length ? hub.topics.find((entry) => entry.slug === segments[0]) : undefined;
  if (segments.length && !topic) return null;
  return { hub, topic, guide: topic ?? hub, path: `/${hub.slug}${topic ? `/${topic.slug}` : ""}` };
}

type ShoppingProduct = { name: string; price: number; categories?: { slug: string } | null };
type Destination = NonNullable<ReturnType<typeof resolveShoppingGuide>>;

export function shoppingGuideProducts<T extends ShoppingProduct>(destination: Destination, products: readonly T[]) {
  const rules = destination.topic ? [destination.topic.match] : [destination.hub.match, ...destination.hub.topics.map((topic) => topic.match)];
  return products.filter((product) => {
    if (!Number.isFinite(product.price) || product.price <= 0) return false;
    const name = product.name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ");
    return rules.some((rule) =>
      (!rule.categories || rule.categories.includes(product.categories?.slug ?? "")) &&
      (!rule.name || rule.name.test(name))
    );
  });
}
