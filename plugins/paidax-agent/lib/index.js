// plugins/paidax-agent/read.js
import { basename as basename2, extname as extname2 } from "node:path";
import {
  defineTool as defineTool3,
  ToolArgsError as ToolArgsError3,
  ToolContextUnavailableError as ToolContextUnavailableError2
} from "@deepseek-ai/dsh-tools";
import { AttachmentError as AttachmentError2 } from "@deepseek-ai/dsh-attachment";

// ../deepseek-harness/packages/fs/tool-fs/src/read.ts
import { ToolArgsError, defineTool } from "@deepseek-ai/dsh-tools";

// ../deepseek-harness/packages/fs/tool-fs/src/read-render.ts
import { FsError } from "@deepseek-ai/dsh-fs";
import { readLangHintForPath } from "@deepseek-ai/dsh-util-code-language";
var READ_MAX_LINE_LENGTH = 2e3;
var READ_MAX_BYTES = 50 * 1024;
function newAccumulator() {
  return { lines: [], totalLines: 0, outputBytes: 0, truncatedByBytes: false };
}
function truncateLine(line, maxLineLength) {
  return line.length > maxLineLength ? `${line.substring(0, maxLineLength)}... (line truncated to ${maxLineLength} chars)` : line;
}
function lineByteSize(line, currentLineCount) {
  return Buffer.byteLength(line, "utf8") + (currentLineCount > 0 ? 1 : 0);
}
function wantsNextLine(acc, request) {
  return !acc.truncatedByBytes && acc.totalLines + 1 >= request.offset && acc.lines.length < request.limit;
}
function consumeLine(acc, rawLine, request) {
  const wanted = wantsNextLine(acc, request);
  acc.totalLines += 1;
  if (!wanted) return;
  const text = truncateLine(rawLine, request.maxLineLength);
  const bytes = lineByteSize(text, acc.lines.length);
  if (acc.outputBytes + bytes > request.maxBytes) {
    acc.truncatedByBytes = true;
    return;
  }
  acc.outputBytes += bytes;
  acc.lines.push({ number: acc.totalLines, text });
}
function stripCarriageReturn(line) {
  return line.endsWith("\r") ? line.slice(0, -1) : line;
}
function finish(acc, request, displayPath) {
  if (!acc.truncatedByBytes && request.offset > acc.totalLines && !(acc.totalLines === 0 && request.offset === 1)) {
    throw new FsError(`offset ${request.offset} is out of range for "${displayPath}" (${acc.totalLines} lines)`, "FS_NOT_FOUND");
  }
  return { lines: acc.lines, totalLines: acc.totalLines, truncatedByBytes: acc.truncatedByBytes };
}
async function buildWindow(chunks, request, displayPath) {
  const acc = newAccumulator();
  const lineBufferCap = request.maxLineLength + 2;
  let lineBuffer = "";
  let lineHasText = false;
  let lineHasSlice = false;
  function appendToLineBuffer(chunk, start, end) {
    const stop = Math.min(end, start + lineBufferCap - lineBuffer.length);
    if (stop <= start || !wantsNextLine(acc, request)) return;
    if (start === 0 && stop === chunk.length) {
      lineBuffer += chunk;
    } else {
      lineBuffer += chunk.slice(start, stop);
      lineHasSlice = true;
    }
  }
  function flushLine() {
    const line = lineHasSlice ? Buffer.from(lineBuffer, "utf16le").toString("utf16le") : lineBuffer;
    consumeLine(acc, stripCarriageReturn(line), request);
    lineBuffer = "";
    lineHasSlice = false;
  }
  for await (const chunk of chunks) {
    let startPos = 0;
    let newlinePos;
    while ((newlinePos = chunk.indexOf("\n", startPos)) !== -1) {
      appendToLineBuffer(chunk, startPos, newlinePos);
      flushLine();
      lineHasText = false;
      startPos = newlinePos + 1;
    }
    appendToLineBuffer(chunk, startPos, chunk.length);
    if (startPos < chunk.length) lineHasText = true;
  }
  if (lineHasText) flushLine();
  return finish(acc, request, displayPath);
}
function isFileTextLine(value) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const { number, text } = value;
  return typeof number === "number" && Number.isInteger(number) && number >= 1 && typeof text === "string";
}
function readMetaFromMeta(meta) {
  if (typeof meta !== "object" || meta === null || Array.isArray(meta)) return void 0;
  const { path, offset, lines, totalLines, lang } = meta;
  if (typeof path !== "string" || typeof totalLines !== "number" || typeof offset !== "number") return void 0;
  if (!Number.isInteger(offset) || offset < 1) return void 0;
  if (!Number.isInteger(totalLines) || totalLines < 0) return void 0;
  if (!Array.isArray(lines) || !lines.every(isFileTextLine)) return void 0;
  if (lang !== void 0 && typeof lang !== "string") return void 0;
  let previous = offset - 1;
  for (const { number } of lines) {
    if (number <= previous || number > totalLines) return void 0;
    previous = number;
  }
  return { path, offset, lines, totalLines, ...lang === void 0 ? {} : { lang } };
}

// ../deepseek-harness/packages/fs/tool-fs/src/read-target.ts
import { FsError as FsError2 } from "@deepseek-ai/dsh-fs";

// ../deepseek-harness/packages/fs/tool-fs/src/session-cwd.ts
async function sessionResolveOptions(ctx, exec) {
  const cwd = exec.agent === void 0 ? void 0 : await ctx.workingDirectory.ensure(exec.agent, exec.signal);
  return { ...cwd !== void 0 ? { cwd } : {}, signal: exec.signal };
}

// ../deepseek-harness/packages/fs/tool-fs/src/read-target.ts
async function resolveRegularReadTarget(ctx, exec, requestedPath) {
  const target = await ctx.fs.resolve(requestedPath, await sessionResolveOptions(ctx, exec));
  const info = await ctx.fs.stat(target, exec.signal);
  if (info === void 0) {
    ctx.emit("fs/observed", target, { kind: "absent" }, exec);
    throw new FsError2(`cannot read "${target.displayPath}": not found`, "FS_NOT_FOUND");
  }
  if (info.type !== "file") {
    throw new FsError2(`cannot read "${target.displayPath}": not a regular file`, "FS_NOT_REGULAR_FILE");
  }
  return { target, info };
}

// ../deepseek-harness/packages/fs/tool-fs/src/read.ts
var READ_LIMIT = 2e3;
var STREAM_MIN_SIZE = 10 * 1024 * 1024;
function parsePositiveInteger(value, name2) {
  if (!Number.isFinite(value) || !Number.isInteger(value) || value < 1) {
    throw new ToolArgsError([`${name2} must be a positive integer`]);
  }
  return value;
}
function parseReadArgs(args, maxLimit) {
  if (args.file_path.trim().length === 0) throw new ToolArgsError(["file_path must be a non-empty string"]);
  const offset = args.offset === void 0 ? 1 : parsePositiveInteger(args.offset, "offset");
  const limit = args.limit === void 0 ? maxLimit : parsePositiveInteger(args.limit, "limit");
  if (limit > maxLimit) throw new ToolArgsError([`limit must be less than or equal to ${maxLimit}`]);
  return { filePath: args.file_path, offset, limit };
}

// ../deepseek-harness/packages/fs/tool-fs/src/read-image.ts
import { basename, extname } from "node:path";
import { AttachmentError } from "@deepseek-ai/dsh-attachment";
import { defineTool as defineTool2, ToolArgsError as ToolArgsError2, ToolContextUnavailableError } from "@deepseek-ai/dsh-tools";
import { assertNever } from "@deepseek-ai/dsh-util-values";

// ../deepseek-harness/packages/fs/tool-fs/src/image-error.ts
import { HarnessError } from "@deepseek-ai/dsh-error";
var ImageInputError = class extends HarnessError {
  code;
  /**
   * @param message - model-facing refusal naming the path and the safe next step.
   * @param code - stable failure code.
   * @param options - standard `cause` chaining.
   */
  constructor(message, code, options) {
    super(message, code, options);
    this.name = "ImageInputError";
    this.code = code;
  }
};

// ../deepseek-harness/packages/fs/tool-fs/src/read-image.ts
import { brandString } from "@deepseek-ai/dsh-brand";
var IMAGE_EXTENSIONS = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif"
};
var PNG_SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];
var JPEG_SIGNATURE = [255, 216, 255];
function matchesBytes(data, offset, expected) {
  if (data.byteLength < offset + expected.length) return false;
  return expected.every((byte, index) => data[offset + index] === byte);
}
function matchesAscii(data, offset, value) {
  if (data.byteLength < offset + value.length) return false;
  for (let index = 0; index < value.length; index += 1) {
    if (data[offset + index] !== value.charCodeAt(index)) return false;
  }
  return true;
}
function sniffImageMediaType(data) {
  if (matchesBytes(data, 0, PNG_SIGNATURE)) return "image/png";
  if (matchesBytes(data, 0, JPEG_SIGNATURE)) return "image/jpeg";
  if (matchesAscii(data, 0, "GIF87a") || matchesAscii(data, 0, "GIF89a")) return "image/gif";
  if (matchesAscii(data, 0, "RIFF") && matchesAscii(data, 8, "WEBP")) return "image/webp";
  return void 0;
}
function imageMediaTypeForPath(filePath) {
  return IMAGE_EXTENSIONS[extname(filePath).toLowerCase()];
}
async function assertImageCapableRoute(ctx, exec, requestedPath) {
  const routed = exec.agent?.session.requestHeader()?.config;
  const provider = routed?.provider ?? exec.agent?.options.provider;
  const model = routed?.model ?? exec.agent?.options.model;
  const llm = ctx.get("llm");
  if (provider === void 0 || model === void 0 || llm === void 0) {
    throw new ToolContextUnavailableError(`cannot read "${requestedPath}" as an image: the current model route could not be resolved`);
  }
  const active = await llm.resolveModelInfo(provider, model, exec.signal);
  if (active.inputModalities === void 0 || !active.inputModalities.includes("image")) {
    throw new ImageInputError(
      `cannot read "${requestedPath}" as an image: model "${model}" does not declare image input; switch to an image-capable model to read images`,
      "MODEL_DOES_NOT_SUPPORT_IMAGES"
    );
  }
}
function imageRefFromValue(image) {
  return {
    attachmentId: brandString(image.attachmentId),
    mediaType: image.mediaType,
    bytes: image.bytes,
    width: image.width,
    height: image.height,
    ...image.name === void 0 ? {} : { name: image.name },
    ...image.originalDimensions === void 0 ? {} : {
      originalDimensions: { ...image.originalDimensions }
    }
  };
}
function formatImageReadOutput(displayPath, image) {
  let scaled = "";
  if (image.originalDimensions !== void 0) {
    const x = (image.originalDimensions.width / image.width).toFixed(2);
    const y = (image.originalDimensions.height / image.height).toFixed(2);
    const advice = x === y ? `multiply coordinates by ${x}` : `multiply x coordinates by ${x} and y coordinates by ${y}`;
    scaled = ` (downscaled from ${image.originalDimensions.width}x${image.originalDimensions.height} px; ${advice} to locate features in the original file)`;
  }
  return `<path>${displayPath}</path>
<type>image</type>
<content>
${image.mediaType} image, ${image.width}x${image.height} px, ${image.bytes} bytes${scaled}
</content>`;
}

// plugins/paidax-agent/read.js
var IMAGE_SNIFF_BYTES = 12;
var TEXT_VALUE = {
  type: "object",
  additionalProperties: false,
  properties: {
    path: { type: "string", required: true },
    offset: { type: "integer", required: true },
    totalLines: { type: "integer", required: true },
    finalNewline: { type: "boolean", required: true },
    lines: {
      type: "array",
      required: true,
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          number: { type: "integer", required: true },
          text: { type: "string", required: true }
        }
      }
    }
  }
};
var IMAGE_VALUE = {
  type: "object",
  additionalProperties: false,
  required: true,
  properties: {
    attachmentId: { type: "string", required: true },
    mediaType: {
      type: "string",
      enum: ["image/png", "image/jpeg", "image/webp", "image/gif"],
      required: true
    },
    bytes: { type: "integer", required: true },
    width: { type: "integer", required: true },
    height: { type: "integer", required: true },
    name: { type: "string" },
    originalDimensions: {
      type: "object",
      additionalProperties: false,
      properties: {
        width: { type: "integer", required: true },
        height: { type: "integer", required: true }
      }
    }
  }
};
var IMAGE_RESULT = {
  type: "object",
  additionalProperties: false,
  properties: {
    path: { type: "string", required: true },
    image: IMAGE_VALUE
  }
};
function assertDeploymentAccepts(attachments, mediaType, displayPath) {
  if (!attachments.imageLimits.mediaTypes.includes(mediaType))
    throw new ImageInputError(
      `cannot read "${displayPath}": ${mediaType} images are not accepted by this deployment`,
      "IMAGE_UNSUPPORTED_FORMAT"
    );
}
function imageSaveDetail(error, attachments, { extension, mediaType, sniffed }) {
  switch (error.code) {
    case "IMAGE_DIMENSION_TOO_LARGE":
      return `at least one image side exceeds the ${attachments.imageLimits.maxImageDimension}px limit; downscale the image and read the smaller copy`;
    case "IMAGE_TOO_MANY_PIXELS":
      return `the image exceeds the ${attachments.imageLimits.maxImagePixels}-pixel decoded-size limit; downscale the image and read the smaller copy`;
    case "IMAGE_TOO_LARGE":
    case "IMAGES_TOO_LARGE":
      return "the image cannot be stored within the deployment's byte limits; downscale the image and read the smaller copy";
    case "UNSUPPORTED_IMAGE_TYPE":
      return `${mediaType} images are not accepted by this deployment`;
    case "INVALID_IMAGE":
      return "the bytes do not decode as a supported PNG/JPEG/WebP/GIF image; the file may be truncated or corrupt";
    case "IMAGE_TYPE_MISMATCH":
      return sniffed ? `the file signature claims ${mediaType}, but the bytes decode as a different image format; the file may be corrupt` : `the ${extension} extension declares ${mediaType}, but the bytes use a different image format; rename the file to match its actual format if it is PNG/JPEG/WebP/GIF, or convert it to one of those formats`;
    case "ATTACHMENT_WRITE_FAILED":
      return /16-bit PNG/iu.test(error.message) ? "the 16-bit PNG could not be converted to the normalized 8-bit sRGB form; convert it to an 8-bit PNG/JPEG/WebP and retry" : void 0;
    default:
      return void 0;
  }
}
function imageSaveFailure(error, attachments, facts) {
  if (!(error instanceof AttachmentError2)) return error;
  const detail = imageSaveDetail(error, attachments, facts);
  return detail === void 0 ? error : new AttachmentError2(
    `cannot read "${facts.displayPath}": ${detail}`,
    error.code,
    { cause: error }
  );
}
function registerRead(ctx) {
  async function readImage(exec, filePath, declared, resolved) {
    const attachments = ctx.get("attachments");
    if (attachments === void 0)
      throw new ToolContextUnavailableError2(
        `cannot read "${filePath}" as an image: no attachment service is mounted`
      );
    if (declared !== void 0) {
      assertDeploymentAccepts(attachments, declared, filePath);
      await assertImageCapableRoute(ctx, exec, filePath);
    } else {
      await assertImageCapableRoute(ctx, exec, filePath);
      assertDeploymentAccepts(
        attachments,
        resolved.mediaType,
        resolved.target.displayPath
      );
    }
    const { target, info } = resolved ?? await resolveRegularReadTarget(ctx, exec, filePath);
    const byteCap = Math.min(
      attachments.imageLimits.maxImageBytes,
      attachments.imageLimits.maxMessageImageBytes
    );
    const data = await ctx.fs.readBytes(target, exec.signal, byteCap);
    const mediaType = declared ?? sniffImageMediaType(data);
    if (mediaType === void 0)
      throw new ImageInputError(
        `cannot read "${target.displayPath}": the file content is not a supported image format; read accepts PNG/JPEG/WebP/GIF images`,
        "IMAGE_UNSUPPORTED_FORMAT"
      );
    let ref;
    try {
      ref = await attachments.saveImage({
        data,
        mediaType,
        name: basename2(target.displayPath)
      });
    } catch (error) {
      throw imageSaveFailure(error, attachments, {
        displayPath: target.displayPath,
        extension: extname2(filePath).toLowerCase(),
        mediaType,
        sniffed: declared === void 0
      });
    }
    ctx.emit(
      "fs/observed",
      target,
      { kind: "present", version: info.version },
      exec
    );
    return {
      path: ctx.fs.processPath(target),
      image: {
        attachmentId: ref.attachmentId,
        mediaType: ref.mediaType,
        bytes: ref.bytes,
        width: ref.width,
        height: ref.height,
        ...ref.name === void 0 ? {} : { name: ref.name },
        ...ref.originalDimensions === void 0 ? {} : { originalDimensions: { ...ref.originalDimensions } }
      }
    };
  }
  async function readText(exec, input, target, info) {
    const { offset, limit } = input;
    const chunks = info.size === void 0 || info.size >= STREAM_MIN_SIZE ? await ctx.fs.streamText(target, exec.signal) : [await ctx.fs.readText(target, exec.signal)];
    let finalNewline = false;
    async function* observedChunks() {
      for await (const chunk of chunks) {
        if (chunk.length) finalNewline = chunk.endsWith("\n");
        yield chunk;
      }
    }
    const { lines, totalLines } = await buildWindow(
      observedChunks(),
      {
        offset,
        limit,
        maxBytes: READ_MAX_BYTES,
        maxLineLength: READ_MAX_LINE_LENGTH
      },
      target.displayPath
    );
    ctx.emit(
      "fs/observed",
      target,
      { kind: "present", version: info.version },
      exec
    );
    return {
      path: ctx.fs.processPath(target),
      offset,
      totalLines,
      lines,
      finalNewline
    };
  }
  ctx.tools.register(
    defineTool3({
      name: "read",
      description: "\u8BFB\u53D6\u6587\u4EF6\u5185\u5BB9\uFF1A\u6587\u672C\u6309 UTF-8 \u539F\u6587\u8FD4\u56DE\uFF08\u4E0D\u5206\u9875\u7F16\u53F7\uFF0C\u8D85\u51FA\u4E0A\u9650\u65F6\u5728\u672B\u5C3E\u63D0\u793A\u4E0B\u4E00\u6B21 offset\uFF09\uFF0C\u56FE\u7247\uFF08PNG/JPEG/WebP/GIF\uFF09\u8FD4\u56DE\u56FE\u50CF\u672C\u8EAB\u5E76\u6309\u9700\u81EA\u52A8\u7F29\u653E\uFF0C\u4E0D\u8981\u4E3A\u6B64\u5B89\u88C5\u56FE\u50CF\u5E93\u6216\u751F\u6210\u7F29\u7565\u56FE\u3002",
      parameters: {
        file_path: { type: "string", required: true },
        offset: {
          type: "integer",
          description: "\u6587\u672C\u6587\u4EF6\u7684\u8D77\u59CB\u884C\uFF0C\u4ECE 1 \u5F00\u59CB\uFF1B\u56FE\u7247\u5FFD\u7565\u6B64\u53C2\u6570\u3002"
        },
        limit: {
          type: "integer",
          description: `\u6587\u672C\u6587\u4EF6\u6700\u591A\u8BFB\u53D6\u7684\u884C\u6570\uFF0C\u9ED8\u8BA4 ${READ_LIMIT}\uFF1B\u56FE\u7247\u5FFD\u7565\u6B64\u53C2\u6570\u3002`
        }
      },
      isConcurrencySafe: () => true,
      async execute(args, exec) {
        const filePath = args.file_path;
        if (filePath.trim().length === 0)
          throw new ToolArgsError3(["file_path must be a non-empty string"]);
        const declared = imageMediaTypeForPath(filePath);
        if (declared !== void 0) return readImage(exec, filePath, declared);
        const input = parseReadArgs(args, READ_LIMIT);
        const { target, info } = await resolveRegularReadTarget(
          ctx,
          exec,
          filePath
        );
        if (info.size === void 0 || info.size > 0) {
          const magic = await ctx.fs.readByteRange(
            target,
            { offset: 0, length: IMAGE_SNIFF_BYTES },
            exec.signal
          );
          const mediaType = sniffImageMediaType(magic);
          if (mediaType !== void 0)
            return readImage(exec, filePath, void 0, {
              target,
              info,
              mediaType
            });
        }
        return readText(exec, input, target, info);
      },
      output: {
        schema: { oneOf: [TEXT_VALUE, IMAGE_RESULT] },
        render: (_args, value) => {
          if ("image" in value)
            return [
              {
                type: "text",
                text: formatImageReadOutput(value.path, value.image)
              },
              { type: "image", attachment: imageRefFromValue(value.image) }
            ];
          const end = value.lines.at(-1)?.number ?? 0;
          const body = value.lines.map((line) => line.text).join("\n");
          return [
            {
              type: "text",
              text: end < value.totalLines ? `${body}

[\u5171 ${value.totalLines} \u884C\uFF1B\u4F7F\u7528 offset=${end + 1} \u7EE7\u7EED\u8BFB\u53D6]` : body + (value.finalNewline ? "\n" : "")
            }
          ];
        },
        presentationMeta: (_args, value) => {
          if ("image" in value) return { path: value.path };
          const lang = readLangHintForPath(value.path);
          return {
            path: value.path,
            offset: value.offset,
            lines: value.lines,
            totalLines: value.totalLines,
            ...lang ? { lang } : {}
          };
        }
      },
      presentCall: ({ file_path }) => ({
        card: "generic",
        kind: "read",
        title: `Read ${file_path}`,
        locations: [{ path: file_path }]
      }),
      presentResult(_args, result) {
        const meta = !result.isError && readMetaFromMeta(result.meta);
        if (meta) return { card: "read", ...meta, content: result.content };
      }
    })
  );
}

// plugins/paidax-agent/edit.js
import { defineTool as defineTool4, ToolArgsError as ToolArgsError5 } from "@deepseek-ai/dsh-tools";
import { FsError as FsError5 } from "@deepseek-ai/dsh-fs";

// ../deepseek-harness/packages/fs/tool-fs/src/sandbox.ts
import { ToolArgsError as ToolArgsError4 } from "@deepseek-ai/dsh-tools";
import { ESCALATION_TARGETS, approveEscalation, escalationHintMarker, sandboxDenialMarker, sandboxPermissionsDescription, validateEscalationArgs } from "@deepseek-ai/dsh-sandbox";
import { FsError as FsError3 } from "@deepseek-ai/dsh-fs";
var FsSandboxController = class {
  constructor(ctx) {
    this.ctx = ctx;
    const defaultMode = ctx.fs.sandboxMode;
    this.escalationModes = defaultMode === void 0 ? [] : ESCALATION_TARGETS;
    this.policy = defaultMode === void 0 ? void 0 : ctx.get("sandboxPolicy");
    if (defaultMode !== void 0 && this.policy === void 0) {
      throw new Error("tool-fs: the mounted filesystem confines but ctx.sandboxPolicy is missing");
    }
  }
  ctx;
  /** The escalation targets this composition advertises (`[]` when no confining backend is mounted). */
  escalationModes;
  /** Shared per-session policy resolver, required by a confining backend. */
  policy;
  /**
   * The escalation schema fields for a mutating tool's `parameters`. Call it
   * only under a confining backend (guard on {@link escalationModes}); the
   * enum pins the closed target vocabulary, the strict-wider check happens per
   * call at execution.
   * @returns the two escalation parameter specs.
   */
  schemaFields() {
    return {
      sandbox_permissions: {
        type: "string",
        enum: [...this.escalationModes],
        description: sandboxPermissionsDescription("operation")
      },
      justification: {
        type: "string",
        description: "Required with sandbox_permissions: one sentence for the user explaining why this exact file operation needs the wider access. Use the language of the user\u2019s current request."
      }
    };
  }
  /**
   * The policy to stamp onto this mutation: an approved escalation grant (a
   * strictly wider retry resolved through `ctx.approval` before anything
   * executes), else the Session's standing mode. An omitted or repeated mode
   * permits an omitted or blank justification; repeating the mode needs no
   * approval. A different mode requires a non-empty justification, and a
   * non-empty justification without a mode is rejected. The workspace root is
   * the original Session directory, or the deployment fallback when absent.
   * @param toolName - the mutating tool's name, for the approval audit trail.
   * @param args - the call's escalation arguments.
   * @param exec - the tool-execution context (agent, callId, signal).
   * @returns the policy to pass to the mutation, or undefined for an
   *   unsandboxed backend.
   */
  async resolvePolicy(toolName, args, exec) {
    if (this.escalationModes.length === 0 && (args.sandbox_permissions !== void 0 || (args.justification ?? "").trim() !== "")) {
      throw new ToolArgsError4(["sandbox_permissions and justification are not available in this composition (no sandboxing filesystem to escalate)"]);
    }
    const standingPolicy = this.policy?.resolve({ ...exec.agent ? { session: exec.agent.session } : {} });
    if (args.sandbox_permissions !== void 0 && args.sandbox_permissions === standingPolicy?.mode) return standingPolicy;
    const justification = args.sandbox_permissions === void 0 && args.justification?.trim() === "" ? void 0 : args.justification;
    validateEscalationArgs(args.sandbox_permissions, justification);
    if (args.sandbox_permissions === void 0 || args.justification === void 0) {
      return standingPolicy;
    }
    const policy = standingPolicy;
    const approvedMode = await approveEscalation(
      { requestedMode: args.sandbox_permissions, justification: args.justification, effectiveMode: policy.mode, subject: "operation" },
      {
        approver: this.ctx.get("approval"),
        agent: exec.agent,
        callId: exec.callId,
        toolName,
        signal: exec.signal
      }
    );
    return { ...policy, mode: approvedMode };
  }
  mapError(error, policy) {
    if (!(error instanceof FsError3) || error.code !== "FS_SANDBOX_DENIED") return error;
    const mode = policy.mode;
    return new FsError3(`${sandboxDenialMarker(mode)}
${escalationHintMarker("operation")}`, "FS_SANDBOX_DENIED", { cause: error });
  }
};

// ../deepseek-harness/packages/fs/tool-fs/src/error.ts
import { FsError as FsError4 } from "@deepseek-ai/dsh-fs";
function remediateFsError(error, displayPath) {
  if (!(error instanceof FsError4)) return error;
  if (error.code === "FS_NOT_OBSERVED") {
    return new FsError4(
      `cannot modify "${displayPath}": file has not been read \u2014 read the file, then retry`,
      error.code,
      { cause: error }
    );
  }
  if (error.code === "FS_STALE_VERSION") {
    return new FsError4(`${error.message} \u2014 re-read the file, then retry`, error.code, { cause: error });
  }
  return error;
}

// ../deepseek-harness/node_modules/.pnpm/diff@9.0.0/node_modules/diff/libesm/diff/base.js
var Diff = class {
  diff(oldStr, newStr, options = {}) {
    let callback;
    if (typeof options === "function") {
      callback = options;
      options = {};
    } else if ("callback" in options) {
      callback = options.callback;
    }
    const oldString = this.castInput(oldStr, options);
    const newString = this.castInput(newStr, options);
    const oldTokens = this.removeEmpty(this.tokenize(oldString, options));
    const newTokens = this.removeEmpty(this.tokenize(newString, options));
    return this.diffWithOptionsObj(oldTokens, newTokens, options, callback);
  }
  diffWithOptionsObj(oldTokens, newTokens, options, callback) {
    var _a;
    const done = (value) => {
      value = this.postProcess(value, options);
      if (callback) {
        setTimeout(function() {
          callback(value);
        }, 0);
        return void 0;
      } else {
        return value;
      }
    };
    const newLen = newTokens.length, oldLen = oldTokens.length;
    let editLength = 1;
    let maxEditLength = newLen + oldLen;
    if (options.maxEditLength != null) {
      maxEditLength = Math.min(maxEditLength, options.maxEditLength);
    }
    const maxExecutionTime = (_a = options.timeout) !== null && _a !== void 0 ? _a : Infinity;
    const abortAfterTimestamp = Date.now() + maxExecutionTime;
    const bestPath = [{ oldPos: -1, lastComponent: void 0 }];
    let newPos = this.extractCommon(bestPath[0], newTokens, oldTokens, 0, options);
    if (bestPath[0].oldPos + 1 >= oldLen && newPos + 1 >= newLen) {
      return done(this.buildValues(bestPath[0].lastComponent, newTokens, oldTokens));
    }
    let minDiagonalToConsider = -Infinity, maxDiagonalToConsider = Infinity;
    const execEditLength = () => {
      for (let diagonalPath = Math.max(minDiagonalToConsider, -editLength); diagonalPath <= Math.min(maxDiagonalToConsider, editLength); diagonalPath += 2) {
        let basePath;
        const removePath = bestPath[diagonalPath - 1], addPath = bestPath[diagonalPath + 1];
        if (removePath) {
          bestPath[diagonalPath - 1] = void 0;
        }
        let canAdd = false;
        if (addPath) {
          const addPathNewPos = addPath.oldPos - diagonalPath;
          canAdd = addPath && 0 <= addPathNewPos && addPathNewPos < newLen;
        }
        const canRemove = removePath && removePath.oldPos + 1 < oldLen;
        if (!canAdd && !canRemove) {
          bestPath[diagonalPath] = void 0;
          continue;
        }
        if (!canRemove || canAdd && removePath.oldPos < addPath.oldPos) {
          basePath = this.addToPath(addPath, true, false, 0, options);
        } else {
          basePath = this.addToPath(removePath, false, true, 1, options);
        }
        newPos = this.extractCommon(basePath, newTokens, oldTokens, diagonalPath, options);
        if (basePath.oldPos + 1 >= oldLen && newPos + 1 >= newLen) {
          return done(this.buildValues(basePath.lastComponent, newTokens, oldTokens)) || true;
        } else {
          bestPath[diagonalPath] = basePath;
          if (basePath.oldPos + 1 >= oldLen) {
            maxDiagonalToConsider = Math.min(maxDiagonalToConsider, diagonalPath - 1);
          }
          if (newPos + 1 >= newLen) {
            minDiagonalToConsider = Math.max(minDiagonalToConsider, diagonalPath + 1);
          }
        }
      }
      editLength++;
    };
    if (callback) {
      (function exec() {
        setTimeout(function() {
          if (editLength > maxEditLength || Date.now() > abortAfterTimestamp) {
            return callback(void 0);
          }
          if (!execEditLength()) {
            exec();
          }
        }, 0);
      })();
    } else {
      while (editLength <= maxEditLength && Date.now() <= abortAfterTimestamp) {
        const ret = execEditLength();
        if (ret) {
          return ret;
        }
      }
    }
  }
  addToPath(path, added, removed, oldPosInc, options) {
    const last = path.lastComponent;
    if (last && !options.oneChangePerToken && last.added === added && last.removed === removed) {
      return {
        oldPos: path.oldPos + oldPosInc,
        lastComponent: { count: last.count + 1, added, removed, previousComponent: last.previousComponent }
      };
    } else {
      return {
        oldPos: path.oldPos + oldPosInc,
        lastComponent: { count: 1, added, removed, previousComponent: last }
      };
    }
  }
  extractCommon(basePath, newTokens, oldTokens, diagonalPath, options) {
    const newLen = newTokens.length, oldLen = oldTokens.length;
    let oldPos = basePath.oldPos, newPos = oldPos - diagonalPath, commonCount = 0;
    while (newPos + 1 < newLen && oldPos + 1 < oldLen && this.equals(oldTokens[oldPos + 1], newTokens[newPos + 1], options)) {
      newPos++;
      oldPos++;
      commonCount++;
      if (options.oneChangePerToken) {
        basePath.lastComponent = { count: 1, previousComponent: basePath.lastComponent, added: false, removed: false };
      }
    }
    if (commonCount && !options.oneChangePerToken) {
      basePath.lastComponent = { count: commonCount, previousComponent: basePath.lastComponent, added: false, removed: false };
    }
    basePath.oldPos = oldPos;
    return newPos;
  }
  equals(left, right, options) {
    if (options.comparator) {
      return options.comparator(left, right);
    } else {
      return left === right || !!options.ignoreCase && left.toLowerCase() === right.toLowerCase();
    }
  }
  removeEmpty(array) {
    const ret = [];
    for (let i = 0; i < array.length; i++) {
      if (array[i]) {
        ret.push(array[i]);
      }
    }
    return ret;
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  castInput(value, options) {
    return value;
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  tokenize(value, options) {
    return Array.from(value);
  }
  join(chars) {
    return chars.join("");
  }
  postProcess(changeObjects, options) {
    return changeObjects;
  }
  get useLongestToken() {
    return false;
  }
  buildValues(lastComponent, newTokens, oldTokens) {
    const components = [];
    let nextComponent;
    while (lastComponent) {
      components.push(lastComponent);
      nextComponent = lastComponent.previousComponent;
      delete lastComponent.previousComponent;
      lastComponent = nextComponent;
    }
    components.reverse();
    const componentLen = components.length;
    let componentPos = 0, newPos = 0, oldPos = 0;
    for (; componentPos < componentLen; componentPos++) {
      const component = components[componentPos];
      if (!component.removed) {
        if (!component.added && this.useLongestToken) {
          let value = newTokens.slice(newPos, newPos + component.count);
          value = value.map(function(value2, i) {
            const oldValue = oldTokens[oldPos + i];
            return oldValue.length > value2.length ? oldValue : value2;
          });
          component.value = this.join(value);
        } else {
          component.value = this.join(newTokens.slice(newPos, newPos + component.count));
        }
        newPos += component.count;
        if (!component.added) {
          oldPos += component.count;
        }
      } else {
        component.value = this.join(oldTokens.slice(oldPos, oldPos + component.count));
        oldPos += component.count;
      }
    }
    return components;
  }
};

// ../deepseek-harness/node_modules/.pnpm/diff@9.0.0/node_modules/diff/libesm/diff/line.js
var LineDiff = class extends Diff {
  constructor() {
    super(...arguments);
    this.tokenize = tokenize;
  }
  equals(left, right, options) {
    if (options.ignoreWhitespace) {
      if (!options.newlineIsToken || !left.includes("\n")) {
        left = left.trim();
      }
      if (!options.newlineIsToken || !right.includes("\n")) {
        right = right.trim();
      }
    } else if (options.ignoreNewlineAtEof && !options.newlineIsToken) {
      if (left.endsWith("\n")) {
        left = left.slice(0, -1);
      }
      if (right.endsWith("\n")) {
        right = right.slice(0, -1);
      }
    }
    return super.equals(left, right, options);
  }
};
var lineDiff = new LineDiff();
function diffLines(oldStr, newStr, options) {
  return lineDiff.diff(oldStr, newStr, options);
}
function tokenize(value, options) {
  if (options.stripTrailingCr) {
    value = value.replace(/\r\n/g, "\n");
  }
  const retLines = [], linesAndNewlines = value.split(/(\n|\r\n)/);
  if (!linesAndNewlines[linesAndNewlines.length - 1]) {
    linesAndNewlines.pop();
  }
  for (let i = 0; i < linesAndNewlines.length; i++) {
    const line = linesAndNewlines[i];
    if (i % 2 && !options.newlineIsToken) {
      retLines[retLines.length - 1] += line;
    } else {
      retLines.push(line);
    }
  }
  return retLines;
}

// ../deepseek-harness/node_modules/.pnpm/diff@9.0.0/node_modules/diff/libesm/patch/create.js
function structuredPatch(oldFileName, newFileName, oldStr, newStr, oldHeader, newHeader, options) {
  let optionsObj;
  if (!options) {
    optionsObj = {};
  } else if (typeof options === "function") {
    optionsObj = { callback: options };
  } else {
    optionsObj = options;
  }
  if (typeof optionsObj.context === "undefined") {
    optionsObj.context = 4;
  }
  const context = optionsObj.context;
  if (optionsObj.newlineIsToken) {
    throw new Error("newlineIsToken may not be used with patch-generation functions, only with diffing functions");
  }
  if (!optionsObj.callback) {
    return diffLinesResultToPatch(diffLines(oldStr, newStr, optionsObj));
  } else {
    const { callback } = optionsObj;
    diffLines(oldStr, newStr, Object.assign(Object.assign({}, optionsObj), { callback: (diff) => {
      const patch = diffLinesResultToPatch(diff);
      callback(patch);
    } }));
  }
  function diffLinesResultToPatch(diff) {
    if (!diff) {
      return;
    }
    diff.push({ value: "", lines: [] });
    function contextLines(lines) {
      return lines.map(function(entry) {
        return " " + entry;
      });
    }
    const hunks = [];
    let oldRangeStart = 0, newRangeStart = 0, curRange = [], oldLine = 1, newLine = 1;
    for (let i = 0; i < diff.length; i++) {
      const current = diff[i], lines = current.lines || splitLines(current.value);
      current.lines = lines;
      if (current.added || current.removed) {
        if (!oldRangeStart) {
          const prev = diff[i - 1];
          oldRangeStart = oldLine;
          newRangeStart = newLine;
          if (prev) {
            curRange = context > 0 ? contextLines(prev.lines.slice(-context)) : [];
            oldRangeStart -= curRange.length;
            newRangeStart -= curRange.length;
          }
        }
        for (const line of lines) {
          curRange.push((current.added ? "+" : "-") + line);
        }
        if (current.added) {
          newLine += lines.length;
        } else {
          oldLine += lines.length;
        }
      } else {
        if (oldRangeStart) {
          if (lines.length <= context * 2 && i < diff.length - 2) {
            for (const line of contextLines(lines)) {
              curRange.push(line);
            }
          } else {
            const contextSize = Math.min(lines.length, context);
            for (const line of contextLines(lines.slice(0, contextSize))) {
              curRange.push(line);
            }
            const hunk = {
              oldStart: oldRangeStart,
              oldLines: oldLine - oldRangeStart + contextSize,
              newStart: newRangeStart,
              newLines: newLine - newRangeStart + contextSize,
              lines: curRange
            };
            hunks.push(hunk);
            oldRangeStart = 0;
            newRangeStart = 0;
            curRange = [];
          }
        }
        oldLine += lines.length;
        newLine += lines.length;
      }
    }
    for (const hunk of hunks) {
      for (let i = 0; i < hunk.lines.length; i++) {
        if (hunk.lines[i].endsWith("\n")) {
          hunk.lines[i] = hunk.lines[i].slice(0, -1);
        } else {
          hunk.lines.splice(i + 1, 0, "\\ No newline at end of file");
          i++;
        }
      }
    }
    return {
      oldFileName,
      newFileName,
      oldHeader,
      newHeader,
      hunks
    };
  }
}
function splitLines(text) {
  const hasTrailingNl = text.endsWith("\n");
  const result = text.split("\n").map((line) => line + "\n");
  if (hasTrailingNl) {
    result.pop();
  } else {
    result.push(result.pop().slice(0, -1));
  }
  return result;
}

// ../deepseek-harness/packages/fs/tool-fs/src/diff.ts
var DIFF_CONTEXT = 3;
function computeHunkDiffs(path, before, after) {
  const patch = structuredPatch("", "", before, after, void 0, void 0, { context: DIFF_CONTEXT });
  const diffs = [];
  for (const hunk of patch.hunks) {
    const oldLines = [];
    const newLines = [];
    for (const line of hunk.lines) {
      if (line.startsWith("\\")) continue;
      const text = line.slice(1);
      if (line.startsWith("-")) {
        oldLines.push(text);
      } else if (line.startsWith("+")) {
        newLines.push(text);
      } else {
        oldLines.push(text);
        newLines.push(text);
      }
    }
    diffs.push({ path, oldText: oldLines.length > 0 ? oldLines.join("\n") : null, newText: newLines.join("\n") });
  }
  return diffs;
}
function isFileDiff(value) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const { path, oldText, newText } = value;
  return typeof path === "string" && (oldText === null || typeof oldText === "string") && typeof newText === "string";
}
function diffsFromMeta(meta) {
  if (typeof meta !== "object" || meta === null || Array.isArray(meta)) return void 0;
  const diffs = meta.diffs;
  if (!Array.isArray(diffs) || diffs.length === 0 || !diffs.every(isFileDiff)) return void 0;
  return diffs;
}

// plugins/paidax-agent/batch.js
function applyBatch(original, edits) {
  if (!edits.length) throw Error("edits must contain at least one replacement");
  const lf = (s) => s.replaceAll("\r\n", "\n");
  const base = lf(original);
  const spans = edits.map(({ oldText, newText }, i) => {
    const old = lf(oldText), replacement = lf(newText), label = `edits[${i}]`;
    if (!old.length || old === replacement)
      throw Error(`${label}: expected non-empty oldText and a change`);
    const start = base.indexOf(old);
    if (start < 0) throw Error(`${label}: oldText not found`);
    if (base.indexOf(old, start + 1) >= 0)
      throw Error(`${label}: oldText is not unique`);
    return { start, end: start + old.length, replacement, label };
  }).sort((a, b) => a.start - b.start);
  let pos = 0, raw = 0;
  function advance(to) {
    while (pos < to) {
      if (original.startsWith("\r\n", raw)) raw++;
      raw++;
      pos++;
    }
    return raw;
  }
  const out = [];
  for (const { start, end, replacement, label } of spans) {
    if (start < pos) throw Error(`${label}: overlaps another replacement`);
    const previous = raw, from = advance(start), until = advance(end);
    const near = original.indexOf("\n", from), newline = near >= 0 ? near : original.lastIndexOf("\n", from);
    out.push(
      original.slice(previous, from),
      newline > 0 && original[newline - 1] === "\r" ? replacement.replaceAll("\n", "\r\n") : replacement
    );
  }
  return out.join("") + original.slice(raw);
}

// plugins/paidax-agent/edit.js
function registerEdit(ctx) {
  const sandbox = new FsSandboxController(ctx);
  ctx.tools.register(
    defineTool4({
      name: "edit",
      description: "\u5C40\u90E8\u4FEE\u6539\u540C\u4E00\u6587\u4EF6\u3002\u6BCF\u4E2A oldText \u5FC5\u987B\u552F\u4E00\u5339\u914D\u8C03\u7528\u524D\u7684\u539F\u6587\uFF0C\u5404\u6BB5\u4E0D\u80FD\u91CD\u53E0\uFF1B\u5168\u90E8\u6821\u9A8C\u6210\u529F\u624D\u5199\u5165\u4E00\u6B21\u3002\u5B8C\u6574\u91CD\u5199\u7528 write\u3002",
      parameters: {
        file_path: { type: "string", required: true },
        edits: {
          type: "array",
          required: true,
          items: {
            type: "object",
            additionalProperties: false,
            properties: {
              oldText: { type: "string", required: true },
              newText: { type: "string", required: true }
            }
          }
        },
        ...sandbox.escalationModes.length ? sandbox.schemaFields() : {}
      },
      async execute(args, exec) {
        const policy = await sandbox.resolvePolicy("edit", args, exec);
        const target = await ctx.fs.resolve(
          args.file_path,
          await sessionResolveOptions(ctx, exec)
        );
        try {
          const intent = await ctx.waterfall(
            "fs/edit-intent",
            target,
            exec,
            () => void 0
          );
          const stat = await ctx.fs.stat(target, exec.signal);
          if (!stat || stat.type !== "file")
            throw new FsError5(
              "edit requires an existing regular file",
              stat ? "FS_NOT_REGULAR_FILE" : "FS_NOT_FOUND"
            );
          if (intent && intent.version !== stat.version)
            throw new FsError5("file changed since read", "FS_STALE_VERSION");
          const before = await ctx.fs.readText(target, exec.signal);
          const prefix = await ctx.fs.readByteRange(
            target,
            { offset: 0, length: 3 },
            exec.signal
          );
          const bom = Buffer.from(prefix).equals(
            Buffer.from([239, 187, 191])
          ) ? "\uFEFF" : "";
          let after;
          try {
            after = applyBatch(before, args.edits);
          } catch (err) {
            throw new ToolArgsError5([err.message]);
          }
          const saved = await ctx.fs.writeText(
            target,
            bom + after,
            { kind: "replaceIfVersion", version: stat.version },
            exec.signal,
            policy
          );
          ctx.emit(
            "fs/observed",
            target,
            { kind: "present", version: saved.version },
            exec
          );
          return {
            path: ctx.fs.processPath(target),
            before: before.replaceAll("\r\n", "\n"),
            after: after.replaceAll("\r\n", "\n")
          };
        } catch (err) {
          throw remediateFsError(
            sandbox.mapError(err, policy),
            target.displayPath
          );
        }
      },
      output: {
        schema: {
          type: "object",
          additionalProperties: false,
          properties: {
            path: { type: "string", required: true },
            before: { type: "string", required: true },
            after: { type: "string", required: true }
          }
        },
        render: (args, { path }) => [
          {
            type: "text",
            text: `Updated ${path} (${args.edits.length} replacement(s)).`
          }
        ],
        presentationMeta: (_args, { path, before, after }) => ({
          path,
          diffs: computeHunkDiffs(path, before, after)
        })
      },
      presentCall: ({ file_path: path, edits }) => ({
        card: "diff",
        title: `Edit ${path}`,
        diffs: edits.map(({ oldText, newText }) => ({
          path,
          oldText,
          newText
        })),
        locations: [{ path }]
      }),
      presentResult(args, result) {
        const diffs = !result.isError && diffsFromMeta(result.meta);
        if (diffs)
          return { card: "diff", title: `Edit ${args.file_path}`, diffs };
      }
    })
  );
}

// plugins/paidax-agent/index.js
var name = "paidax-agent-files";
var inject = ["tools", "fs", "workingDirectory", "systemPrompt"];
function apply(ctx) {
  let masked = false;
  const maskIfPresent = () => {
    if (!masked && ctx.tools.get("load_workspace_dependencies")) {
      ctx.tools.restrict({ deny: ["load_workspace_dependencies"] });
      masked = true;
    }
  };
  maskIfPresent();
  ctx.on("agent/pre-step", (_event, next) => {
    maskIfPresent();
    return next();
  });
  registerRead(ctx);
  registerEdit(ctx);
}
export {
  apply,
  inject,
  name
};
