import type { Request, Response } from 'express';
import { createApp } from '../src/main';

let handlerPromise: Promise<(req: Request, res: Response) => unknown> | undefined;

async function getHandler(): Promise<(req: Request, res: Response) => unknown> {
  if (!handlerPromise) {
    handlerPromise = createApp().then(async (app) => {
      await app.init();
      app.enableShutdownHooks();
      return app.getHttpAdapter().getInstance() as (req: Request, res: Response) => unknown;
    });
  }
  return handlerPromise;
}

export default async function handler(req: Request, res: Response): Promise<void> {
  const appHandler = await getHandler();
  appHandler(req, res);
}
