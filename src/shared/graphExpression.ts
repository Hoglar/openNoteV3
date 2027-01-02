// A small arithmetic grammar. Input is never evaluated as JavaScript.
type Curve = (x: number) => number;
const functions = new Map<string, Curve>([
  ['sin', Math.sin], ['cos', Math.cos], ['tan', Math.tan], ['abs', Math.abs],
  ['sqrt', Math.sqrt], ['exp', Math.exp], ['ln', Math.log],
]);

export function parseExpression(source: string): Curve {
  if (source.length > 160) throw new Error('Use up to 160 characters per function.');
  const tokens = source.match(/\d+\.?\d*|\.\d+|[a-zA-Z]+|\S/g) ?? [];
  let index = 0;
  function take(token: string) {
    if (tokens[index] !== token) return false;
    index++;
    return true;
  }
  function group() {
    if (!take('(')) throw new Error('Expected “(” after a function name.');
    const inside = sum();
    if (!take(')')) throw new Error('Expected “)”. Use * for multiplication.');
    return inside;
  }
  function atom(): Curve {
    if (tokens[index] === '(') return group();
    const token = tokens[index++];
    if (token === 'x') return x => x;
    if (token === 'pi') return () => Math.PI;
    if (token === 'e') return () => Math.E;
    const fn = functions.get(token);
    if (fn) {
      const input = group();
      return x => fn(input(x));
    }
    const value = Number(token);
    if (!Number.isFinite(value)) throw new Error('Expected a number, x or a function such as sin(x).');
    return () => value;
  }
  // Unary minus binds less tightly than ^. Powers associate to the right.
  function power(): Curve {
    if (take('+')) return power();
    if (take('-')) {
      const arg = power();
      return x => -arg(x);
    }
    const base = atom();
    if (!take('^')) return base;
    const exponent = power();
    return x => base(x) ** exponent(x);
  }
  function product(): Curve {
    let result = power();
    while (tokens[index] === '*' || tokens[index] === '/') {
      const multiply = tokens[index++] === '*';
      const left = result, right = power();
      result = multiply ? x => left(x) * right(x) : x => left(x) / right(x);
    }
    return result;
  }
  function sum(): Curve {
    let result = product();
    while (tokens[index] === '+' || tokens[index] === '-') {
      const add = tokens[index++] === '+';
      const left = result, right = product();
      result = add ? x => left(x) + right(x) : x => left(x) - right(x);
    }
    return result;
  }
  const curve = sum();
  if (index < tokens.length) throw new Error('Expected an operator. Use * for multiplication.');
  return curve;
}
