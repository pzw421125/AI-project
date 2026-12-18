// 计算器表达式解析：支持 + - × ÷、括号、百分号，不使用 eval

const OPERATORS = '+-×÷'

type OperatorValue = '+' | '-' | '*' | '/'

type Token =
  | { type: 'number'; value: number }
  | { type: 'operator'; value: OperatorValue }
  | { type: 'lparen' }
  | { type: 'rparen' }
  | { type: 'percent' }

export interface EvalSuccess {
  ok: true
  value: string
}

export interface EvalFailure {
  ok: false
  error: string
}

export type EvalResult = EvalSuccess | EvalFailure

const ERROR_EMPTY = '请先输入算式'
const ERROR_INCOMPLETE = '算式不完整，请检查输入'
const ERROR_PAREN_UNCLOSED = '括号没有闭合，请检查输入'
const ERROR_PAREN_MISMATCH = '括号不匹配，请检查输入'

const isDigit = (char: string): boolean => char >= '0' && char <= '9'

const toOperator = (char: string): OperatorValue | null => {
  if (char === '+') return '+'
  if (char === '-') return '-'
  if (char === '×' || char === '*') return '*'
  if (char === '÷' || char === '/') return '/'
  return null
}

/** 数字格式化：抹掉浮点误差，过大或过小时改用科学计数法 */
const formatNumber = (value: number): string => {
  const rounded = Math.round(value * 1e10) / 1e10
  if (rounded === 0) return '0'
  const text = String(rounded)
  if (text.indexOf('e') > -1) {
    return rounded
      .toExponential(8)
      .replace(/(\.\d*?)0+e/, '$1e')
      .replace(/\.e/, 'e')
  }
  return text
}

type TokenResult = { tokens: Token[] } | { error: string }

const tokenize = (input: string): TokenResult => {
  const tokens: Token[] = []
  let index = 0

  while (index < input.length) {
    const char = input[index]

    if (char === ' ') {
      index += 1
      continue
    }

    if (isDigit(char) || char === '.') {
      let text = ''
      let dots = 0
      while (index < input.length && (isDigit(input[index]) || input[index] === '.')) {
        if (input[index] === '.') dots += 1
        text += input[index]
        index += 1
      }
      if (dots > 1 || text === '.') {
        return { error: '小数点格式有误，请检查输入' }
      }
      tokens.push({ type: 'number', value: Number(text) })
      continue
    }

    const operator = toOperator(char)
    if (operator) {
      tokens.push({ type: 'operator', value: operator })
      index += 1
      continue
    }

    if (char === '(') {
      tokens.push({ type: 'lparen' })
      index += 1
      continue
    }

    if (char === ')') {
      tokens.push({ type: 'rparen' })
      index += 1
      continue
    }

    if (char === '%') {
      tokens.push({ type: 'percent' })
      index += 1
      continue
    }

    return { error: `无法识别的字符「${char}」` }
  }

  return { tokens }
}

/**
 * 递归下降解析：
 * expression := term (('+' | '-') term)*
 * term       := unary (('*' | '/') unary)*
 * unary      := ('+' | '-') unary | postfix
 * postfix    := primary ('%')*
 * primary    := number | '(' expression ')'
 */
class Parser {
  private pos = 0

  private readonly tokens: Token[]

  constructor(tokens: Token[]) {
    this.tokens = tokens
  }

  parse(): number {
    if (this.tokens.length === 0) throw new Error(ERROR_EMPTY)
    const value = this.parseExpression()
    if (this.pos < this.tokens.length) {
      const token = this.tokens[this.pos]
      if (token.type === 'rparen') throw new Error(ERROR_PAREN_MISMATCH)
      throw new Error(ERROR_INCOMPLETE)
    }
    return value
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos]
  }

  private parseExpression(): number {
    let value = this.parseTerm()
    for (;;) {
      const token = this.peek()
      if (!token || token.type !== 'operator') break
      if (token.value !== '+' && token.value !== '-') break
      this.pos += 1
      const right = this.parseTerm()
      value = token.value === '+' ? value + right : value - right
    }
    return value
  }

  private parseTerm(): number {
    let value = this.parseUnary()
    for (;;) {
      const token = this.peek()
      if (!token || token.type !== 'operator') break
      if (token.value !== '*' && token.value !== '/') break
      this.pos += 1
      const right = this.parseUnary()
      if (token.value === '*') {
        value *= right
      } else {
        if (right === 0) throw new Error('除数不能为零，请修改算式')
        value /= right
      }
    }
    return value
  }

  private parseUnary(): number {
    const token = this.peek()
    if (!token) throw new Error(ERROR_INCOMPLETE)
    if (token.type === 'operator' && (token.value === '+' || token.value === '-')) {
      this.pos += 1
      const value = this.parseUnary()
      return token.value === '-' ? -value : value
    }
    return this.parsePostfix()
  }

  private parsePostfix(): number {
    let value = this.parsePrimary()
    for (;;) {
      const token = this.peek()
      if (!token || token.type !== 'percent') break
      this.pos += 1
      value /= 100
    }
    return value
  }

  private parsePrimary(): number {
    const token = this.peek()
    if (!token) throw new Error(ERROR_INCOMPLETE)
    if (token.type === 'number') {
      this.pos += 1
      return token.value
    }
    if (token.type === 'lparen') {
      this.pos += 1
      const value = this.parseExpression()
      const next = this.peek()
      if (!next || next.type !== 'rparen') throw new Error(ERROR_PAREN_UNCLOSED)
      this.pos += 1
      return value
    }
    if (token.type === 'rparen') throw new Error('括号内缺少算式')
    if (token.type === 'percent') throw new Error(ERROR_INCOMPLETE)
    throw new Error(ERROR_INCOMPLETE)
  }
}

/** 校验括号是否成对 */
const checkParentheses = (tokens: Token[]): string | null => {
  let depth = 0
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i]
    if (token.type === 'lparen') depth += 1
    if (token.type === 'rparen') {
      depth -= 1
      if (depth < 0) return ERROR_PAREN_MISMATCH
    }
  }
  return depth > 0 ? ERROR_PAREN_UNCLOSED : null
}

/** 计算表达式，失败时返回友好错误文案 */
export const evaluateExpression = (raw: string): EvalResult => {
  const input = (raw || '').trim()
  if (!input) return { ok: false, error: ERROR_EMPTY }

  const tokenResult = tokenize(input)
  if ('error' in tokenResult) return { ok: false, error: tokenResult.error }

  const parenError = checkParentheses(tokenResult.tokens)
  if (parenError) return { ok: false, error: parenError }

  try {
    const value = new Parser(tokenResult.tokens).parse()
    if (!Number.isFinite(value)) {
      return { ok: false, error: '计算结果超出范围，请修改算式' }
    }
    return { ok: true, value: formatNumber(value) }
  } catch (error) {
    const message = error instanceof Error ? error.message : '算式解析失败，请检查输入'
    return { ok: false, error: message }
  }
}

/** 把紧凑的算式格式化成带空格的展示文案，如 900-75+63 → 900 - 75 + 63 */
export const formatExpression = (raw: string): string => {
  const compact = (raw || '').replace(/\s+/g, '')
  if (!compact) return ''

  let out = ''
  for (let i = 0; i < compact.length; i += 1) {
    const char = compact[i]
    const prev = out.replace(/\s+$/, '').slice(-1)

    if (char === '(') {
      if (prev && prev !== '(' && OPERATORS.indexOf(prev) === -1) out += ' × '
      out += '('
      continue
    }

    if (char === ')') {
      out = out.replace(/\s+$/, '')
      out += ')'
      continue
    }

    if (char === '%') {
      out = out.replace(/\s+$/, '')
      out += '%'
      continue
    }

    if (OPERATORS.indexOf(char) > -1) {
      const unary = char === '-' && (!prev || prev === '(' || OPERATORS.indexOf(prev) > -1)
      const keepSpace = out.length > 0 && /\s$/.test(out)
      out = out.replace(/\s+$/, '')
      if (unary) {
        out += keepSpace && prev !== '(' ? ' -' : '-'
      } else {
        out += ` ${char} `
      }
      continue
    }

    out += char
  }

  return out.replace(/\s+/g, ' ').trim()
}

/** 统计字符出现次数，用于括号输入校验 */
export const countChar = (raw: string, char: string): number => {
  let count = 0
  for (let i = 0; i < raw.length; i += 1) {
    if (raw[i] === char) count += 1
  }
  return count
}

/** 取表达式末尾连续的数字与小数点 */
export const tailNumber = (raw: string): string => {
  let index = raw.length
  while (index > 0 && (isDigit(raw[index - 1]) || raw[index - 1] === '.')) {
    index -= 1
  }
  return raw.slice(index)
}

export const isOperatorChar = (char: string): boolean => OPERATORS.indexOf(char) > -1
