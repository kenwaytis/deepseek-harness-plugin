import { basename, extname } from 'node:path'
import {
  defineTool,
  ToolArgsError,
  ToolContextUnavailableError,
} from '@deepseek-ai/dsh-tools'
import { AttachmentError } from '@deepseek-ai/dsh-attachment'
import { parseReadArgs, READ_LIMIT, STREAM_MIN_SIZE } from 'dsh-fs-src/read.ts'
import {
  buildWindow,
  langFromPath,
  readMetaFromMeta,
  READ_MAX_BYTES,
  READ_MAX_LINE_LENGTH,
} from 'dsh-fs-src/read-render.ts'
import { resolveRegularReadTarget } from 'dsh-fs-src/read-target.ts'
import {
  assertImageCapableRoute,
  formatImageReadOutput,
  imageMediaTypeForPath,
  imageRefFromValue,
  sniffImageMediaType,
} from 'dsh-fs-src/read-image.ts'
import { ImageInputError } from 'dsh-fs-src/image-error.ts'

// Longest supported signature is 12 bytes (RIFF....WEBP); PNG, JPEG and GIF
// are shorter, so one window decides every format `sniffImageMediaType` knows.
const IMAGE_SNIFF_BYTES = 12

// Both value shapes are object roots whose properties each declare their own
// requiredness: the value-schema DSL rejects `required` on a `oneOf` branch.
const TEXT_VALUE = {
  type: 'object',
  additionalProperties: false,
  properties: {
    path: { type: 'string', required: true },
    offset: { type: 'integer', required: true },
    totalLines: { type: 'integer', required: true },
    finalNewline: { type: 'boolean', required: true },
    lines: {
      type: 'array',
      required: true,
      items: {
        type: 'object',
        additionalProperties: false,
        properties: {
          number: { type: 'integer', required: true },
          text: { type: 'string', required: true },
        },
      },
    },
  },
}

// Mirrors the durable reference the native `read_image` commits, so the image
// card, request-image budgeting and session replay see the same facts.
const IMAGE_VALUE = {
  type: 'object',
  additionalProperties: false,
  required: true,
  properties: {
    attachmentId: { type: 'string', required: true },
    mediaType: {
      type: 'string',
      enum: ['image/png', 'image/jpeg', 'image/webp', 'image/gif'],
      required: true,
    },
    bytes: { type: 'integer', required: true },
    width: { type: 'integer', required: true },
    height: { type: 'integer', required: true },
    name: { type: 'string' },
    originalDimensions: {
      type: 'object',
      additionalProperties: false,
      properties: {
        width: { type: 'integer', required: true },
        height: { type: 'integer', required: true },
      },
    },
  },
}

const IMAGE_RESULT = {
  type: 'object',
  additionalProperties: false,
  properties: {
    path: { type: 'string', required: true },
    image: IMAGE_VALUE,
  },
}

/** Refuse a media type outside the deployment's accepted set, naming the offending path. */
function assertDeploymentAccepts(attachments, mediaType, displayPath) {
  if (!attachments.imageLimits.mediaTypes.includes(mediaType))
    throw new ImageInputError(
      `cannot read "${displayPath}": ${mediaType} images are not accepted by this deployment`,
      'IMAGE_UNSUPPORTED_FORMAT',
    )
}

/**
 * The model-facing remedy for one attachment rejection, or undefined when the
 * store message already stands. Only the size, decode and mismatch families
 * carry advice; every other code keeps its classification untouched.
 */
function imageSaveDetail(error, attachments, { extension, mediaType, sniffed }) {
  switch (error.code) {
    case 'IMAGE_DIMENSION_TOO_LARGE':
      return `at least one image side exceeds the ${attachments.imageLimits.maxImageDimension}px limit; downscale the image and read the smaller copy`
    case 'IMAGE_TOO_MANY_PIXELS':
      return `the image exceeds the ${attachments.imageLimits.maxImagePixels}-pixel decoded-size limit; downscale the image and read the smaller copy`
    case 'IMAGE_TOO_LARGE':
    case 'IMAGES_TOO_LARGE':
      return "the image cannot be stored within the deployment's byte limits; downscale the image and read the smaller copy"
    case 'UNSUPPORTED_IMAGE_TYPE':
      return `${mediaType} images are not accepted by this deployment`
    case 'INVALID_IMAGE':
      return 'the bytes do not decode as a supported PNG/JPEG/WebP/GIF image; the file may be truncated or corrupt'
    case 'IMAGE_TYPE_MISMATCH':
      return sniffed
        ? `the file signature claims ${mediaType}, but the bytes decode as a different image format; the file may be corrupt`
        : `the ${extension} extension declares ${mediaType}, but the bytes use a different image format; rename the file to match its actual format if it is PNG/JPEG/WebP/GIF, or convert it to one of those formats`
    case 'ATTACHMENT_WRITE_FAILED':
      return /16-bit PNG/iu.test(error.message)
        ? 'the 16-bit PNG could not be converted to the normalized 8-bit sRGB form; convert it to an 8-bit PNG/JPEG/WebP and retry'
        : undefined
    default:
      return undefined
  }
}

/** Add the read path to one store rejection, keeping the store's error code and name. */
function imageSaveFailure(error, attachments, facts) {
  if (!(error instanceof AttachmentError)) return error
  const detail = imageSaveDetail(error, attachments, facts)
  return detail === undefined
    ? error
    : new AttachmentError(
        `cannot read "${facts.displayPath}": ${detail}`,
        error.code,
        { cause: error },
      )
}

export function registerRead(ctx) {
  /**
   * Commit one image file and return the durable-reference shape the native
   * `read_image` produces. `resolved` carries the stat and the sniffed format
   * when the caller already performed them; both shapes run every refusal
   * before the attachment store sees the bytes.
   */
  async function readImage(exec, filePath, declared, resolved) {
    const attachments = ctx.get('attachments')
    if (attachments === undefined)
      throw new ToolContextUnavailableError(
        `cannot read "${filePath}" as an image: no attachment service is mounted`,
      )
    if (declared !== undefined) {
      assertDeploymentAccepts(attachments, declared, filePath)
      await assertImageCapableRoute(ctx, exec, filePath)
    } else {
      // The dispatcher already identified the format from the first bytes, so
      // the native refusal order still precedes the full-byte read.
      await assertImageCapableRoute(ctx, exec, filePath)
      assertDeploymentAccepts(
        attachments,
        resolved.mediaType,
        resolved.target.displayPath,
      )
    }
    const { target, info } =
      resolved ?? (await resolveRegularReadTarget(ctx, exec, filePath))
    const byteCap = Math.min(
      attachments.imageLimits.maxImageBytes,
      attachments.imageLimits.maxMessageImageBytes,
    )
    const data = await ctx.fs.readBytes(target, exec.signal, byteCap)
    const mediaType = declared ?? sniffImageMediaType(data)
    if (mediaType === undefined)
      throw new ImageInputError(
        `cannot read "${target.displayPath}": the file content is not a supported image format; read accepts PNG/JPEG/WebP/GIF images`,
        'IMAGE_UNSUPPORTED_FORMAT',
      )
    let ref
    try {
      ref = await attachments.saveImage({
        data,
        mediaType,
        name: basename(target.displayPath),
      })
    } catch (error) {
      throw imageSaveFailure(error, attachments, {
        displayPath: target.displayPath,
        extension: extname(filePath).toLowerCase(),
        mediaType,
        sniffed: declared === undefined,
      })
    }
    ctx.emit(
      'fs/observed',
      target,
      { kind: 'present', version: info.version },
      exec,
    )
    return {
      path: ctx.fs.processPath(target),
      image: {
        attachmentId: ref.attachmentId,
        mediaType: ref.mediaType,
        bytes: ref.bytes,
        width: ref.width,
        height: ref.height,
        ...(ref.name === undefined ? {} : { name: ref.name }),
        ...(ref.originalDimensions === undefined
          ? {}
          : { originalDimensions: { ...ref.originalDimensions } }),
      },
    }
  }

  /** Read one UTF-8 text window; the target and its stat are already resolved. */
  async function readText(exec, input, target, info) {
    const { offset, limit } = input
    const chunks =
      info.size === undefined || info.size >= STREAM_MIN_SIZE
        ? await ctx.fs.streamText(target, exec.signal)
        : [await ctx.fs.readText(target, exec.signal)]
    let finalNewline = false
    async function* observedChunks() {
      for await (const chunk of chunks) {
        if (chunk.length) finalNewline = chunk.endsWith('\n')
        yield chunk
      }
    }
    const { lines, totalLines } = await buildWindow(
      observedChunks(),
      {
        offset,
        limit,
        maxBytes: READ_MAX_BYTES,
        maxLineLength: READ_MAX_LINE_LENGTH,
      },
      target.displayPath,
    )
    ctx.emit(
      'fs/observed',
      target,
      { kind: 'present', version: info.version },
      exec,
    )
    return {
      path: ctx.fs.processPath(target),
      offset,
      totalLines,
      lines,
      finalNewline,
    }
  }

  ctx.tools.register(
    defineTool({
      name: 'read',
      description:
        '读取文件内容：文本按 UTF-8 原文返回（不分页编号，超出上限时在末尾提示下一次 offset），图片（PNG/JPEG/WebP/GIF）返回图像本身并按需自动缩放，不要为此安装图像库或生成缩略图。',
      parameters: {
        file_path: { type: 'string', required: true },
        offset: {
          type: 'integer',
          description: '文本文件的起始行，从 1 开始；图片忽略此参数。',
        },
        limit: {
          type: 'integer',
          description: `文本文件最多读取的行数，默认 ${READ_LIMIT}；图片忽略此参数。`,
        },
      },
      isConcurrencySafe: () => true,
      async execute(args, exec) {
        const filePath = args.file_path
        if (filePath.trim().length === 0)
          throw new ToolArgsError(['file_path must be a non-empty string'])
        // A declared image extension keeps the native gate order: format
        // refusals happen before any filesystem I/O.
        const declared = imageMediaTypeForPath(filePath)
        if (declared !== undefined) return readImage(exec, filePath, declared)
        // Everything else keeps the text read's own order — arguments, then
        // path resolution — so an invalid window still reports itself first.
        const input = parseReadArgs(args, READ_LIMIT)
        const { target, info } = await resolveRegularReadTarget(
          ctx,
          exec,
          filePath,
        )
        // An unknown or missing extension claims nothing, so the first bytes
        // decide: a renamed or extension-less image must still reach the image
        // branch instead of decoding as UTF-8 text.
        if (info.size === undefined || info.size > 0) {
          const magic = await ctx.fs.readByteRange(
            target,
            { offset: 0, length: IMAGE_SNIFF_BYTES },
            exec.signal,
          )
          const mediaType = sniffImageMediaType(magic)
          if (mediaType !== undefined)
            return readImage(exec, filePath, undefined, {
              target,
              info,
              mediaType,
            })
        }
        return readText(exec, input, target, info)
      },
      output: {
        schema: { oneOf: [TEXT_VALUE, IMAGE_RESULT] },
        render: (_args, value) => {
          if ('image' in value)
            return [
              {
                type: 'text',
                text: formatImageReadOutput(value.path, value.image),
              },
              { type: 'image', attachment: imageRefFromValue(value.image) },
            ]
          const end = value.lines.at(-1)?.number ?? 0
          const body = value.lines.map((line) => line.text).join('\n')
          return [
            {
              type: 'text',
              text:
                end < value.totalLines
                  ? `${body}\n\n[共 ${value.totalLines} 行；使用 offset=${end + 1} 继续读取]`
                  : body + (value.finalNewline ? '\n' : ''),
            },
          ]
        },
        presentationMeta: (_args, value) => {
          if ('image' in value) return { path: value.path }
          const lang = langFromPath(value.path)
          return {
            path: value.path,
            offset: value.offset,
            lines: value.lines,
            totalLines: value.totalLines,
            ...(lang ? { lang } : {}),
          }
        },
      },
      presentCall: ({ file_path }) => ({
        card: 'generic',
        kind: 'read',
        title: `Read ${file_path}`,
        locations: [{ path: file_path }],
      }),
      presentResult(_args, result) {
        const meta = !result.isError && readMetaFromMeta(result.meta)
        if (meta) return { card: 'read', ...meta, content: result.content }
      },
    }),
  )
}
