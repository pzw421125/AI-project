import CryptoJS from 'crypto-js'

// PBKDF2 迭代次数：兼顾安全与小程序端解密速度
const PBKDF2_ITERATIONS = 10000
const KEY_SIZE = 256 / 32
const SALT_SIZE = 16
const IV_SIZE = 16

/** 生成随机 hex 字符串（不依赖 crypto-js 的安全随机实现，小程序端无 Web Crypto 时可正常工作） */
const randomHex = (size: number): string => {
  let hex = ''
  for (let i = 0; i < size; i += 1) {
    const byte = Math.floor(Math.random() * 256)
    hex += (byte < 16 ? '0' : '') + byte.toString(16)
  }
  return hex
}

/** 生成随机盐（hex 字符串） */
export function generateSalt(): string {
  return randomHex(SALT_SIZE)
}

/** 用主密码 + 盐派生 AES 密钥（hex 字符串） */
export function deriveKey(password: string, saltHex: string): string {
  return CryptoJS.PBKDF2(password, CryptoJS.enc.Hex.parse(saltHex), {
    keySize: KEY_SIZE,
    iterations: PBKDF2_ITERATIONS,
    hasher: CryptoJS.algo.SHA256
  }).toString(CryptoJS.enc.Hex)
}

/** AES-256-CBC 加密，返回 iv 与密文（均为 hex） */
export function encryptText(plain: string, keyHex: string): { iv: string; data: string } {
  const key = CryptoJS.enc.Hex.parse(keyHex)
  const iv = CryptoJS.enc.Hex.parse(randomHex(IV_SIZE))
  const encrypted = CryptoJS.AES.encrypt(plain, key, {
    iv,
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7
  })
  return {
    iv: iv.toString(CryptoJS.enc.Hex),
    data: encrypted.ciphertext.toString(CryptoJS.enc.Hex)
  }
}

/** 解密 AES-256-CBC 密文；密码错误时通常抛出异常或返回空串 */
export function decryptText(dataHex: string, ivHex: string, keyHex: string): string {
  const key = CryptoJS.enc.Hex.parse(keyHex)
  const iv = CryptoJS.enc.Hex.parse(ivHex)
  const cipherParams = CryptoJS.lib.CipherParams.create({
    ciphertext: CryptoJS.enc.Hex.parse(dataHex)
  })
  const decrypted = CryptoJS.AES.decrypt(cipherParams, key, {
    iv,
    mode: CryptoJS.mode.CBC,
    padding: CryptoJS.pad.Pkcs7
  })
  return decrypted.toString(CryptoJS.enc.Utf8)
}
