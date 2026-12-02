import type { NextFunction, Request, Response } from "express";

import pool from "../config/db.js";
import redisClient from "../config/redis.js";

import { validateUrl } from "../utils/urlValidator.js";
import { base62Encode } from "../utils/base62Encoder.js";

const CUSTOM_ALIAS_REGEX = /^[a-zA-Z0-9_-]{3,50}$/;
const RESERVED_ALIASES = new Set(["api"]);

export default async function shortenUrl(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    // Get raw URL, optional custom alias, and optional expiration from request body
    const { url, customAlias, expiresAt } = req.body;

    // Keep non-string input out of the URL validator. Empty strings are
    // intentionally validated below so its user-facing error is returned.
    if (typeof url !== "string") {
      return res.status(400).json({
        success: false,
        error: "URL can't be empty",
      });
    }

    // Validate and normalize the URL
    const validation = validateUrl(url);

    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        error: validation.error,
      });
    }

    // Validate optional expiration date
    let expirationDate: Date | null = null;

    if (expiresAt !== undefined && expiresAt !== null && expiresAt !== "") {
      expirationDate = new Date(expiresAt);

      if (Number.isNaN(expirationDate.getTime())) {
        return res.status(400).json({
          success: false,
          error: "Invalid expiration date",
        });
      }

      if (expirationDate.getTime() <= Date.now()) {
        return res.status(400).json({
          success: false,
          error: "Expiration date must be in the future",
        });
      }
    }

    // Validate optional custom alias
    let customShortCode: string | null = null;

    if (customAlias !== undefined && customAlias !== null && customAlias !== "") {
      if (typeof customAlias !== "string") {
        return res.status(400).json({
          success: false,
          error: "Custom URL must be a string",
        });
      }

      const trimmedAlias = customAlias.trim();

      if (trimmedAlias.length > 0) {
        if (!CUSTOM_ALIAS_REGEX.test(trimmedAlias)) {
          return res.status(400).json({
            success: false,
            error:
              "Custom URL must be 3-50 characters and contain only letters, numbers, hyphens, or underscores",
          });
        }

        if (RESERVED_ALIASES.has(trimmedAlias.toLowerCase())) {
          return res.status(409).json({
            success: false,
            error: "Custom url already taken",
          });
        }

        const existingResult = await pool.query(
          `SELECT 1 FROM urls WHERE short_code = $1 LIMIT 1`,
          [trimmedAlias],
        );

        if ((existingResult.rowCount ?? 0) > 0) {
          return res.status(409).json({
            success: false,
            error: "Custom url already taken",
          });
        }

        customShortCode = trimmedAlias;
      }
    }

    const originalUrl = validation.url;
    const userId = req.user.sub;

    let shortCode: string;
    let insertResult;

    if (customShortCode) {
      shortCode = customShortCode;
      insertResult = await pool.query(
        `
          INSERT INTO urls (
            long_url,
            user_id,
            short_code,
            expires_at
          )
          VALUES ($1, $2, $3, $4)
          RETURNING id, created_at, expires_at
        `,
        [originalUrl, userId, shortCode, expirationDate],
      );
    } else {
      /*
       * Get the next ID from the PostgreSQL sequence.
       *
       * This gives us the ID that PostgreSQL will use for the
       * next inserted row.
       */
      const sequenceResult = await pool.query(
        `SELECT nextval('urls_id_seq') AS id`,
      );

      const id = sequenceResult.rows[0].id;

      // Convert the ID into our Base62 short code
      shortCode = base62Encode(id);

      /*
       * Insert everything at once.
       *
       * We already know the ID and short code, so short_code
       * can remain NOT NULL.
       */
      insertResult = await pool.query(
        `
          INSERT INTO urls (
            id,
            long_url,
            user_id,
            short_code,
            expires_at
          )
          VALUES ($1, $2, $3, $4, $5)
          RETURNING id, created_at, expires_at
        `,
        [id, originalUrl, userId, shortCode, expirationDate],
      );
    }

    const urlRow = insertResult.rows[0];

    if (!urlRow) {
      throw new Error("Failed to create URL");
    }

    // Keep create-side cache entries compatible with the redirect cache reader.
    const cacheData = {
      id: urlRow.id,
      long_url: originalUrl,
      expires_at: urlRow.expires_at,
    };

    if (expirationDate) {
      const secondsUntilExpiry = Math.ceil(
        (expirationDate.getTime() - Date.now()) / 1000,
      );

      const ttlSeconds = Math.min(86400, secondsUntilExpiry);

      if (ttlSeconds > 0) {
        await redisClient.set(
          `url:${shortCode}`,
          JSON.stringify(cacheData),
          {
            EX: ttlSeconds,
          },
        );
      }
    } else {
      // No expiration → normal cache entry
      await redisClient.set(
        `url:${shortCode}`,
        JSON.stringify(cacheData),
      );
    }

    // URL successfully shortened
    // Development-only short-link base URL. A public domain will be configured
    // when the application is deployed.
    const appBaseUrl = "http://localhost:3000";

    return res.status(201).json({
      success: true,
      data: {
        shortCode,
        shortUrl: `${appBaseUrl}/${shortCode}`,
        originalUrl,
        createdAt: urlRow.created_at,
        expiresAt: urlRow.expires_at,
      },
    });
  } catch (error) {
    if ((error as { code?: string })?.code === "23505") {
      return res.status(409).json({
        success: false,
        error: "Custom url already taken",
      });
    }

    console.error(error);
    return next(error);
  }
}