// A small arithmetic parser. MV3 extension pages forbid eval(), and eval on
// model-written text would be unsafe anyway.
const FUNCS = {
  exp: Math.exp, sqrt: Math.sqrt, log: Math.log, log10: Math.log10, abs: Math.abs,
  round: Math.round, floor: Math.floor, ceil: Math.ceil, pow: Math.pow,
  min: Math.min, max: Math.max, sum: (...a) => a.reduce((x, y) => x + y, 0),
};
const CONSTS = { pi: Math.PI, e: Math.E };

export function evaluate(source) {
  const text = String(source).replace(/math\./gi, "");
  const tokens = text.match(/\d+(\.\d+)?([eE][+-]?\d+)?|[A-Za-z_]\w*|\*\*|\S/g) || [];
  let i = 0;
  const peek = () => tokens[i];
  const take = (t) => {
    if (tokens[i] !== t) throw new Error(`expected "${t}" but found "${tokens[i] ?? "end of expression"}"`);
    i++;
  };
  const expr = () => {
    let v = term();
    while (peek() === "+" || peek() === "-") v = tokens[i++] === "+" ? v + term() : v - term();
    return v;
  };
  const term = () => {
    let v = unary();
    while (["*", "/", "%"].includes(peek())) {
      const op = tokens[i++], r = unary();
      v = op === "*" ? v * r : op === "/" ? v / r : v % r;
    }
    return v;
  };
  const unary = () => (peek() === "-" ? (i++, -unary()) : power());
  const power = () => {
    const base = primary();
    if (peek() === "**" || peek() === "^") { i++; return base ** unary(); }
    return base;
  };
  const primary = () => {
    const t = tokens[i++];
    if (t === undefined) throw new Error("expression ended too early");
    if (/^\d/.test(t)) return Number(t);
    if (t === "(") { const v = expr(); take(")"); return v; }
    if (Object.hasOwn(FUNCS, t)) {
      take("(");
      const args = [];
      if (peek() !== ")") do { args.push(expr()); } while (peek() === "," && ++i);
      take(")");
      return FUNCS[t](...args);
    }
    if (Object.hasOwn(CONSTS, t)) return CONSTS[t];
    throw new Error(`unknown name "${t}". Functions: ${Object.keys(FUNCS).join(", ")}`);
  };
  const value = expr();
  if (i < tokens.length) throw new Error(`unexpected "${tokens[i]}"`);
  if (!Number.isFinite(value)) throw new Error("result is not a finite number");
  return value;
}
