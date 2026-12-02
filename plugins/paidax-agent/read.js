import { defineTool } from '@deepseek-ai/dsh-tools'
import { parseReadArgs, READ_LIMIT, STREAM_MIN_SIZE } from 'dsh-fs-src/read.ts'
import {
  buildWindow,
  langFromPath,
  readMetaFromMeta,
  READ_MAX_BYTES,
  READ_MAX_LINE_LENGTH,
} from 'dsh-fs-src/read-render.ts'
import { resolveRegularReadTarget } from 'dsh-fs-src/read-target.ts'

export function registerRead(ctx) {
  ctx.tools.register(
    defineTool({
      name: 'read',
      description:
        '读取 UTF-8 文本原文，不附加行号。已知文件用 read，按路径或内容定位用 glob/grep。',
      parameters: {
        file_path: { type: 'string', required: true },
        offset: { type: 'integer', description: '起始行，从 1 开始。' },
        limit: {
          type: 'integer',
          description: `最多读取的行数，默认 ${READ_LIMIT}。`,
        },
      },
      isConcurrencySafe: () => true,
      async execute(args, exec) {
        const { filePath, offset, limit } = parseReadArgs(args, READ_LIMIT)
        const { target, info } = await resolveRegularReadTarget(
          ctx,
          exec,
          filePath,
        )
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
      },
      output: {
        schema: {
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
        },
        render: (_args, { lines, totalLines, finalNewline }) => {
          const end = lines.at(-1)?.number ?? 0
          const body = lines.map((line) => line.text).join('\n')
          return [
            {
              type: 'text',
              text:
                end < totalLines
                  ? `${body}\n\n[共 ${totalLines} 行；使用 offset=${end + 1} 继续读取]`
                  : body + (finalNewline ? '\n' : ''),
            },
          ]
        },
        presentationMeta: (_args, { path, offset, lines, totalLines }) => {
          const lang = langFromPath(path)
          return { path, offset, lines, totalLines, ...(lang ? { lang } : {}) }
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
