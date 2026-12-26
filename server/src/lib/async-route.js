/** Express 4 里自动捕获 async 处理函数的异常，统一交给 next(err) */
export function asyncRoute(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/** 业务错误：带 HTTP 状态码与错误码，安全地返回给前端 { error, code } */
export class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
