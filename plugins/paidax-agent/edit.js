import { defineTool, ToolArgsError } from '@deepseek-ai/dsh-tools'
import { FsError } from '@deepseek-ai/dsh-fs'
import { FsSandboxController } from 'dsh-fs-src/sandbox.ts'
import { remediateFsError } from 'dsh-fs-src/error.ts'
import { sessionResolveOptions } from 'dsh-fs-src/session-cwd.ts'
import { computeHunkDiffs, diffsFromMeta } from 'dsh-fs-src/diff.ts'
import { applyBatch } from './batch.js'

export function registerEdit(ctx) {
  const sandbox = new FsSandboxController(ctx)
  ctx.tools.register(
    defineTool({
      name: 'edit',
      description:
        '局部修改同一文件。每个 oldText 必须唯一匹配调用前的原文，各段不能重叠；全部校验成功才写入一次。完整重写用 write。',
      parameters: {
        file_path: { type: 'string', required: true },
        edits: {
          type: 'array',
          required: true,
          items: {
            type: 'object',
            additionalProperties: false,
            properties: {
              oldText: { type: 'string', required: true },
              newText: { type: 'string', required: true },
            },
          },
        },
        ...(sandbox.escalationModes.length ? sandbox.schemaFields() : {}),
      },
      async execute(args, exec) {
        const policy = await sandbox.resolvePolicy('edit', args, exec)
        const target = await ctx.fs.resolve(
          args.file_path,
          await sessionResolveOptions(ctx, exec),
        )
        try {
          const intent = await ctx.waterfall(
            'fs/edit-intent',
            target,
            exec,
            () => undefined,
          )
          const stat = await ctx.fs.stat(target, exec.signal)
          if (!stat || stat.type !== 'file')
            throw new FsError(
              'edit requires an existing regular file',
              stat ? 'FS_NOT_REGULAR_FILE' : 'FS_NOT_FOUND',
            )
          if (intent && intent.version !== stat.version)
            throw new FsError('file changed since read', 'FS_STALE_VERSION')
          const before = await ctx.fs.readText(target, exec.signal)
          // fs.readText decodes UTF-8 without its BOM. Restore it for a guarded whole-file commit.
          const prefix = await ctx.fs.readByteRange(
            target,
            { offset: 0, length: 3 },
            exec.signal,
          )
          const bom = Buffer.from(prefix).equals(
            Buffer.from([0xef, 0xbb, 0xbf]),
          )
            ? '\uFEFF'
            : ''
          let after
          try {
            after = applyBatch(before, args.edits)
          } catch (err) {
            throw new ToolArgsError([err.message])
          }
          const saved = await ctx.fs.writeText(
            target,
            bom + after,
            { kind: 'replaceIfVersion', version: stat.version },
            exec.signal,
            policy,
          )
          ctx.emit(
            'fs/observed',
            target,
            { kind: 'present', version: saved.version },
            exec,
          )
          return {
            path: ctx.fs.processPath(target),
            before: before.replaceAll('\r\n', '\n'),
            after: after.replaceAll('\r\n', '\n'),
          }
        } catch (err) {
          throw remediateFsError(
            sandbox.mapError(err, policy),
            target.displayPath,
          )
        }
      },
      output: {
        schema: {
          type: 'object',
          additionalProperties: false,
          properties: {
            path: { type: 'string', required: true },
            before: { type: 'string', required: true },
            after: { type: 'string', required: true },
          },
        },
        render: (args, { path }) => [
          {
            type: 'text',
            text: `Updated ${path} (${args.edits.length} replacement(s)).`,
          },
        ],
        presentationMeta: (_args, { path, before, after }) => ({
          path,
          diffs: computeHunkDiffs(path, before, after),
        }),
      },
      presentCall: ({ file_path: path, edits }) => ({
        card: 'diff',
        title: `Edit ${path}`,
        diffs: edits.map(({ oldText, newText }) => ({
          path,
          oldText,
          newText,
        })),
        locations: [{ path }],
      }),
      presentResult(args, result) {
        const diffs = !result.isError && diffsFromMeta(result.meta)
        if (diffs)
          return { card: 'diff', title: `Edit ${args.file_path}`, diffs }
      },
    }),
  )
}
