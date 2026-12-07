const anchors = [[10_000, 16_000], [15_000, 19_000], [150_000, 200_000]];

export function roquePrice(cost) {
  if (!Number.isSafeInteger(cost) || cost <= 0) throw new TypeError("Indique um custo em Kz, inteiro e positivo.");

  const next = anchors.findIndex(([amount]) => cost <= amount);
  let price;
  if (next <= 0) {
    const [amount, sell] = next === 0 ? anchors[0] : anchors.at(-1);
    price = cost * (sell / amount);
  } else {
    const [lower, lowerSell] = anchors[next - 1];
    const [upper, upperSell] = anchors[next];
    const weight = (cost - lower) / (upper - lower);
    price = cost * ((1 - weight) * (lowerSell / lower) + weight * (upperSell / upper));
  }

  const step = price < 100_000 ? 1_000 : price < 200_000 ? 5_000 : 10_000;
  const sell = Math.ceil(price / step - 1e-10) * step;
  if (!Number.isSafeInteger(sell) || sell <= cost) throw new RangeError("Preço de venda fora do intervalo suportado.");
  return sell;
}
