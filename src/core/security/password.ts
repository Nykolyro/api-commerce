import { argon2, randomBytes, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const argon2Async = promisify(argon2);

// Paramètres argon2id recommandés par l'OWASP.
const PARAMS = { memory: 19_456, passes: 2, parallelism: 1, tagLength: 32 };

const PHC =
  /^\$argon2id\$v=19\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/;

const toBase64 = (buffer: Buffer) =>
  buffer.toString("base64").replace(/=+$/, "");

/** Renvoie le hachage au format PHC standard : `$argon2id$v=19$m=…,t=…,p=…$sel$hash`. */
export async function hashPassword(password: string): Promise<string> {
  const nonce = randomBytes(16);
  const hash = await argon2Async("argon2id", {
    message: password,
    nonce,
    ...PARAMS,
  });
  const { memory, passes, parallelism } = PARAMS;
  return `$argon2id$v=19$m=${memory},t=${passes},p=${parallelism}$${toBase64(nonce)}$${toBase64(hash)}`;
}

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const match = PHC.exec(stored);
  if (!match) return false;
  const [, memory, passes, parallelism, nonce, hash] =
    match as unknown as string[];

  const expected = Buffer.from(hash!, "base64");
  const actual = await argon2Async("argon2id", {
    message: password,
    nonce: Buffer.from(nonce!, "base64"),
    memory: Number(memory),
    passes: Number(passes),
    parallelism: Number(parallelism),
    tagLength: expected.length,
  });
  return timingSafeEqual(actual, expected);
}
