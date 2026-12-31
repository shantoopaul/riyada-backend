import type { RequestHandler } from "express";

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    success: false,
    statusCode: 404,
    message: `Cannot get Path:'${req.url}'`,
    errorMessages: [{ path: req.url, message: `Cannot get Path:'${req.url}'` }],
  });
};
