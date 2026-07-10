# env-contract

`env-contract` catches drift between environment variables used by JavaScript or TypeScript
code and the variables documented in `.env.example`.

It recognizes `process.env.NAME` and `import.meta.env.NAME`, scans directories recursively,
and exits with a non-zero status when variables are missing or stale. There are no runtime
dependencies.

Quoted bracket access is supported too, including `process.env["NAME"]` and
`import.meta.env['NAME']`. Computed keys cannot be resolved statically and are ignored.

## Requirements

- Node.js 20 or newer

## Usage

Run directly with `npx`:

```sh
npx env-contract src
```

Or install it in a project:

```sh
npm install --save-dev env-contract
npx env-contract src server
```

By default, the CLI reads `.env.example` and scans `src`:

```text
Usage: env-contract [options] [source directories]

Options:
  -e, --example <path>  Environment template (default: .env.example)
  -i, --ignore <name>   Ignore a variable; may be repeated
      --ignore-prefix <prefix>
                        Ignore variables starting with a prefix; may be repeated
      --allow-unused    Do not fail for documented variables unused in source
      --json            Print machine-readable output
  -h, --help            Show this help
```

For example, a project can keep platform-provided variables out of its contract:

```sh
npx env-contract --ignore CI --ignore NODE_ENV src
```

Ignore a family of variables supplied by a hosting platform:

```sh
npx env-contract --ignore-prefix PLATFORM_ src
```

Use `--json` in automation that needs structured results. A contract mismatch exits with
status `1`; invalid input or an unreadable path exits with status `2`.

## Development

```sh
npm test
```

## License

MIT
