import { EventEmitter } from 'node:events';
import type { Express } from 'express';

export interface MockResponseResult {
  status: number;
  body: any;
  headers: Record<string, string>;
}

/**
 * Invokes an Express application directly in-memory without binding a TCP socket.
 */
export function invokeExpressApp(
  app: Express,
  options: {
    method: 'GET' | 'POST' | 'PUT' | 'DELETE';
    url: string;
    headers?: Record<string, string>;
    body?: unknown;
  }
): Promise<MockResponseResult> {
  return new Promise((resolve, reject) => {
    const normalizedHeaders: Record<string, string> = {};
    for (const [k, v] of Object.entries(options.headers || {})) {
      normalizedHeaders[k.toLowerCase()] = v;
    }

    const rawBody = options.body !== undefined ? JSON.stringify(options.body) : '';
    if (options.body !== undefined && !normalizedHeaders['content-type']) {
      normalizedHeaders['content-type'] = 'application/json';
      normalizedHeaders['content-length'] = String(Buffer.byteLength(rawBody));
    }

    const req = new EventEmitter() as any;
    req.method = options.method;
    req.url = options.url;
    req.originalUrl = options.url;
    req.headers = normalizedHeaders;
    req.socket = { remoteAddress: '127.0.0.1' };
    req.connection = req.socket;
    req.httpVersion = '1.1';
    req.body = options.body;
    req.readable = true;
    req.pipe = () => req;
    req.pause = () => req;
    req.resume = () => req;
    req.unpipe = () => req;
    req.read = () => null;
    // Pre-parsed body bypasses body-parser stream wait if _body is marked true
    if (options.body !== undefined) {
      req._body = true;
    }

    const resHeaders: Record<string, string> = {};
    const chunks: Buffer[] = [];
    const res = new EventEmitter() as any;
    res.statusCode = 200;
    res.locals = {};
    res.headersSent = false;
    res.setHeader = (name: string, value: string | string[]) => {
      resHeaders[name.toLowerCase()] = Array.isArray(value) ? value.join(', ') : String(value);
      return res;
    };
    res.getHeader = (name: string) => resHeaders[name.toLowerCase()];
    res.removeHeader = (name: string) => {
      delete resHeaders[name.toLowerCase()];
    };
    res.writeHead = (statusCode: number, headers?: Record<string, string>) => {
      res.statusCode = statusCode;
      if (headers) {
        for (const [k, v] of Object.entries(headers)) {
          res.setHeader(k, v);
        }
      }
      return res;
    };
    res.status = (code: number) => {
      res.statusCode = code;
      return res;
    };
    res.write = (chunk: any) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      return true;
    };
    res.end = (chunk?: any) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      res.headersSent = true;
      const text = Buffer.concat(chunks).toString('utf8');
      let parsed: any = text;
      try {
        parsed = text ? JSON.parse(text) : {};
      } catch {
        parsed = text;
      }
      resolve({
        status: res.statusCode,
        body: parsed,
        headers: resHeaders,
      });
      res.emit('finish');
      return res;
    };
    res.json = (data: unknown) => {
      res.setHeader('content-type', 'application/json');
      return res.end(JSON.stringify(data));
    };
    res.send = (data: unknown) => {
      if (typeof data === 'object' && data !== null && !Buffer.isBuffer(data)) {
        return res.json(data);
      }
      return res.end(data);
    };

    try {
      (app as any)(req, res, (err?: Error) => {
        if (err) reject(err);
      });
    } catch (err) {
      reject(err);
    }
  });
}
